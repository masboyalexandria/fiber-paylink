# Fiber PayLink — payment flow & trust boundaries

For the frozen review package (Matthew Brace / 0XCON, review window
14–16 Dec 2026, final check 17 Dec). This document describes what the
code in this repository actually does, so a reviewer can check the
claims against `src/lib/fiber.ts`, `src/components/SellerDashboard.tsx`
and `src/components/PayPage.tsx` without taking the UI's word for
anything. All funds are CKB **testnet** (Pudge). No mainnet keys exist
anywhere in this project.

## The product in one paragraph

Fiber PayLink is a payment-link service for small merchants and
creators. A merchant opens the dashboard in a browser, starts a Fiber
node that runs entirely in that tab (fiber-js WASM), opens one payment
channel to the PayLink LSP, and creates payment links (product name +
price). Each link is an ordinary URL carrying a Fiber invoice. A buyer
opens the link, sees the product and price first, starts their own
in-browser Fiber node, opens a channel if they do not have one yet,
and pays. The payment routes buyer → LSP → merchant over Fiber
channels and settles in seconds. The merchant dashboard marks the link
paid by polling its own node's invoice status. PayLink charges 1% per
successful payment, settled as a separate Fiber payment from the
merchant to the platform node after each sale.

## Actors and where keys live

| Actor | Runs where | Holds | Cannot do |
|---|---|---|---|
| Merchant node | Merchant's browser tab (WASM) | Merchant Fiber key + CKB key in `localStorage` (`fiber-paylink:seller:*`), invoice preimages | Spend buyer or LSP funds; forge a paid state on the buyer's node |
| Buyer node | Buyer's browser tab (WASM) | Buyer Fiber key + CKB key in `localStorage` (`fiber-paylink:buyer:*`) | Pay an invoice twice (node rejects the duplicate payment session); pay a cancelled invoice |
| PayLink LSP (`fnn` v0.10.1) | Operator server (VM for the demo; public WSS for the hosted demo) | Its own channel balances; auto-accepts channels funding 2,000 CKB toward each peer | Spend merchant/buyer channel balances — channel state transitions require the counterparty's signed commitment updates enforced by the CKB funding cell |
| Platform node | Operator browser profile (demo scope) | Fee invoices (1% per sale) | Charge a merchant who does not pay the fee invoice; the fee is a normal Fiber payment the merchant sends |
| CKB testnet | Pudge | Channel funding cells, commitment enforcement | — |

Key custody note, stated plainly: browser `localStorage` is demo-grade
custody. Anyone with script access to the page origin could read the
keys. The demo mitigations are the ones a static page can offer —
cross-origin isolation (COOP/COEP, required by the WASM node anyway),
no third-party scripts, and testnet-only funds. A production version
needs a real key story (passkey/extension signer); that is a roadmap
item in the submission, not a claim made here.

## Sale flow, step by step

1. **Link creation.** The merchant enters a product name and price.
   The dashboard validates a non-empty name, a positive price, and a
   `ChannelReady` channel before calling `newInvoice` (amount in
   shannon, currency `Fibt`, 24h expiry, fresh random 32-byte
   preimage generated in the merchant tab). The returned
   `invoice_address` and `payment_hash` are stored with the link.
2. **Link sharing.** The shareable URL is
   `<origin><path>#/pay?invoice=…&item=…&amount=…&merchant=…&hash=…&hub=…&chan=…`.
   The `hub` + `chan` parameters are a Lightning-style route hint (hub
   pubkey + the merchant's channel outpoint). They are public routing
   data; they grant no authority. QR codes are generated locally in
   the browser (`qrcode` package) — no QR service sees the link.
3. **Buyer opens the link.** The product page renders merchant,
   product and price from the URL parameters before any node starts.
   Display parameters are cosmetic: the amount that actually gets
   paid comes from the invoice itself, parsed and verified by the
   buyer's node (`parseInvoice`), never from the `amount` parameter.
   A tampered display amount cannot change the invoice amount.
4. **Buyer node start + channel.** The buyer's WASM node connects to
   the hub peer over WSS and, if needed, opens a public channel
   (`openChannel`, funding chosen by the buyer, default 1,500 CKB).
   The LSP auto-accepts with 2,000 CKB of its own, which is what
   gives the merchant inbound liquidity. Channel funding confirms
   on-chain; the UI names the wait ("a few minutes") instead of
   spinning silently.
5. **Pre-flight checks (buyer side, before any payment attempt).**
   No `ChannelReady` channel → plain-words refusal. Channel balance
   below the invoice amount → refusal naming both amounts. Neither
   case sends a payment, so neither can move funds.
6. **Payment.** `sendPayment` with the invoice. If graph pathfinding
   cannot find a route yet (gossip still settling), the code falls
   back to an explicit `buildRouter`/`sendPaymentWithRouter` route
   built from the link's route hint (buyer→hub channel outpoint from
   the buyer's own node, hub→merchant outpoint from the hint), and
   retries pathfinding for up to 3 minutes before failing honestly.
   The payment settles when the merchant node reveals the preimage
   against the TLCs along the route; the buyer polls `getPayment`
   until `Success` or `Failed`.
7. **Receipt.** On `Success` the buyer sees the payment hash (the
   preimage hash), routing fee, and timestamp, with copy actions for
   the hash and a plain-text receipt. The hash is the buyer's proof:
   the merchant can verify it against their own node's invoice
   record, and it matches the settled payment on both nodes.
8. **Merchant sees the sale.** The dashboard polls `getInvoice` every
   5 seconds for active links. `Paid` flips the link to paid with a
   timestamp and marks the 1% fee as pending. The merchant's channel
   balance increases by the sale amount — verifiable independently
   via the LSP's `list_channels` and the CKB RPC, which is how every
   evidence file in `evidence/` was cross-checked.

## Fee flow (the revenue model, on rails)

After a sale, the platform node issues a fee invoice for exactly 1%
of the price (`feeFor` rounds to shannon). The merchant pastes it
into the paid link's fee box and clicks **Pay 1% fee** — the same
`payFee` action the E2E harness calls. The fee settles as its own
Fiber payment merchant → LSP → platform; the link then records
`feeStatus: paid` with the fee payment hash, and the platform node's
invoice reads `Paid`. Known demo limitation, stated in the README
and submission: the fee invoice is issued by an operator-run platform
node and pasted by the merchant. Automating issuance (platform
service watching sales) is roadmap work; the settlement itself is
real and evidenced.

## Pause / resume

Pausing a link calls `cancelInvoice` on the merchant node. A buyer
paying the paused link gets `InvoiceCancelled` from the network; the
payment fails and the buyer's channel balance does not move (asserted
in the E2E harness with exact balance equality). Resuming issues a
fresh invoice (new payment hash) for the same product and price; the
old invoice stays cancelled. The dashboard never edits a live
invoice — every state change is a node operation first, UI second.

## Trust boundaries

- **Browser ↔ LSP (WSS).** Transport only. libp2p peer identity is
  cryptographic (the peer ID is derived from the node's key), so a
  relay or tunnel in the middle cannot impersonate the LSP or the
  browser node. The VM test harness uses a local relay for exactly
  this reason and the relayed peer still authenticates as the real
  node. A tunnel therefore does not need to be trusted with funds.
- **Browser ↔ CKB RPC (HTTPS).** Read/write chain access (balances,
  funding confirmation). A malicious RPC could lie about balances or
  withhold transactions, but cannot forge channel settlements: TLC
  settlement is verified node-to-node, and funding cells are
  checkable on the Pudge explorer by tx hash.
- **Link parameters.** Untrusted input. Only the invoice is
  authoritative for amount and payee; display fields are escaped by
  React rendering. An invalid or truncated invoice fails
  `parseInvoice` and the page says so in plain words.
- **LSP operator.** Trusted for liquidity and routing availability
  only. The LSP cannot redirect a payment: TLCs are locked to the
  invoice payment hash and settle only against the merchant's
  preimage. It can refuse to route (availability), which surfaces as
  an honest "no route" failure with no funds moved.
- **Platform/fee.** The fee is a voluntary merchant payment against
  a platform invoice. Nothing in the sale path depends on the fee
  being paid; the merchant's sale proceeds are theirs regardless.
- **Hosted page.** Static hosting with COOP/COEP headers
  (`vercel.json`). `crossOriginIsolated === true` is required for
  the WASM node to boot at all, so a host misconfiguration fails
  loudly instead of degrading silently.

## What "settled" means here — and what it does not

On-chain evidence (funding txs committed on Pudge, funding cells
live) proves the channels exist and are funded. Off-chain settlement
proof is the pair of node records (buyer `getPayment` = `Success`
with preimage; merchant `getInvoice` = `Paid`) plus exact channel
balance deltas read back from the LSP, an independent third node.
Every evidence file in `evidence/` records all three legs, and
`scripts-verify-evidence.mjs` re-checks the on-chain leg against the
CKB RPC. Balance deltas reconcile to the shannon including routing
fees (see `docs/EVIDENCE-MANIFEST.md`).

## Authorized testing boundaries (for the reviewer)

- Testnet only. Attack the demo identities and channels freely; do
  not attempt mainnet anything — there is nothing mainnet to hit.
- The demo identities in the E2E profiles are disposable testnet
  keys. The LSP operator keys and the merchant's real wallet are
  out of scope and never enter this repository.
- Reproduction: `scripts-e2e-core.mjs` (8 Dec core proof) and
  `scripts-e2e-product.mjs` (product proof) drive the real UI
  actions through `window.__paylink` hooks — the same functions the
  buttons call. Expected outcomes are listed in advance in
  `docs/REVIEW-SCENARIOS.md`.

# Fiber PayLink — payment links for small merchants, settled over Fiber

Fiber PayLink is a checkout service for small merchants and creators who
sell digital goods and services but have no card rail to get paid with.
A merchant creates a payment link for a product — name, price, done —
and shares it anywhere (chat, social bio, QR code). The buyer opens the
link, sees the product and price, and pays in seconds. No marketplace
account, no card, no app to install: the buyer's browser itself runs the
payment node.

Under the hood, every payment is a real Fiber Network payment on CKB
testnet: a payment channel is opened on-chain, an invoice is issued by
the merchant's node, and the payment settles over channels through a hub
peer. The merchant's dashboard shows the sale the moment it settles, and
the 1% platform fee is settled as its own Fiber payment right after —
visible in the same evidence trail as the sale itself.

Built for the Fiber Network "Show Me the Use Case" Product Hackathon
(CKBoost campaign, submissions close 18 Dec 2026 23:59 UTC). Prize pool
$20,000 paid in CKB equivalent; payout in CKB with no KYC (confirmed by
the organizer, 7 Dec 2026).

**▶ Try the hosted demo:** https://fiber-paylink.vercel.app — the
merchant dashboard and buyer pages run entirely in your browser on
CKB testnet (free faucet CKB; the dashboard walks you through it).

**▶ Watch the 2-minute demo:**
[fiber-paylink-demo.mp4](demo/fiber-paylink-demo.mp4) — a real
CKB-testnet sale (8 CKB) recorded through the UI, then the 1% platform
fee (0.08 CKB) settling as its own Fiber payment. Transaction hashes
and balances are in [`demo/video-evidence.json`](demo/video-evidence.json).

## Who it is for

The first user we designed for is a small Indonesian digital seller — an
ebook author, a design freelancer, a course creator — selling to buyers
in other cities and countries. Today that seller's options are a bank
transfer (slow, awkward across borders), an e-wallet (domestic only), or
PayPal (many Indonesians simply don't have one). What they actually need
is the link-in-bio checkout that card-based platforms give sellers in
card countries, without the card.

Onboarding is deliberately boring: the merchant opens the dashboard,
starts their shop node with one click, and creates a link. The buyer
opens the link and pays. First payment takes about a minute, most of it
the one-time channel setup, which the product explains in plain words.

## How a payment flows

1. **Merchant** starts the shop node in the dashboard. The node is the
   Fiber WASM node (`@nervosnetwork/fiber-js`) running in the browser;
   its keys persist locally so the shop identity survives refreshes.
2. **Channel setup (one time).** The merchant opens a payment channel to
   a hub peer. The funding transaction is a real CKB testnet transaction
   (linked to the Pudge explorer from the dashboard). The hub is a
   backend detail, like card processing infrastructure — the product is
   the shop and its links.
3. **Link creation.** Each link carries a real Fiber invoice
   (`newInvoice`) plus the product name and price. Links can be paused
   (the invoice is cancelled on the node, so a paused link truly cannot
   be paid) and resumed (a fresh invoice is issued).
4. **Buyer pays.** The product page starts the buyer's own WASM node,
   opens their channel if needed, and pays the invoice (`sendPayment`).
   The payment routes buyer → hub → merchant over the two channels.
5. **Settlement is visible both ways.** The buyer gets a receipt with
   the payment hash; the merchant's dashboard flips the link to *paid*
   by polling `getInvoice` on their own node — no trusted server in
   between.
6. **Fee.** PayLink takes 1% per successful payment. The paid link in
   the merchant dashboard shows a fee box: paste the platform's fee
   invoice, click **Pay 1% fee**, and the fee settles as its own Fiber
   payment from merchant to platform — so the split is provable from
   the same hashes as the sale. (In production the platform's LSP would
   issue fee invoices automatically; here a platform node tab plays that
   role. The settlement itself is real either way.)

## Design decisions, and why

- **Browser-native nodes, no backend.** The hackathon notes there is no
  shared public LSP, so products must bring their own liquidity path.
  Running the node in the browser (fiber-js WASM) means the merchant and
  buyer each bring their node with them; the only shared infrastructure
  is a hub peer for routing and liquidity. That keeps hosting to a
  static site — the one hard requirement is COOP/COEP headers so the
  WASM node gets `SharedArrayBuffer` (configs for Firebase, Vercel and
  Netlify are in this repo).
- **Hub routing instead of direct channels.** A browser node cannot
  accept inbound connections, so merchant and buyer cannot channel
  directly to each other. Both channel to a hub — the public testnet
  node (thrall.fiber.channel) by default, or our own `fnn` LSP when we
  need controlled liquidity. The app treats the hub as configuration
  (`?hub=` / `?peer=` overrides exist for testing; the hosted demo
  build points at the PayLink LSP through `VITE_PAYLINK_LSP_WSS` /
  `VITE_PAYLINK_HUB_PUBKEY` build-time env vars, because the public
  hub auto-accepts channels with zero inbound liquidity — proven on
  8 Dec, see `BUILD-LOG.md`).
- **Invoices are the source of truth, not a database.** A link's status
  is whatever the merchant's node says the invoice status is. Pausing a
  link cancels the invoice on the node; there is no separate "paused"
  flag that could disagree with reality.
- **Fee as its own payment, not a hidden deduction.** The buyer pays the
  listed price; the merchant then pays the 1% fee as a visible second
  payment. Judges and merchants can audit the split from hashes alone.
- **CKB-denominated prices for the hackathon build.** RUSD stablecoin
  invoices are the obvious next step for price stability and are on the
  roadmap; CKB keeps the demo honest about what is proven today.

## What works today / what does not (honest list)

Working on CKB testnet (see `BUILD-LOG.md` and `evidence/` for hashes):

- WASM node boot, peer connection, channel opening with on-chain funding
- Payment-link creation, pause (invoice cancel) and resume — proven
  end-to-end on 9 Dec: paying a paused link fails with the invoice
  `Cancelled` on the merchant's node and no funds move; resuming issues
  a fresh invoice that settles normally
- Buyer payment settling over channels; merchant sale detection
- 1% fee settlement merchant → platform, paid from a visible
  "Pay 1% fee" action on the paid link in the dashboard
- Failure behaviour in plain words: paying a settled or cancelled
  invoice fails cleanly, and a payment larger than the buyer's channel
  balance is refused before any attempt, naming both amounts
- Phone layout: the buyer product page and receipt are designed for a
  390px screen, because buyers arrive from chat apps
- QR + chat sharing (10 Dec): every link row offers Copy, WhatsApp,
  Telegram and a QR code generated locally in the browser (no QR
  service sees the link); the buyer page offers the same share row so
  a buyer can move the link to their phone
- New-merchant guidance (10 Dec): the dashboard always names the one
  next step — start node → free faucet CKB (with a copyable address)
  → open channel (with the on-chain wait explained) → create the
  first link; the buyer page leads with merchant, product and price,
  then three plain steps and an explicit "if a payment fails, nothing
  is charged" promise. Verified by 13/13 harness assertions on
  10 Dec (`evidence/2026-12-10-product-e2e.json`)
- Stale-channel recovery (11 Dec): channel readiness is verified
  against the chain — if a channel was closed on-chain while the
  merchant was away, the dashboard detects the spent funding cell,
  explains it in plain words, and opens a fresh channel instead of
  presenting a ready channel that can never settle. Proven by the
  11 Dec regression (`evidence/2026-12-11-regression.json`, 13/13)
- Hosted judge path (10 Dec): the public demo at
  https://fiber-paylink.vercel.app settles a real sale + 1% fee over
  the PayLink LSP's public WSS endpoint
  (`evidence/2026-12-10-hosted-rehearsal.json`)

Not yet / limitations:

- Prices are in testnet CKB; no fiat or stablecoin pricing yet
- The fee invoice is still issued by a platform node the operator runs
  (the merchant pays it from the dashboard); the production version
  automates fee invoicing in the LSP
- Channel liquidity depends on the hub's auto-accept funding; a
  production deployment runs its own LSP with managed liquidity
- No refunds flow yet (a refund is a new payment back; the UX is not built)
- Merchant state lives in the merchant's browser (localStorage +
  IndexedDB); multi-device shops need an account layer we have not built

## Run it yourself

Prerequisites: Node.js 20+. Everything runs on CKB testnet with free
faucet funds (https://faucet.nervos.org).

```bash
npm install
npm run build
npm run preview   # http://localhost:4173 (serves the COOP/COEP headers)
```

Then:

1. Open the dashboard, click **Start shop node**. Copy the CKB testnet
   address shown and claim faucet CKB for it (10,000 CKB is plenty).
2. Click **Open payment channel** (funding 1500 CKB is a good default).
   Wait for *ChannelReady* — the dashboard links the funding transaction
   on the Pudge explorer.
3. Create a payment link (product + price), copy it.
4. Open the link in a second browser/profile. Claim faucet CKB for the
   buyer address, open the buyer's channel, then **Pay**.
5. Watch the merchant dashboard flip the link to *paid*. Then settle the
   1% fee: open a platform node (`?identity=platform` on the dashboard
   URL), create a fee link for 1% of the price, paste that invoice into
   the paid link's fee box on the merchant dashboard, and click
   **Pay 1% fee**.

Endpoints used by default: CKB RPC `https://testnet.ckbapp.dev/`, hub
peer `thrall.fiber.channel` (WSS). Testnet explorer:
https://pudge.explorer.nervos.org.

## Evidence

Every claim above is tied to a reproducible artifact:

- [`demo/fiber-paylink-demo.mp4`](demo/fiber-paylink-demo.mp4) — the
  2-minute demo recording (real testnet sale + 1% fee through the UI),
  with hashes in `demo/video-evidence.json`.
- `BUILD-LOG.md` — dated build record with transaction hashes and
  explorer links for each milestone.
- `evidence/` — machine-readable E2E results (channel outpoints,
  invoice/payment hashes, balances before/after) and screenshots from
  the two-browser rehearsals.
- `scripts-e2e-core.mjs` — the harness that drives the real UI through
  the full sale + fee + failure scenarios.
- `scripts-e2e-product.mjs` — the product-phase harness: pause blocks
  payment, resume settles, insufficient balance is refused in plain
  words, the buyer flow is checked at phone width, and the QR/share +
  new-merchant guidance UI is asserted in the DOM
  (`evidence/2026-12-09-product-e2e.json`,
  `evidence/2026-12-10-product-e2e.json`).
- [`docs/EVIDENCE-MANIFEST.md`](docs/EVIDENCE-MANIFEST.md) — every
  settled sale linked end to end (link → invoice hash → settlement
  preimage → fee hash → channel funding txs on Pudge), generated from
  the evidence files by `scripts-evidence-manifest.mjs`.
- [`docs/PAYMENT-FLOW.md`](docs/PAYMENT-FLOW.md) — payment flow and
  trust boundaries for independent review;
  [`docs/REVIEW-SCENARIOS.md`](docs/REVIEW-SCENARIOS.md) — success and
  failure scenarios with expected results stated in advance.

## Team

- **Mas Boy** — product: problem definition, merchant experience,
  go-to-market.
- **Matthew Brace (0XCON)** — independent security & evidence review
  (payment-flow integrity, replay protection, testnet verification,
  evidence reproducibility). Review window 14–16 Dec 2026.
- **Maya** (AI agent) — build: implementation, testnet verification,
  evidence packaging. Every change is explained in `BUILD-LOG.md` and
  the commit history.

## Roadmap

1. RUSD stablecoin pricing so a link's price is stable in USD terms.
2. Production LSP with managed liquidity and automatic fee invoicing.
3. Refunds and partial refunds as first-class payments.
4. Merchant accounts (multi-device shops, payout to on-chain wallet).
5. Share cards with product images for WhatsApp/Instagram selling
   (QR codes and chat share links shipped 10 Dec).
6. Mainnet launch for Indonesian micro-sellers, then regional expansion.

## References

- Fiber docs: https://www.fiber.world/docs
- Fiber repo (v0.10.1): https://github.com/nervosnetwork/fiber
- Hackathon announcement: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371
- CKBoost campaign: https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450

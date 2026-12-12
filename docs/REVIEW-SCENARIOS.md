# Fiber PayLink — review scenarios (expected results stated in advance)

For the frozen review package (Matthew Brace / 0XCON, 14–16 Dec 2026).
Each scenario states the expected result **before** the observed one,
so a reviewer can run the harness and compare. Harnesses:
`scripts-e2e-core.mjs` (core, 8 Dec) and `scripts-e2e-product.mjs`
(product, 9–10 Dec). Both drive the real UI actions via
`window.__paylink` / `window.__paylinkPay` hooks — the same functions
the buttons call — against the PayLink LSP on CKB testnet, and write
machine-readable evidence to `evidence/`. Balance checks are exact
(shannon-level), read back from the LSP's `list_channels` and the CKB
RPC, not from the UI under test.

## Success scenarios

### S1. Sale settles buyer → LSP → merchant
- **Setup:** merchant, buyer and platform channels `ChannelReady`;
  merchant creates a 6 CKB link.
- **Expected:** buyer `getPayment` = `Success` with preimage; routing
  fee 0.006 CKB (0.1% of 6 CKB at the hub's proportional fee);
  merchant channel +6 CKB, buyer channel −6.006 CKB; merchant
  dashboard flips the link to paid within one 5s poll.
- **Observed:** 8 Dec core (`evidence/2026-12-08-core-e2e.json`), 9 Dec
  product (`evidence/2026-12-09-product-e2e.json`), 10 Dec regression
  + product runs. Deltas reconciled exactly each time.

### S2. 1% platform fee settles merchant → LSP → platform
- **Expected:** fee payment `Success`; platform invoice `Paid`;
  platform channel +0.06 CKB on a 6 CKB sale; merchant link records
  `feeStatus: paid` with the fee payment hash.
- **Observed:** every product run (fee hashes in
  `docs/EVIDENCE-MANIFEST.md`).

### S3. Resume after pause settles with a fresh invoice
- **Expected:** resume issues a new payment hash (≠ paused hash);
  paying the new link succeeds as in S1.
- **Observed:** 9 + 10 Dec runs (hash pairs in the manifest).

### S4. Buyer flow at phone width (390px)
- **Expected:** product, price and merchant render first; one clear
  pay action; receipt shows a copyable payment hash.
- **Observed:** mobile screenshots in `evidence/` (9 + 10 Dec),
  read visually, plus DOM assertions in the 10 Dec harness.

### S5. QR + chat share (10 Dec)
- **Expected:** dashboard link row offers Copy, WhatsApp
  (`wa.me`), Telegram (`t.me/share`) and a locally generated QR
  (`data:image` — no third-party QR service); buyer page offers the
  same share row for the open link.
- **Observed:** DOM assertions in the 10 Dec product run.

### S6. New-merchant guidance (10 Dec)
- **Expected:** dashboard always names one next step in order —
  start node → faucet (with copyable address) → open channel (with
  the on-chain wait explained) → create first link. A balance below
  the channel minimum routes to the faucet step, never to a dead end.
- **Observed:** DOM assertion in the 10 Dec product run; checklist
  states derive from live node/channel state.

## Failure scenarios (no funds may move in any of them)

### F1. Paying a paused link
- **Expected:** merchant `getInvoice` = `Cancelled`; buyer payment
  fails with `InvoiceCancelled`; buyer channel balance identical
  before/after (exact equality asserted); UI says the seller paused
  the link.
- **Observed:** 9 + 10 Dec runs, assertion PASS.

### F2. Price above the buyer's channel balance
- **Expected:** pre-flight refusal naming both amounts ("Your channel
  holds X CKB, but this payment needs 5000 CKB…"); no payment
  attempted; balance unchanged.
- **Observed:** 9 + 10 Dec runs, assertion PASS.

### F3. Double-paying a settled invoice
- **Expected:** second payment rejected ("Payment session already
  exists … status: Success"); no second charge.
- **Observed:** 8 Dec core run (recorded in the core evidence file).

### F4. No route (public hub with zero inbound liquidity)
- **Expected:** payment fails `PathFind error: no path found`; UI
  translates to "no payment route is available right now…"; no funds
  move. This is the documented reason the product runs its own LSP.
- **Observed:** 8 Dec thrall attempt
  (`evidence/2026-12-08-core-e2e-thrall-attempt.json`): channels
  reached `ChannelReady` with hub-side balance 0 CKB and the payment
  correctly failed instead of half-settling.

### F5. Expired / invalid / truncated link
- **Expected:** `parseInvoice` failure or expiry surfaces as
  plain-words guidance ("ask the seller for a fresh link"); no
  payment attempted.
- **Observed:** code path in `PayPage` + `friendlyPaymentError`
  mapping; expiry branch covered by the error translator. (A live
  24h-expiry wait is impractical in the harness; the reviewer can
  force it by cancelling — F1 exercises the same surface.)

### F6. Channel not ready yet
- **Expected:** pay is refused with the setup-wait explanation;
  dashboard blocks link creation with "open a payment channel
  first"; no invoice is issued against an unready channel.
- **Observed:** validation in the create-link action + pay pre-flight;
  exercised implicitly on every cold-profile harness boot.

### F7. Returning merchant whose channel closed while offline (12 Dec)
- **Expected:** the dashboard detects the dead channel from the chain
  (funding tx committed, funding cell spent) even when the local node
  still reports it `ShuttingDown`/`ChannelReady`, says so in plain
  words, and opens a fresh channel instead of waiting forever. A
  channel still negotiating funding (tx pending) is never mistaken
  for dead.
- **Observed:** 12 Dec regression — the 11 Dec merchant channel
  (`0x9d80dd4806a4b090501f768b7ba827c7d714ebe5fcce8952bb60cb7ffbe599ea`)
  was Closed on the LSP while the browser node looped a rejected
  force-close; after the fix the dashboard marked it spent, opened
  channel `0x91301c315cd7142cf0343661e0951c499d80d143a496807e45cd0f71ec88a8a7`
  (funding tx
  `0x8a6c3bc68340f4aac36c3aaf1d62c18418b74794498c3c0a32ac0fcc8a131d50`,
  committed, cell live), and the full product flow settled
  (`evidence/2026-12-12-regression.json`, 13/13 PASS).

## Invariants a reviewer can check independently

1. Every funding tx in the manifest is `committed` on Pudge and its
   funding cell is live (`scripts-verify-evidence.mjs` re-checks
   this against the CKB RPC).
2. For each settled sale: merchant delta = +price −fee −fee-routing;
   buyer delta = −price −routing; platform delta = +fee. All three
   reconcile from LSP `list_channels` alone.
3. Paused/over-balance attempts: buyer balance before = after,
   exactly.
4. The amount paid always equals the invoice amount from
   `parseInvoice`, regardless of URL display parameters (tamper
   `&amount=` in a link and observe the invoice amount win).
5. `crossOriginIsolated === true` on the hosted page; without it the
   WASM node refuses to boot rather than running degraded.

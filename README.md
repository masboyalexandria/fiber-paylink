# Fiber PayLink — Payment links for micro-sellers on Fiber Network

> **Hackathon:** "Show Me the Use Case" Fiber Network Product Hackathon
> (Nervos Community Catalyst) — **4–18 Dec 2026**, submissions via CKBoost.
> **Deadline: Fri 18 Dec 2026 23:59 UTC = Sat 19 Dec 2026 07:59 WITA.**
> Prize pool **$20,000** (1st $6,500 / 2nd $3,500 / 3rd $2,000 / 4th $1,000 /
> 5th $500 / 5× $500 community choice / $2,000 feedback rewards / $2,000 surprise prizes).
> Re-verified on the live CKBoost campaign page 4 Dec 2026 (see BUILD-LOG.md).
> Announcement: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371

## The product (one line)

**One-link checkout that lets an Indonesian micro-seller (UMKM / freelancer)
receive a cross-border micropayment in seconds, with no PayPal, no bank,
no app install — the buyer just opens a link and pays over Fiber.**

## The problem

- Indonesia has ~64 million micro/small businesses; many sell digital goods,
  food, crafts or freelance services to buyers abroad (or in other cities).
- Getting paid cross-border today means PayPal / Wise / bank transfer:
  accounts, fees, minimums, days of waiting — or it simply doesn't work
  (many Indonesians have no PayPal at all).
- Fiber Network is a payment-channel network on CKB: off-chain payments
  settle in ~60ms at near-zero cost, in CKB or stablecoins (RUSD).

## How it works (demo flow, testnet)

1. **Seller** opens the app, starts an in-browser Fiber node (one click),
   fills in item name + price, and gets a shareable payment link.
   Behind the link is a real Fiber invoice (`newInvoice`) from the seller's node.
2. **Buyer** opens the link — no account, no install. Their browser starts
   its own Fiber node (fiber-js WASM), opens a channel to a public testnet
   node if needed, and pays the invoice (`sendPayment`).
3. **Seller dashboard** polls the invoice status and flips to **PAID** with
   payment hash + amount. Both sides see the same payment settle off-chain.
4. Everything runs on **CKB testnet** with free faucet funds
   (https://faucet.nervos.org). No real money moves in the demo.

## Why this idea (and not the alternatives)

- **Merchant checkout / payment links** is an explicitly listed hackathon area.
- **Simplest end-to-end path:** the whole payment flow runs in the browser
  via `@nervosnetwork/fiber-js` (WASM node). No server, no LSP to operate,
  no backend to host — the announcement itself warns there is *no shared
  public LSP* and teams must run Fiber locally or on their own server.
  A browser-node product sidesteps that infra burden entirely.
- **Real PMF story:** a named audience (Indonesian UMKM/freelancers),
  a named pain (cross-border micropayments without PayPal), a credible
  acquisition path (seller shares link on WhatsApp/Instagram — channels
  sellers already use).
- Alternatives considered and set aside: pay-per-minute metered content
  (needs content gating + metering UX, more moving parts); social tipping
  (weaker willingness-to-pay story); gaming payments (needs a game).

## Tech

- **Frontend:** Vite + React + TypeScript (this repo).
- **Fiber:** `@nervosnetwork/fiber-js@0.10.1` — Fiber node compiled to WASM,
  running inside the browser. Key calls: `start`, `nodeInfo`, `listPeers`,
  `connectPeer`, `openChannel`, `newInvoice`, `sendPayment`, `getPayment`,
  `getInvoice`.
- **Network:** CKB testnet. Public WSS peer from Fiber docs Network Resources:
  `bottle.fiber.channel` (`/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`).
  Config template: `public/fiber-config/testnet.yml` (Fiber v0.10.1).
- **Hosting:** static site (Vercel/Netlify/Firebase Hosting) — must serve
  `Cross-Origin-Opener-Policy: same-origin` +
  `Cross-Origin-Embedder-Policy: require-corp` headers, otherwise the
  WASM node cannot start (SharedArrayBuffer requirement).
- **No backend.** Payment-link state lives in the URL + the seller's
  browser node; invoice status is read from the seller's own node.
- **Future (post-hackathon):** RUSD stablecoin invoices so prices are
  stable in USD; seller payout/withdrawal to on-chain CKB wallet.

## Status — DAY 1 VERIFIED (4 Dec 2026)

Build window opened 4 Dec. Day 1 verification complete (details in
`BUILD-LOG.md`): the fiber-js WASM node boots in-browser
(`crossOriginIsolated === true`), `nodeInfo` reports v0.10.1 on CKB
testnet, and `listPeers` shows a live connection to the public testnet
peer (thrall.fiber.channel) for both seller and buyer test identities.
Two funded testnet identities (10,000 CKB each from the Pudge Faucet)
are prepared. Channel/invoice/payment flows land in the 8–9 Dec build.

Earlier scaffolding (29 Nov 2026), prepared before the build window:

- Vite + React + TS skeleton, `fiber-js@0.10.1` installed and verified
- `public/fiber-config/testnet.yml` (official v0.10.1 testnet template)
- Cross-origin isolation headers in `vite.config.ts`
- This README + `PLAN.md` (build plan) + `src/` stubs marked TODO
- `npm run build` passes on the skeleton

**Build starts 4 Dec 2026.** See `PLAN.md` for the day-by-day plan.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 — check `crossOriginIsolated === true` in console
npm run build      # production build
npm run preview    # serve the production build (with isolation headers)
```

Prerequisites: Node.js 20+, npm. For the payment demo you also need CKB
testnet funds from https://faucet.nervos.org (free).

## Key references

- Fiber docs — Run a WASM node: https://www.fiber.world/docs/quick-start/run-a-node/fiberjs
- Fiber docs — Basic transfer (two nodes): https://www.fiber.world/docs/quick-start/basic-transfer
- Fiber docs — Cheat code (CLI/RPC): https://www.fiber.world/docs/res/cheat-code
- Fiber repo (v0.10.1): https://github.com/nervosnetwork/fiber
- Hackathon announcement: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371
- CKBoost (submission platform): https://ckboost.netlify.app

## Payout status — ⚠️ BELUM TERVERIFIKASI

The announcement lists prizes in **$** but states **no payout currency and
no payout method** (no wallet, no CKB/USDT/USDC mention, no KYC clause).
CKBoost itself is a JS app whose content could not be read without login.
CKBoost's DAO proposal describes campaign rewards funded on-chain in CKB or
UDTs, which *suggests* crypto payout, but that is **not** confirmation for
this hackathon's prizes. Must be confirmed via CKBoost (after registration)
or the Build on CKB Telegram group before counting on any payout route.

## Rules compliance notes

- New project, built in the 4–18 Dec window. No pre-existing code reused.
- User-facing product (not infrastructure) — required.
- Code need not be open source, but must be privately available to judges —
  this repo is public, which satisfies it.
- AI tools explicitly allowed; up to $20 AI tooling allowance for successful
  submissions.
- No KYC / no excluded-country clause found in the announcement.
- Functional demo required; hosted interface + video demo mandatory.

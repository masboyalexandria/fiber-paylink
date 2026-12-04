# Fiber PayLink — BUILD LOG

## Day 1 verification — 4 Dec 2026 (cron `fiber-day1-4des`)

Scope kept to Day 1 only so ETHGlobal (submit 7 Dec 01:00 WITA) is not
displaced. Nothing was submitted to CKBoost in this run.

### 1. CKBoost registration + campaign re-verification (live page, 4 Dec)

Read-only check of the live campaign page
(https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450),
no wallet connected:

- Campaign status: **active**, progress 32%, Started 11/27/2026, **Ends 12/19/2026**.
- **Submission deadline (live page): "Submissions close on Friday 18 December 23:59 UTC"**
  = **Sat 19 Dec 2026 07:59 WITA**. Rules repeat: "Submit your project before
  18 Dec 2026, 23:59 UTC." This **supersedes** the 2 Dec note claiming
  19 Dec 23:59 UTC / 20 Dec 07:59 WITA. Target submit stays **17 Dec**, which
  is safe under the corrected deadline.
- **Prizes (live page): $20,000 pool** — 1st $6,500 / 2nd $3,500 / 3rd $2,000 /
  4th $1,000 / 5th $500, plus 5 × $500 community choice awards, $2,000 in
  feedback rewards (10 teams), $2,000 in surprise prizes. This supersedes the
  2 Dec note claiming "5 × $4,000 in CKB". Rewards tab: "No rewards
  configured for this campaign." — payout currency/method still unstated.
- Registration quest: 100 pts, **84 completions** (was 59 on 2 Dec),
  Total Points 8400.
- Mas's registration tx `0x95c5215a…0270` remains committed on CKB testnet.
  His personal 100-pts approval state cannot be read without connecting his
  wallet (his hand step); indirect sign: his CKB testnet balance is back to
  **9,999.9997 CKB** (block 0x16317b9) from 9,354 CKB recorded right after
  submission, consistent with a quest deposit return — recorded as
  consistent-with-approval, not proof of it.
- Mas's CKB testnet address:
  `ckt1qrejnmlar3r452tcg57gvq8patctcgy8acync0hxfnyka35ywafvkqgjmntn308zcvz86u34y7ucg4dtwv09kl98qqv3yvmm`

### 2. WASM node boot — VERIFIED

Implemented `src/lib/fiber.ts` (start/stop, nodeInfo, listPeers, connectPeer,
persisted per-identity keys in localStorage) and a Day 1 verification panel
in `src/components/NodeStatus.tsx`. `npm run build` passes.

Headless Chrome test against the production build (`vite preview`), both
identities:

- `crossOriginIsolated === true`
- Node boots: `nodeInfo` → version **0.10.1** (commit d9b6bbd 2026-11-14),
  testnet chain_hash `0x10639e08…f9606`, channel auto-accept min funding
  100 CKB (`0x2540be400`), RUSD whitelisted.
- `listPeers` → **1 peer connected**: pubkey
  `024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042`
  (public testnet node thrall.fiber.channel, Qmes1EBD…), `peers_count 0x1`,
  for both seller and buyer identities.

Two real bugs found and fixed on the way (recorded for the 8 Dec build):

1. YAML config must be parsed with `schema: 'failsafe'` (default schema
   coerces `0x…` hex to numbers and the WASM parser panics), but failsafe
   cannot serialize JS booleans — `announce_listening_addr` is set as the
   string `'false'`.
2. VM harness only: this VM's Chrome cannot use the egress proxy
   (ERR_TUNNEL_CONNECTION_FAILED), so the test ran through a transparent
   local relay (`scripts-day1-relay.mjs`: RPC + WSS pipe; libp2p peer
   identity is cryptographic, so the relayed peer still authenticates as
   the real public node). Production browsers dial
   `https://testnet.ckbapp.dev/` (CORS `allow-origin: *` verified) and
   `wss://thrall.fiber.channel` directly; endpoint overrides
   (`?rpc=&peer=`) exist only for the harness. Native `fnn` fallback was
   not needed — WASM works.

Evidence: `/tmp/fiber-day1-seller.json`, `/tmp/fiber-day1-buyer.json`,
screenshot `/tmp/fiber-day1.png` (VM-local, regenerable via
`scripts-day1-browser-test.mjs`).

### 3. COOP/COEP + host decision

- Local production preview serves `Cross-Origin-Opener-Policy: same-origin`
  + `Cross-Origin-Embedder-Policy: require-corp` (verified by response
  headers and by `crossOriginIsolated === true` in Chrome).
- **Chosen host: Firebase Hosting** (custom headers supported; Mas already
  used it for HybridScribe). Configs committed and validated:
  `firebase.json`, `vercel.json`, `public/_headers` (Netlify/Cloudflare
  Pages) — all set the same two headers.
- **Deploy not yet executed**: no Firebase/Vercel/Cloudflare login exists on
  this VM (Vercel + Cloudflare connectors not connected; firebase-tools has
  no stored login). First deploy needs Mas's Google login once (hand step,
  prepared for the 8 Dec build run) — or he connects the Vercel/Cloudflare
  connector. GitHub Pages was rejected: it cannot set COOP/COEP headers.

### 4. Test identities (testnet only)

Pre-generated seller + buyer identities; private keys in
`~/workspace/frantic-and-agents/fiber-test-identities.json` (chmod 600,
agent-operational testnet keys — never Mas's wallet). Each funded with
**10,000 CKB** from the Pudge Faucet, balances re-verified on-chain:

| Identity | CKB testnet address | Faucet tx | Balance |
|---|---|---|---|
| seller | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqww55plvkjj0ejrty3aygjgay57nxsgymcftmnad` | `0xa3e6925f5f2c4d6ae5f774596682b02cfcf4adf32943ba9b1173902992349a9a` | 10,000 CKB |
| buyer | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqvth5cded2f6486ez4fhezhcmuke0yec8snt9ung` | `0x5860e80b7dd3c389b1f386998aef8665c79834d536ab89dc1645db861f96905a` | 10,000 CKB |

For the 8 Dec build, seed the browser app with these keys via localStorage
(`fiber-paylink:seller:fiber-key` / `:ckb-key`, same for buyer) so the
funded identities are the ones opening channels. No real funds used.

### 5. Next (cron `fiber-build-8des`, 8 Dec 09:00 WITA)

Channel + invoice + payment end-to-end (seller ↔ public node ↔ buyer),
then payment links + dashboard, deploy (needs Mas's one-time Firebase
login), demo video, submission texts, submit target 17 Dec — hard stop
**19 Dec 07:59 WITA**.

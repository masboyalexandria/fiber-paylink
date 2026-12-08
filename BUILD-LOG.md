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

---

## Core build — 8 Dec 2026 (cron `fiber-build-8des`)

### 1. Campaign re-verified live (8 Dec 08:59–09:02 WITA, read-only)

Full field list in `../SUBMISSION-FIELDS.md`. Corrections vs older notes:
the final submission quest **"Share your project details" already exists**
(15 subtasks, no dedicated repo/demo/video URL fields — links go in
subtask 10 text); judging criteria on the page are **5** (Completeness &
Functionality; Use Case & Market Potential; Innovation & Originality;
Technical Quality; Presentation & Demo); prize text on the Overview reads
1st $8,000 / 2nd $5,000 / 3rd $3,000 / Best Use Case $2,000 / Community
Choice $2,000 (differs from the 4 Dec reading — page text is the current
source, Rewards tab shows points only); registrations **108** (was 84).
Deadline unchanged: **18 Dec 23:59 UTC = 19 Dec 07:59 WITA**, submit
target 17 Dec. fiber-js latest is still **0.10.1** (0.11.0-rc2 on the
`next` tag — staying on stable).

### 2. Core payment path implemented (commit `ad6ed2a`)

- `src/lib/fiber.ts`: channel lifecycle (`openChannel`, `listChannels`,
  wait-for-`ChannelReady` with on-chain funding confirmation), invoices
  (`newInvoice`/`getInvoice`/`cancelInvoice`), payments (`sendPayment`
  with route-retry while graph gossip settles, `getPayment` polling),
  shannon helpers, hub configuration (`?hub=`/`?peer=` overrides).
- Merchant dashboard (`SellerDashboard.tsx`): shop node, channel setup
  with Pudge explorer link, payment links (create / pause = real invoice
  cancel / resume = fresh invoice), live sale polling, 1% fee settlement.
- Buyer product page (`PayPage.tsx`): product + price first, channel
  setup, pay, receipt with payment hash.
- Platform identity (fee recipient) created and funded with 2,000 CKB
  from the seller test identity — tx
  `0x0089a3be973f5e9742835535ff6f624dba5a4d1a70e0b17ca52a11e046001524`
  (committed; https://pudge.explorer.nervos.org/transaction/0x0089a3be973f5e9742835535ff6f624dba5a4d1a70e0b17ca52a11e046001524).
  Platform CKB address:
  `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq02mevaq9xkv5hwlf5s5jv3ws79c3a0kdchv5da9`

### 3. Public-hub attempt — channels proven, payment route impossible (honest failure)

E2E run against the public hub thrall.fiber.channel
(`evidence/2026-12-08-core-e2e-thrall-attempt.json`):

- Merchant channel `0xd1c1abcb93cc38eb6a748b56a7b9bef6760fd87e6b7f3a0f37d060e2de46d37f`
  reached **ChannelReady**; funding tx
  `0x78ae71bb76d231bad2ca56a423b7dcbf53ebbfcc23496190f2b332b6b95500b6`
  (https://pudge.explorer.nervos.org/transaction/0x78ae71bb76d231bad2ca56a423b7dcbf53ebbfcc23496190f2b332b6b95500b6).
  Balances: merchant 1400 CKB, **hub side 0 CKB**.
- Buyer channel `0x9ef4b9806c195044a7b25a079173af2c593521d277fc350695ca27f59a42f854`
  reached **ChannelReady**; funding tx
  `0x14ae2885dbb373cdefa6bc72c6a0408f8697942e0f961ea2f47a3a1ce0ca7ec3`
  (https://pudge.explorer.nervos.org/transaction/0x14ae2885dbb373cdefa6bc72c6a0408f8697942e0f961ea2f47a3a1ce0ca7ec3).
  Balances: buyer 1400 CKB, hub side 0 CKB.
- Payment link invoice issued (`fibt1…`, payment hash
  `0x436aad9c2981892d1517adefecdf3200363e076d9e0acd379bf316fcb21c9a9c`).
- Buyer payment **failed**: `PathFind error: no path found`. Root cause:
  the public hub auto-accepts channels with **zero acceptor funding**, so
  the hub→merchant direction holds 0 CKB and no route can carry a
  payment to the merchant. This is a liquidity fact about the public
  testnet hub, not an app bug — and it is exactly why the organizer
  warns there is no shared public LSP. A first harness run also orphaned
  one 1500 CKB testnet channel (funding tx
  `0xe0b8b667311d284d90c46951d2d69e526024cd8c3fee104a463a55b37a7d88a5`)
  when an ephemeral browser profile was discarded; the harness now uses
  persistent per-identity profiles so node state survives reruns.

### 4. PayLink LSP — the product's liquidity backend

Local `fnn` v0.10.1 (official release binary) running as the PayLink LSP:

- Pubkey `026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc`,
  peer id `QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC`,
  WS `/ip4/127.0.0.1/tcp/8229/ws/p2p/QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC`,
  RPC `http://127.0.0.1:8227/`.
- Auto-accept channel funding **2,000 CKB** (merchant inbound liquidity
  by design), funded with 3,000 CKB — tx
  `0x72ef3818c8f4e3a208f8652a156ee0a239170d440c5095b7b2e3519cf5b2d05a`
  (https://pudge.explorer.nervos.org/transaction/0x72ef3818c8f4e3a208f8652a156ee0a239170d440c5095b7b2e3519cf5b2d05a).
  LSP CKB address:
  `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2ruaj2vgdplnv080y2765l64ykv8t945sfg5hg0`
- VM quirks (harness only): fnn reaches the CKB RPC through the local
  relay (the VM egress proxy is not usable by the Rust binary directly);
  `announce_private_addr` is on so the WS address is discoverable.
  Production browsers talk to public endpoints directly.
- Architecture statement for the submission: PayLink operates its LSP
  the way card processors operate their infrastructure; the product is
  the merchant service. Hosted-demo exposure of the LSP (public WSS) is
  a 13–14 Dec deploy task.

### 5. CORE PROVEN — sale + fee settled on CKB testnet (8 Dec, LSP hub)

Full machine-readable trail: `evidence/2026-12-08-core-e2e.json` +
screenshots; independently re-verified against the chain by
`scripts-verify-evidence.mjs` (**ALL ON-CHAIN CHECKS PASSED**: every
funding tx committed, every funding cell live).

Channels (all `ChannelReady`, funding cells live on Pudge):

| Channel | Funding tx | Balances at ready |
|---|---|---|
| Merchant ↔ LSP `0xe0d498a192416b55dfb30759c9947c2b6d2f9d5cd404e61bb1fd930b697148ff` | `0x9cef37fc92927e7088df68a3e0c86a18c861e144da9b8184138c61e0117e7e33` | merchant 1400 / LSP 1900 CKB |
| Buyer ↔ LSP `0x74427775e69af5cc177dc6357e1547384ad5a68fdc22c80e90f40471b03798bc` | `0x857f7230e4a8f0136ba61a6086efd2fadf38d99a69e1ac230bb791e4e8fbe0a3` | buyer 1400 / LSP 1900 CKB |
| Platform ↔ LSP `0x5ac9349f3a9a8032a8d01037ae23dca4619a9d0623dc4868962098544a32db8e` | `0x1dd9aa9b12dcc272f82a19046b4fed94f9a071c6c01945b8db635d4bd5ea8b9f` | platform 400 / LSP 1900 CKB |

Explorer: https://pudge.explorer.nervos.org/transaction/<tx> for each.

Sale (buyer → LSP → merchant, 10 CKB "Ebook: Panduan Jualan Digital"):

- Invoice `fibt10000000001peymvjde5cjgfw0pnm6vk3fz5965tpen3nnnlv9r9402jjds06frc7a6t26khrz5dwhquggw4yvw0hv30cn3vt5kr544gtueqeax6afqtszlp4q464yl09sv7ke2v730jrhlxxnnayegvscnqcuwqer32n6ux5zlvqtd6t3qehdptmcudg004htvz5r2lathre05gjdlqlz7v7mnfk46kxqttgprqefx36jvmeth70slmelxz98jqdyz7g7hd462cdunyj9yz7szrh9sywhevd7fssktlgzzftkxdlt644v603hsvk7c9ag4nkmp0lu9n8x0mvt07nd3cqhk7z4l94hvys5vcxw0vs0n4fugqpp7w0x`
- Payment hash `0x79081d2df83589472af5092730684c25692df7f43ee4fa9061fa0927ed22f5c6`,
  preimage `0x2f84afab042542ad5d6a45443231ba526ae9c64b4e37d802ff1cabcfdaf89e36`,
  `getPayment` status **Success**, routing fee 0.01 CKB.
- Balance proof: merchant channel 1400 → **1410 CKB**, LSP side
  1900 → 1890; buyer channel 1400 → 1389.99 (10 + 0.01 fee), LSP side
  1900 → 1910.01. Merchant dashboard flipped the link to *paid* by
  polling its own node's `getInvoice`.

Platform fee 1% (merchant → LSP → platform, 0.1 CKB):

- Fee invoice payment hash `0x0c748e534333598c326bd1cb4cd52f6af596bbbf5fae25361c592ebbfc3ce971`,
  settled **Paid** on the platform node; platform channel balance
  400 → **400.1 CKB**; merchant link records `feeStatus: paid` with the
  fee payment hash.

Failure case (representative, recorded in the same evidence file):
paying the settled invoice a second time is rejected —
`Payment session already exists … with payment session status: Success`
— no double charge.

Two engineering fixes came out of this run and are in the code:
(1) a locally-hosted LSP announces private addresses, which gossip
policy rejects unless the browser node processes private addresses
(`announce_private_addr` when the hub is local); (2) payment links now
carry a Lightning-style route hint (hub pubkey + merchant channel
outpoint) and the pay flow falls back to an explicit
`buildRouter`/`sendPaymentWithRouter` route if graph pathfinding has
not caught up — the gossip path succeeded in this run, the hint is the
safety net. LSP top-ups during the run: seller→LSP 2500 CKB tx
`0xced731242491c8a814159f920532f11c508668c3d166ed153c46a18bf9d86384`,
buyer→LSP 2500 CKB tx
`0xcf276d4145d30b45acc97c05804bf0ebb2aff90191b64887dc1bf3fec55ffb15`
(both committed; LSP now holds ~6000 CKB testnet for channel funding).

Next: 9 Dec product polish (pause/resume proof, error states, mobile),
13–14 Dec deploy + public LSP exposure + video, 14–16 Dec Matthew
review window, submit 17 Dec. Escalation checkpoint 10 Dec 12:00 WITA
is **cleared** — the core settled on 8 Dec.


---

## Demo video — 8 Dec 2026 (Mas's order 10:50 WITA, pulled forward from 13–14 Dec)

**Final video: `demo/fiber-paylink-demo.mp4`** — 1:59, 1280×800, silent with
text captions, 4.4 MB. Recorded through the real UI (typed product, clicked
Create link, clicked Pay) in three role windows (merchant / buyer / platform)
against the PayLink LSP on CKB testnet. No mock anywhere in the flow; node
boot and channel setup happened before recording (channels were already
ChannelReady), everything shown settling settles live during the take.
Recorder: `scripts-video-demo.mjs` (CDP screencast + caption overlays),
cards: `scripts-video-cards.mjs`, assembly: `scripts-video-assemble.sh`.
Machine-readable trail: `demo/video-evidence.json`.

Flow on camera (take 4, the shipped take): merchant creates link
"Sesi Mentoring Bisnis Online" (8 CKB) → buyer opens the link, product and
price first → buyer pays → receipt "Paid ✓" with payment hash → merchant
dashboard flips the link to paid (5 sales · 65 CKB received) → platform
issues the 1% fee invoice → merchant link shows `fee 1%: paid`.

Settlement proof for the take on camera (all re-verified after recording
against the LSP's `list_channels` and the CKB RPC):

- Sale payment hash `0xd833d81d2db20ce38f52c8e791ea800454f2f56b8efdd6a2e0d7c27740b5b177`,
  preimage `0xfd3a091ed03821b38833baa55633b8955b22ad078f0a94ca369abe3e3852bfbf`,
  status **Success**, routing fee 0.008 CKB.
- 1% fee payment hash `0xece4352a8acf9d7dfd801d7feb2290f1ae4e6b544d3bb6fbcae3ab4739ae6313`
  (0.08 CKB), settled Paid on the platform node.
- Balance deltas across the take reconcile exactly: merchant channel
  1456.42943 → 1464.34935 CKB (+8 sale, −0.08 fee, −0.00008 routing);
  buyer 1342.943 → 1334.935 (−8 −0.008); platform 400.57 → 400.65 (+0.08).
- Channel funding txs shown on the closing card, all `committed` on Pudge:
  merchant `0x9cef37fc92927e7088df68a3e0c86a18c861e144da9b8184138c61e0117e7e33`,
  buyer `0x857f7230e4a8f0136ba61a6086efd2fadf38d99a69e1ac230bb791e4e8fbe0a3`,
  platform `0x1dd9aa9b12dcc272f82a19046b4fed94f9a071c6c01945b8db635d4bd5ea8b9f`
  (https://pudge.explorer.nervos.org/transaction/<tx>).

Takes and honesty notes:

- Take 1 (Template Toko Online, 15 CKB) settled the sale but the recorder
  matched the morning's fee invoice and left the 1% fee pending; the fee was
  then settled for real before take 2 (fee hash
  `0x328aa663c4d74bda77…` on the platform link) and take 1 was discarded.
  Evidence kept: `demo/video-evidence-take1.json`.
- Take 2 was discarded for a caption badge overlapping the page title;
  take 3 for a visible float artifact in the sales total
  (`0.44999999999999996 CKB`), fixed in `SellerDashboard.tsx`
  (`parseFloat(totalSales.toFixed(2))`) before take 4. Evidence kept:
  `demo/video-evidence-take2.json`, `demo/video-evidence-take3.json`.
  Every discarded take's sale and fee settled for real on testnet — the
  dashboard history in the final video (5 sales · 65 CKB) is those sales.
- Working-vs-mocked: **fully working**. The only programmatic step is the
  merchant's fee payment, triggered via the same `payFee` action the code
  exposes (the merchant UI has no fee button yet — fee settlement is a
  platform-side step after each sale; adding a visible fee action is a
  9 Dec polish item). The demo runs on localhost pre-deploy; the final
  submission video will be re-recorded on the hosted URL at deploy
  (13–14 Dec) so judges see the public link.
- LSP restart note: the fnn LSP's `FIBER_SECRET_KEY_PASSWORD` from the
  morning run was not recorded; the encrypted `ckb/key` was restored from
  the raw testnet key held in `~/workspace/frantic-and-agents/` (address
  re-derived and matched before restore), re-encrypted under a new
  password stored at `~/workspace/frantic-and-agents/fiber-lsp-password.txt`
  (chmod 600). Same key, same identity, channels uninterrupted.

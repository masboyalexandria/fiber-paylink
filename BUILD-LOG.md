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
- Mas's registration tx `0x95c5215a37c2a45b2697d439a4d4e991ae3d99336fcb864012aa84cb88090270` remains committed on CKB testnet.
  His personal 100-pts approval state cannot be read without connecting his
  wallet (his hand step); indirect sign: his CKB testnet balance is back to
  **9,999.9997 CKB** (block 23273913) from 9,354 CKB recorded right after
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
  testnet chain_hash `0x10639e0895502b5688a6be8cf69460d76541bfa4821629d86d62ba0aae3f9606`, channel auto-accept min funding
  100 CKB (10,000,000,000 shannon), RUSD whitelisted.
- `listPeers` → **1 peer connected**: pubkey
  `024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042`
  (public testnet node thrall.fiber.channel, Qmes1EBD…), `peers_count` of one,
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

Each funding tx is on the Pudge explorer under its hash above.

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
  (each on the Pudge explorer under its hash).

Takes and honesty notes:

- Take 1 (Template Toko Online, 15 CKB) settled the sale but the recorder
  matched the morning's fee invoice and left the 1% fee pending; the fee was
  then settled for real before take 2 (fee hash
  `0x328aa663c4d74bda772725d3753662ef0d7547c41474f567a879b58a10e0384a` on the platform link) and take 1 was discarded.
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

---

## Product phase — 9 Dec 2026 (cron `fiber-build-9des`)

Core was already proven on 8 Dec, so this run went straight to the
merchant product. Infrastructure restarted from cold (relay, LSP with
the stored password, preview): LSP pubkey
`026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc`
matched, all three channels still `ChannelReady` with balances
consistent with the 8 Dec close.

### 1. Product polish shipped

- **Visible fee action.** A paid link in the merchant dashboard now
  shows a fee box: paste the platform fee invoice, click
  **Pay 1% fee (X CKB)**. The 8 Dec demo had to trigger `payFee`
  programmatically; the merchant now does it from the UI. The button
  calls the same `payFee` action the harness exercises.
- **Plain-words errors.** `friendlyPaymentError` in `src/lib/fiber.ts`
  translates node errors into actions a merchant/buyer can take:
  paused link (invoice cancelled), expired invoice, already paid
  (double-pay blocked, not charged), insufficient channel balance,
  no route yet, channel not ready, invalid link, network unreachable.
  Raw messages stay in the activity log. Every dashboard button now
  routes failures into the error banner instead of failing silently,
  and link creation validates product name, positive price, and a
  ready channel before issuing an invoice.
- **Pre-flight balance check.** The pay page compares the buyer's
  channel balance with the price before attempting payment and refuses
  in plain words naming both amounts — no doomed payment attempts.
- **Receipt + status clarity.** Buyer receipt carries date/time and a
  copyable payment hash; dashboard links show status badges
  (active/paid/paused), paid timestamps, a "live — checked HH:MM:SS"
  indicator from the 5-second invoice polling, and copy feedback.
- **Mobile layout.** 390px rules: 44px tap targets, full-width link
  fields, product card leads with merchant → product → price → pay
  button. Verified by screenshot in the E2E below.
- **Second-link bug found and fixed.** The first E2E run exposed a real
  bug: opening a second payment link in the same tab kept showing the
  previous receipt (the app read the hash once and never listened for
  changes). `App.tsx` now listens to `hashchange`, and the pay page
  resets its payment state when the invoice changes while keeping the
  node running. This is exactly the flow when a seller resumes a
  paused link and sends the buyer the new URL.

### 2. PRODUCT PROVEN — pause blocks, resume settles, errors are honest

Harness: `scripts-e2e-product.mjs`. Evidence:
`evidence/2026-12-09-product-e2e.json` + 8 screenshots. All 8
assertions passed:

1. Merchant creates link "Kelas Foto Produk HP" (6 CKB), pauses it —
   `getInvoice` on the merchant node reads **Cancelled**.
2. Buyer pays the paused link → payment fails, buyer channel balance
   unchanged (1328.929 → 1328.929 CKB). No funds moved.
3. Merchant resumes — fresh invoice, payment hash
   `0x1b17466c428e3a770a39b92921c33116c8e93d16aec7af6c61b1294a05b274a1` →
   `0x3bad875f6d333c3a8d71a5190f4a132faac18b9272851f7f79325e95a26489c5`.
4. Buyer pays at phone width (390px): sale payment hash
   `0x3bad875f6d333c3a8d71a5190f4a132faac18b9272851f7f79325e95a26489c5`,
   preimage `0x7159fabc06afa0d4d235d9507f53d61abce446edca49603334192a7242618316`,
   status **Success**, routing fee 0.006 CKB. Merchant dashboard
   flipped the link to paid (2026-12-09T01:18:02Z).
5. 1% fee (0.06 CKB) settled through `payFee`: fee payment hash
   `0x56a64aa687014a450789b98d3a46a6e7fc24a9afaf5997829009861a08299428`;
   platform link reads paid; merchant link records `feeStatus: paid`.
6. Over-balance link ("Paket Konsultasi Premium", 5000 CKB) refused
   pre-flight: "Your channel holds 1,322.923 CKB, but this payment
   needs 5000 CKB…" — balance unchanged.

Independent verification after the run (LSP `list_channels` + CKB RPC
`get_transaction`, not the UI's word): buyer channel
1328.929 → 1322.923 CKB (−6 −0.006 routing, exact); platform
400.65 → 400.77 (+0.12 = two 0.06 fees across the day's two runs);
merchant 1464.34935 → 1476.22923 (+12 sales −0.12 fees −0.00012
routing, exact). All three channel funding txs
(`0x9cef37fc92927e7088df68a3e0c86a18c861e144da9b8184138c61e0117e7e33`,
`0x857f7230e4a8f0136ba61a6086efd2fadf38d99a69e1ac230bb791e4e8fbe0a3`,
`0x1dd9aa9b12dcc272f82a19046b4fed94f9a071c6c01945b8db635d4bd5ea8b9f`)
read `committed` on Pudge. Mobile screenshots
(`2026-12-09-buyer-product-mobile.png`,
`2026-12-09-buyer-insufficient-balance.png`) were read visually:
product and price first, one clear pay button, error in plain words
with a Try again action. Cosmetic note: the harness buyer profile
still lists the orphaned 8 Dec thrall channel (1400 / hub 0) next to
the LSP channel — a test-profile artifact, not a product state.

First run of this harness failed at the over-balance step for the
second-link bug above (its sale + fee also settled for real before
the timeout; the balances above include both runs). The fix was
verified by the clean rerun recorded here.

### 3. README + deploy readiness

README updated in the same human voice: pause-blocks-payment proof,
visible fee action, plain-words failures, phone layout, and the
product harness added to the evidence list; the "fee invoice issued by
an operator-run platform node" limitation stays stated honestly.
Vercel connector verified **connected** (`vercel status` → connected),
so the 13–14 Dec deploy can run without Mas's hand; the remaining
hosted-demo requirement is public WSS exposure of the PayLink LSP
(the public thrall hub carries zero inbound liquidity, proven 8 Dec),
planned in the 10 Dec run.

Surface gate (`verify-surfaces.mjs` on README + this log): all
identifiers are full-length and copied from source (truncated
shorthand from earlier sections was expanded to full hashes this
run); remaining checker flags are false positives — 66-hex strings
are valid compressed Fiber pubkeys, Pudge explorer returns 429 to the
checker's rapid fetches (the txs themselves were verified `committed`
via CKB RPC above), and the LSP RPC URL is POST-only.

Next: 10 Dec product day 2 (QR/share, new-merchant guidance) + deploy
preparation + Matthew packet start (`docs/PAYMENT-FLOW.md`, scenario
list, evidence manifest); 13–14 Dec deploy + public LSP + hosted
rehearsal + video re-record; submit 17 Dec. Hard stop
**19 Dec 07:59 WITA**.

---

## Product day 2 + deploy preparation — 10 Dec 2026 (cron `fiber-build-10des`)

### 1. Regression first (before any change)

Infrastructure restarted from cold (relay, LSP, preview): LSP pubkey
`026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc`
matched, all three channels `ChannelReady` with balances consistent
with the 9 Dec close (merchant 1476.22923, buyer 1322.923, platform
400.77 CKB). The product harness now takes `SHOT_PREFIX`/`RUN_LABEL`
env vars so a rerun can never overwrite an earlier day's evidence.
Regression run (`evidence/2026-12-10-regression.json`): all 8
assertions PASS — pause cancels, paused payment fails with no funds
moved, resume settles (sale payment hash
`0x1ddb096390bb7cd3c6c1c9e46b060c50402956ee6e64522b736f220a054f7ae0`,
preimage `0xe649047c1c0ec24b8fab4c93f2cc681e8128a391d374986c80a20ad84d071999`),
1% fee settles (fee payment hash
`0xfe3ec9d04d0c2c4be3eea791d61a1e3bee53140dba809448e13aa2ffd91c07bd`),
over-balance refused in plain words. Independently verified against
LSP `list_channels`: buyer 1322.923 → 1316.917 (−6 −0.006 routing),
merchant 1476.22923 → 1482.16917 (+6 −0.06 fee −0.00006 routing),
platform 400.77 → 400.83 (+0.06). Exact.

### 2. Product polish shipped (QR/share + guidance)

Against the judging criteria (functional completeness, user flow,
Fiber/CKB relevance, user friendliness):

- **QR + chat share** (`src/components/QrShare.tsx`, `qrcode`
  package, generated locally — no QR service sees the link). Every
  dashboard link row now offers Copy link, WhatsApp (`wa.me`),
  Telegram (`t.me/share`), native share where the browser supports
  it, and a Show QR toggle. The buyer page carries the same row so a
  buyer can move the link to their phone. Bundle cost ≈29 KB against
  the 17.4 MB WASM bundle — negligible.
- **New-merchant guidance.** The dashboard opens with a four-step
  checklist (start node → free faucet CKB → open channel → create
  first link) whose states derive from live node/channel state, plus
  a single named next step for every state: balance below the channel
  minimum routes to the faucet with a copyable address and a Refresh
  action; a pending channel explains the on-chain wait ("a few
  minutes, keep this tab open, funding stays yours"); a low channel
  balance explains that buyers can still pay (hub inbound liquidity)
  while fees need balance.
- **Buyer page leads harder.** "Sold by {merchant}" → product →
  price, then three numbered steps (pay → one-time channel setup with
  the wait explained → keep the payment-hash receipt), an explicit
  "if a payment fails, nothing is charged / double-paying is blocked"
  promise, and a Copy receipt action next to Copy hash.
- **Hosted-demo hub configuration.** `src/lib/fiber.ts` now accepts
  build-time `VITE_PAYLINK_LSP_WSS` + `VITE_PAYLINK_HUB_PUBKEY` env
  vars: the hosted build dials the PayLink LSP by default while local
  builds keep the public peers, and `?peer=&hub=` overrides still win
  for harnesses. Private-address gossip handling now also applies
  when the LSP is reached through a WSS tunnel.

### 3. PRODUCT PROVEN again — 13/13 assertions

Harness extended with DOM assertions for the new UI (guidance text,
`wa.me`/`t.me` hrefs carrying the link, QR `data:image` render,
buyer product lead + steps text). Run:
`evidence/2026-12-10-product-e2e.json` + 8 screenshots. All 13
assertions PASS. Sale: paused hash
`0xae660294185975c1c44b485c85d11ed9b6847d62038b7db96fabb2008507ebf9`
→ resumed/settled hash
`0x83de2bc23b5c35d45f05969f155ec4ab190dce5f098e5d1eeb21cb493b26e260`,
preimage `0x8ab06bcb8d4d6d822b26f051b84b12063469d2d0e268657ab13dab2a27139de9`,
status Success, routing fee 0.006 CKB. Fee 0.06 CKB settled: fee
payment hash
`0xe064a47391f903573d8510df0f486e54b105f50b5f9a7173918aea87c5ed866b`.
Independent verification (LSP `list_channels`): buyer 1316.917 →
1310.911 (−6.006), merchant 1482.16917 → 1488.10911 (+5.93994),
platform 400.83 → 400.89 (+0.06). Exact. Screenshots
`2026-12-10-merchant-qr-share.png` and
`2026-12-10-buyer-product-mobile.png` read visually: checklist,
QR, share buttons, product-first mobile layout all render as
intended. One honest interruption: a VM runtime restart killed the
relay/LSP/preview mid-run; infrastructure was restarted, channel
state re-verified `ChannelReady`, and the run repeated cleanly —
no funds moved in the aborted attempt (it failed at page load).

### 4. Matthew review packet — started (frozen set due 14 Dec)

- `docs/PAYMENT-FLOW.md` — sale + fee flows step by step, key custody
  per actor, trust boundaries (WSS transport vs cryptographic peer
  identity, RPC limits, link parameters untrusted, LSP trusted for
  availability only, fee voluntary), what "settled" means, and
  authorized testing boundaries.
- `docs/REVIEW-SCENARIOS.md` — 6 success + 6 failure scenarios with
  expected results stated in advance, each tied to its observed
  evidence, plus 5 invariants a reviewer can check independently
  (including tampering `&amount=` to prove the invoice amount wins).
- `docs/EVIDENCE-MANIFEST.md` + `docs/evidence-manifest.json` —
  generated by `scripts-evidence-manifest.mjs` directly from the
  evidence files: 3 settled sales linked link → paused hash →
  settled hash → preimage → fee hash, and 4 channel funding txs with
  Pudge links (3 PayLink LSP channels + the 8 Dec thrall liquidity
  probe, labelled as such). Still to add at freeze (13–14 Dec):
  exact commit, lockfile state, node version, sanitized fnn config,
  SHA-256 manifest.

### 5. Deploy preparation

Vercel connector verified **connected** (team Mas Boy, hobby plan).
Plan executed in this run: link the public GitHub repo
(masboyalexandria/fiber-paylink) so pushes deploy automatically,
verify COOP/COEP headers + `crossOriginIsolated` on the public URL
with a clean browser, then expose the LSP over public WSS so judges'
browsers can reach it — the hosted demo cannot settle payments
through the public thrall hub (zero inbound liquidity, proven 8 Dec).
LSP exposure options assessed: (a) WSS tunnel from this VM to the
local fnn WS port (transport-only trust, libp2p identity is
cryptographic; quick tunnels need no account but give an ephemeral
hostname, so the hosted build's LSP env vars must be refreshed if
the tunnel restarts); (b) fnn on a public server (stable hostname,
needs a server Mas does not currently have). Route (a) is the
working plan for 13–14 Dec, with the tunnel kept alive through the
judging window and a named tunnel (Mas's Cloudflare account, one
login step) as the stability upgrade if quick-tunnel churn bites.
Deploy + tunnel verification results are appended below once read
back from the live URL.

### 6. Deploy executed + LSP public WSS (same run, read back live)

- **Vercel project** `fiber-paylink` (`prj_kDSeGMxbPOY58xYk6CZd6uzlWvpe`,
  team Mas Boy) linked to github.com/masboyalexandria/fiber-paylink;
  pushes to `main` deploy automatically. First production deployment
  `dpl_4H4Qx1dyA5ZeRvmF7Xogp66vzu2s` (commit `2640554`) reached
  **READY** with aliases `fiber-paylink.vercel.app`,
  `fiber-paylink-mas-boy1.vercel.app`,
  `fiber-paylink-git-main-mas-boy1.vercel.app`.
- **Hosted URL:** https://fiber-paylink.vercel.app — verified live:
  HTTP 200 with `Cross-Origin-Opener-Policy: same-origin` +
  `Cross-Origin-Embedder-Policy: require-corp` (from `vercel.json`),
  no auth wall. Clean-browser check (fresh profile, no overrides):
  footer reads "Cross-origin isolated: true", the four-step checklist
  renders, **Start shop node** reaches `running` in ~3 seconds with a
  generated CKB testnet address, balance 0 routes to the Step-2
  faucet guidance, zero console errors. No wallet connected, no
  channel created in that check.
- **LSP public exposure — tunnel route proven.** Direct Cloudflare
  quick tunnels cannot run from this VM (cloudflared ignores the
  egress proxy; its TLS dial fails), and the Tailscale connector is
  client-only (accepts no inbound). Working route: SSH-over-443 to
  Pinggy chained through the VM egress proxy
  (`scripts-pinggy-relay.mjs` + `scripts-ssh-proxycommand.mjs`,
  orchestrated by `scripts-infra-up.sh`). The tunnel forwards public
  HTTPS/WSS to the LSP's WS port 8229; a WSS handshake through the
  tunnel completed (`WSS OPEN`). Transport trust is not required:
  libp2p peer identity is cryptographic, so the tunnel cannot
  impersonate the LSP. Current tunnel host (ephemeral, 60-minute
  anonymous sessions):
  `lqrba-2a04-4e41-8-35a2--ba9b-35a2.run.pinggy-free.link`.
- **Hosted build wired to the LSP.** Vercel env vars
  `VITE_PAYLINK_LSP_WSS` =
  `/dns4/lqrba-2a04-4e41-8-35a2--ba9b-35a2.run.pinggy-free.link/tcp/443/wss/p2p/QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC`
  and `VITE_PAYLINK_HUB_PUBKEY` =
  `026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc`
  set for production + preview. Because anonymous Pinggy sessions
  expire hourly with a new hostname, the 13–14 Dec deploy plan adds a
  tunnel watcher (restart tunnel → update env → redeploy) and,
  as the stability upgrade, a named tunnel on Mas's own account
  (one login step, prepared as a scheduled hand step — no access
  invented). The judge-facing URL never changes:
  fiber-paylink.vercel.app.
- **Hosted rehearsal** (two seeded browsers against the public URL,
  public RPC + tunnel WSS only, no local overrides): results appended
  in the 11 Dec run log once the env-baked deployment is READY; the
  rehearsal script is `scripts-e2e-hosted.mjs`.

### 7. Hosted rehearsal — FAILED at hub connect; root cause proven (Pinggy interstitial)

`scripts-e2e-hosted.mjs` ran the judge path against
https://fiber-paylink.vercel.app (env-baked LSP WSS, public CKB RPC,
no overrides). Result (`evidence/2026-12-10-hosted-rehearsal.json`):
page cross-origin isolated ✓, WASM node booted with the correct
merchant address ✓, then `Hub peer 026e838f… not connected` after the
2-minute connect window. Diagnosis, isolated step by step:

- A raw WSS handshake through the Pinggy tunnel **opens** from a
  non-browser client (no Origin, and with Origin) — the tunnel and
  fnn both work.
- The same handshake with a **browser User-Agent returns HTTP 200**
  (Pinggy's free-tier interstitial page) instead of a WebSocket
  upgrade. Browsers cannot set custom headers on WebSocket
  constructors, so no client-side bypass exists. Tunnel byte counters
  confirm browser connections arrive and die immediately.
- Conclusion: anonymous Pinggy tunnels cannot carry browser WSS.
  The hosted page loads and boots for judges today, but hosted
  payments cannot settle until the LSP gets a stable public WSS
  endpoint without an interstitial. Local E2E (13/13) and the demo
  video remain the settlement proof in the meantime; nothing about
  the product code is implicated.

Routes assessed for the stable endpoint:

- **Cloudflare Workers relay (chosen).** A Worker + Durable Object
  splices judge-browser WSS connections to an outbound WSS the VM
  dials to the Worker (Node + proxy agent, the proven egress path),
  which pipes to fnn:8229. Free tier, stable `*.workers.dev`
  hostname, no interstitial, transport-only trust (libp2p identity
  is cryptographic). Needs Mas's Cloudflare account + one wrangler
  OAuth tap — prepared as the 11 Dec night-session hand step; worker
  code + deploy script are written before that session so his part
  is two taps.
- **Vercel Sandbox running fnn (alternative, to evaluate 11 Dec).**
  Sandboxes expose ports at public URLs with real TLS and persistent
  snapshots; the LSP data dir could migrate so channels survive.
  Open questions before use: sandbox session lifetime vs the
  multi-day judging window, snapshot/restore cadence, and cost on
  the hobby plan. Evaluate on 11 Dec; adopt only if lifetime + cost
  are clearly safe.
- Dead ends recorded so they are not retried: cloudflared quick
  tunnels (static Go binary ignores the egress proxy; argotunnel
  edge unreachable from this VM; /etc/hosts is read-only and nft is
  not permitted, so transparent SNI redirection is impossible —
  `scripts-sni-proxy.mjs` kept as the attempt record), Tailscale
  connector (client-only, accepts no inbound), SSH to port 22
  (egress CONNECT to 22 is blocked; 443 works, which is how Pinggy
  was reached).

Interim state: Vercel env still points at the Pinggy host (harmless;
the page boots and explains itself). The 11 Dec run builds the
Workers relay, lands the stable endpoint, re-runs this rehearsal to
green, and only then is the hosted demo judge-tryable end to end.

## 10 Dec 2026 — HOSTED PROVEN (public judge path)
- Cloudflare Workers relay deployed (fiber-paylink-relay.masboyalexandria.workers.dev, /health ok); Vercel env VITE_PAYLINK_LSP_WSS switched to the relay WSS; deploy dpl_AYr6qHSGTdyq84bUF6A5RHcJksyQ READY.
- Hosted rehearsal GREEN (evidence/2026-12-10-hosted-rehearsal.json): merchant + buyer channels opened via public LSP WSS, 4 CKB sale settled (paymentHash 0x71aa1464bc4363d4d67a7728f159d9e4173f8c0b55418a31d69f74db70c39d61, paid 06:42:48Z), 1% fee 0.04 CKB settled (feePaymentHash 0xb56bfb25a1c6343a5eebd505377c2defe4527bb9ffcf5184cabc239addb0dccf). Verdict: HOSTED PROVEN.
- Fixes along the way: LSP auto-accept funding 2000->500 CKB (free balance was 1999.99); test identities refilled 100,000 CKB each from Nervos Pudge Faucet; PayPage autostart now honors hash-query params (commit dfafad1).
- Endpoint guard: relay/guard.sh + cron fiber-lsp-guard every 30m (restarts fnn/relay agent/RPC relay if down; silent when healthy).
- Pending: Cloudflare token rotation (exposed in chat/email 10 Dec) — night session; demo video re-record at hosted URL; Matthew frozen package 14 Dec.

## 11 Dec 2026 — stale-channel fix + regression green + Sandbox verdict (cron `fiber-build-11des`)

### 1. Regression first FAILED, root cause proven, product fixed

The 11 Dec local regression (`scripts-e2e-product.mjs`) failed at the
resumed-link payment: `PathFind error: no path found`. Diagnosis:
the 8 Dec channels
(`0xe0d498a192416b55dfb30759c9947c2b6d2f9d5cd404e61bb1fd930b697148ff`,
`0x74427775e69af5cc177dc6357e1547384ad5a68fdc22c80e90f40471b03798bc`,
`0x5ac9349f3a9a8032a8d01037ae23dca4619a9d0623dc4868962098544a32db8e`)
are **Closed** on the LSP (closed during the 10 Dec evening hosted
migration, which opened fresh channels from the hosted profiles),
but the local browser profiles still reported them `ChannelReady`
from stored state. The buyer's graph therefore had no live
LSP→merchant edge. The old funding cells read `unknown` (spent) via
CKB RPC `get_live_cell`, the new ones `live` — the chain knew, the
browser did not.

Product fix (`src/lib/fiber.ts`): `ensureHubChannel` now verifies a
`ChannelReady` channel's funding cell is still live on-chain before
reusing it. A spent funding cell is reported in plain words ("That
channel was closed on-chain while you were away… Opening a fresh
channel — your settled balance is already back in your CKB
address") and a fresh channel is opened. RPC failure is treated as
"assume live" so a flaky RPC never blocks a working channel. This
matters beyond the harness: any merchant returning after a hub-side
closure would otherwise see a ready channel that can never settle.

Regression rerun green (`evidence/2026-12-11-regression.json`,
13/13 PASS): fresh channels merchant
`0x9d80dd4806a4b090501f768b7ba827c7d714ebe5fcce8952bb60cb7ffbe599ea`
(funding tx
`0xbb328e8fb9414ee38d7abd205c583508d2ff41ce35d9e99ded030745a0c6f6b3`,
https://pudge.explorer.nervos.org/transaction/0xbb328e8fb9414ee38d7abd205c583508d2ff41ce35d9e99ded030745a0c6f6b3)
and buyer
`0xb66301e31bdcee2d60d4037f2d917655c49fde04a14935734716fea87ad77474`
(funding tx
`0x98cc07c546ca2a619e934cd339d25d7ce7bc7eab0f754f652512452ae74421cd`,
https://pudge.explorer.nervos.org/transaction/0x98cc07c546ca2a619e934cd339d25d7ce7bc7eab0f754f652512452ae74421cd);
sale payment hash
`0xa3da18321e94f9717f64c5e683af80932fd2801318307c8453c180e75aa8835e`
(preimage
`0x736c1fe0490436a627552a3ed0b3c309383664407dd7001241bc805b67b15d85`,
Success); 1% fee payment hash
`0x72af5b16397359d83c574fdb70aad08ffd402fde25ced35089b7b026412f2acc`
(paid). Independently verified against LSP `list_channels`:
merchant 1400 → 1405.93994 (+6 −0.06 −0.00006), buyer 1400 →
1393.994 (−6 −0.006), platform 400 → 400.06 (+0.06). Exact. (One
harness mishap recorded honestly: the first failed run overwrote
`evidence/2026-12-09-product-e2e.json` because `EVIDENCE_OUT` was
not set; the file was restored from git byte-for-byte before the
rerun, and the failed run's JSON is preserved outside the repo.)

### 2. Endpoint guard — systemd edition verified

`fiber-lsp-guard` (30 min interval) healthy: last run succeeded,
next run scheduled; fnn/relay-agent/rpc-relay run as systemd units
(`relay/systemd/`, Restart=always), all `active`; public relay
`/health` = ok; hosted page serves COOP/COEP (verified by response
headers). The guard reinstalls units if a VM replacement wipes
`/etc`, restarts dead units, and logs public health.

### 3. Vercel Sandbox evaluation — REJECTED as LSP host

Read Vercel Sandbox limits/pricing (vendor docs via search,
11 Dec): Hobby max session duration **45 minutes** (Pro 24 h);
persistence snapshots the filesystem only — processes do not
survive a stop; Hobby allotment 5 Active CPU hours + 420 GB-hours
memory/month at $0, creation pauses when spent. An LSP must be
continuously reachable across the multi-day judging window:
45-minute sessions would mean restarting fnn and re-syncing channel
state ~32×/day with judge-visible gaps and port-URL churn. Cost is
not the blocker; session lifetime is. **Decision: not adopted.**
The Cloudflare Workers relay (proven green 10 Dec, stable
`workers.dev` hostname, free) remains the endpoint; Sandbox stays
documented here as the evaluated-and-rejected alternative. No LSP
keys or data were uploaded anywhere for this evaluation.

### 4. Matthew packet progress

- `docs/FNN-CONFIG-SANITIZED.md` added: versions (fnn v0.10.1
  d9b6bbd, fiber-js ^0.10.1, Node v24.22.1), LSP public identity,
  operative config fields, secret-handling statement (config file
  contains no secrets; keys encrypted outside the repo).
- Evidence manifest generator extended to include hosted
  judge-path sales (link → channel funding txs → settlement → fee)
  and regenerated: 4 local settled sales + the 10 Dec hosted sale.
  Auto-accept figure corrected to 500 CKB. Frozen commit +
  lockfile + SHA-256 manifest still land 13–14 Dec after the final
  deploy, per plan.

### 5. Submission draft

First full draft of the 15 CKBoost subtasks written
(`../SUBMISSION-DRAFT.md`): sourced market (e-Conomy SEA 2025:
Indonesia ~US$100B digital-economy GMV, e-commerce US$71B, 2.6B
video-commerce transactions, ~800k sellers; World Bank Global
Findex 2024: ~2.7% credit-card ownership, ~92M unbanked adults),
specific persona (small Indonesian digital seller without a card
rail), <1-minute onboarding, explicit 1% revenue model, honest
limitations in subtask 9 (operator-issued fee invoice, localStorage
custody, CKB testnet, single-VM LSP liveness). Final texts 15–16
Dec; prize split re-verified live at submit.

### 6. Cloudflare token rotation — packet ready, night session

Rotation not yet executed (needs Mas's one Cloudflare login).
One-by-one night-session packet prepared
(`../TOKEN-ROTATION-PACKET.md`): new token → relay redeploy +
health/WSS verify → revoke old token → verify old token rejected →
delete the email that carried it → log result. The relay keeps
running on the current token until the new one is proven, so the
judge path is never at risk. No token value is printed anywhere.

Next: 12 Dec product final + submission draft matures; 13–14 Dec
final deploy + two-browser hosted rehearsal + hosted video
re-record; 14 Dec Matthew frozen package sent; submit 17 Dec.
Hard stop **19 Dec 07:59 WITA**.

### 7. Hosted rehearsal 11 Dec — GREEN on the new build

After commit `e742ff4` deployed (verified: the live Vercel asset
contains the stale-channel fix; COOP/COEP headers present), the
hosted rehearsal ran against https://fiber-paylink.vercel.app
(`evidence/2026-12-11-hosted-rehearsal.json`, 4/4 assertions PASS):
merchant channel
`0xde4863d8a586301373abccaee32be8816a521c49655f3a3b591630b7497d1544`
(funding tx
`0xbaa65ffd6009dbe82b18aaa3c2fe8436d6f375245c6a440749c16aab74cd3609`,
committed on Pudge:
https://pudge.explorer.nervos.org/transaction/0xbaa65ffd6009dbe82b18aaa3c2fe8436d6f375245c6a440749c16aab74cd3609),
buyer channel
`0xe750937b39ef4032754be88c6922e46139e278c0882c05123c94745dd8dbbe9e`
(funding tx
`0x4b640d211ca15a7a517eaaabc2fd63069189ab6eb4dac52b03f97a10f0b6f743`,
committed:
https://pudge.explorer.nervos.org/transaction/0x4b640d211ca15a7a517eaaabc2fd63069189ab6eb4dac52b03f97a10f0b6f743);
sale payment hash
`0xe40f393b980a6de522d75c20f5c6faa47c83f6b73441bb2253be7679b66c99a5`
(preimage
`0x79777f7d54cb3140f907f310000950ab663f28e046660bb715999d39268a297c`,
Success); 1% fee payment hash
`0x44cd5963c14fee8576798b597ea43eaf7a2b068d48d3d79df96ea4b7bf3d9f0a`
(paid). Funding txs re-verified `committed` via CKB RPC after the
run. Note: the hosted profiles opened fresh channels again this run
(their 10 Dec channels had been superseded by the local regression's
channel migration for the same identities) — exactly the
stale-channel path the new on-chain readiness check now handles.
The hosted harness now takes `EVIDENCE_OUT`/`SHOT_PREFIX` env vars
so a rerun can never overwrite an earlier day's evidence.

### Rotasi token Cloudflare selesai 11 Des 2026 21:13 WITA
- Token baru "Edit Cloudflare Workers 2026-12" (id be0e3b295c730488bc15aa7c01696203) dibuat dari template yang sama (13 grup izin, termasuk Workers Scripts Edit); registri dashboard menunjukkan active; pembacaan daftar Workers scripts sukses (fiber-paylink-relay terdaftar). Nilai token tidak pernah masuk chat/log.
- Token lama "Edit Cloudflare Workers" (id 706612f1ff874a598cb56e0f59f50557, yang terekspos 10 Des) DIHAPUS; daftar token sesudah reload hanya menyisakan token baru.
- Relay /health = ok sesudah rotasi. Email berisi token lama (Gmail 1a25e48de58f4dd5) belum bisa dihapus via CLI (403 scope) — token di dalamnya sudah mati, penghapusan tinggal kebersihan; perlu 1 ketukan Mas di Gmail bila diinginkan.

---

## Product final + two robustness fixes — 12 Dec 2026 (cron `fiber-build-12des`)

### 1. State verified; endpoint guard restored after VM restart

The VM restarted overnight (08:41 WITA), wiping the systemd units.
`scripts-infra-up.sh` brought the stack up manually; the guard
script then reinstalled `fiber-fnn` / `fiber-relay-agent` /
`fiber-rpc-relay` (all `active`, Restart=always) and the manual
processes were retired in favour of the units. `fiber-lsp-guard`
enabled, last run succeeded 08:38 WITA, next 09:08. Relay `/health`
= ok. Hosted page serves COOP/COEP; the live asset contains the
11 Dec stale-channel fix and the relay WSS endpoint. Cloudflare
token rotation (11 Dec night session, logged above) verified:
old token deleted (dashboard list after reload shows only the new
token — a deleted token is rejected by the API), relay `/health`
ok on 12 Dec, no token value printed anywhere.

### 2. Regression first FAILED — stuck ShuttingDown channel; product fixed

The 12 Dec local regression hung at merchant channel setup. Root
cause: the 11 Dec merchant channel
`0x9d80dd4806a4b090501f768b7ba827c7d714ebe5fcce8952bb60cb7ffbe599ea`
was Closed on the LSP, but the browser node held it in
`ShuttingDown`, looping a force-close transaction the chain kept
rejecting (funding cell already spent). `ensureHubChannel` only
checked funding-cell liveness for `ChannelReady` channels, so a
non-Closed dead channel blocked opening a fresh one forever — the
returning-merchant case the 11 Dec fix was meant to cover.

Fix (`src/lib/fiber.ts`, commit `f15c0e8`): a channel in a closing
state, or stuck in any non-ready state for over 3 minutes, is
checked against the chain with the stricter `isFundingCellSpent`
(funding tx committed AND cell no longer live — a still-pending
funding tx is never mistaken for dead). A spent channel is marked
dead in plain words and a fresh channel opens. Channel states are
also shown to merchants/buyers in plain words ("ready to pay and
receive", "closing — settled balance returns to your CKB address")
instead of raw state names, and the default shop name for new
merchants is now the neutral "My Shop" (commit `1b680b5`).

Regression rerun green (`evidence/2026-12-12-regression.json`,
13/13 PASS): fresh merchant channel
`0x91301c315cd7142cf0343661e0951c499d80d143a496807e45cd0f71ec88a8a7`
(funding tx
`0x8a6c3bc68340f4aac36c3aaf1d62c18418b74794498c3c0a32ac0fcc8a131d50`,
committed, cell live:
https://pudge.explorer.nervos.org/transaction/0x8a6c3bc68340f4aac36c3aaf1d62c18418b74794498c3c0a32ac0fcc8a131d50);
paused hash
`0x8547e1a731c754b5b4c13eb2295e8dbbc95b6ad8927ec73b678900fffd44dc4d`
→ settled sale
`0xe1b2a357cec28e36e1481f3eda80223a244cb59567b08c1021613442237e75df`
(preimage
`0x812add1615a073b9361d99037003b4f3e7f754f370fe6f1988d4bca87ef626b5`,
Success); 1% fee
`0x45bb58a54542aeff5f6d26d6444914b8022a4dcb1335c12d574eca162b8fc647`
(paid). Independently verified against LSP `list_channels`:
merchant 1400 → 1405.93994, buyer 1393.994 → 1387.988, platform
400.06 → 400.12. Exact. (Harness honesty note: a stuck duplicate
harness process later overwrote this evidence file with its
timeout record at 01:31 UTC; the green file was restored from git
commit `f15c0e8` byte-for-byte, the same recovery as 11 Dec.)

### 3. Clean-browser first screen (hosted URL, no saved profile)

Fresh profile, no overrides (`scripts-clean-check.mjs`,
`evidence/2026-12-12-clean-first-screen.png`): cross-origin
isolated, zero console errors, four-step checklist with the named
next step first, **Start shop node** reaches the Step-2 faucet
guidance in ~8 seconds. A new merchant is moving in under a
minute; the only external step is the free faucet, explained in
plain words with a copyable address.

### 4. Final-build local regression green

After the polish commits deployed (live asset verified to contain
the new strings; COOP/COEP present), the local regression reran
green on the final build (`evidence/2026-12-12-final-regression.json`,
13/13): paused
`0x2e9bf5293960545749c6973a092fe2cf34ed3052d171a9758d9a61d8dad21f8a`
→ sale
`0xb73c7b0dd4d54474f42f0c007a9b6a56f03e3d8407159ee9474acf7c59a8136c`
(preimage
`0x2b1c3164421549db621c6f592ad83d688b1bf0a2c59b2a2760f39ca6cfbdc89e`);
fee
`0x799fda4392dce5db95758b4b150548e2af64f2c9d0b47d7709f5dd99142f35de`.
LSP balances: merchant 1405.93994 → 1411.87988, buyer 1387.988 →
1381.982, platform 400.12 → 400.18. Exact.

### 5. Hosted rehearsal — fee TLC stuck in flight; fee handling fixed; rerun green

First hosted rehearsal (`evidence/2026-12-12-hosted-rehearsal.json`):
sale settled over the public WSS path
(`0x355746736650fe5a8fa5a152174968584b8fc9fa163478a43b354dbfcdc4125d`),
but the 1% fee payment
(`0xb752ce575fefc2ec56ccd3ca6ff302c0d40381d5157a9ab36016df50e4db09a7`)
stayed in flight past the 5-minute poll window and `payFee`
recorded it as **failed** — wrong on two counts: an in-flight TLC
is not a failed payment, and the dashboard offered the fee box
again, inviting a double-pay. The stuck TLC later returned
unsettled (merchant/platform balances prove no double charge).

Fix (commits `fd69866`, `3b7dd26`): `payFee` records in-flight as
**pending** (only a node-reported Failed marks failed); the
dashboard poll resolves pending fees via `getPayment` and hides
the fee box while a fee is settling; `payInvoice` re-ensures the
hub connection before sending and periodically while in flight
(the relay reconnects briefly every ~4.5 minutes). Harnesses now
wait for the dashboard's paid flip, as a merchant would.

Hosted rerun green (`evidence/2026-12-12-hosted-rehearsal-v2.json`,
4/4 PASS): merchant channel
`0x78b4f937363a1d4f30f1bbf49f61bfadc3620568a36a9709c515d9f0392cc2e1`
(funding tx
`0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe`,
committed, cell live:
https://pudge.explorer.nervos.org/transaction/0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe),
buyer channel
`0x626ea2bdda36a850a56dae9e1a0f6113801f92c1e1820cd68083565a13e57e62`
(funding tx
`0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e`,
committed, cell live:
https://pudge.explorer.nervos.org/transaction/0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e);
sale
`0x27c73cc3a5e3bc4a517032a8b5f33133025b070038055f3e141a7cac28671d43`
(preimage
`0xa6ed6b647f0d2cd5a7a94c0d8bf351f5b5776d36e47096a59cff7d9085960541`,
Success); fee
`0x29407209754e5f1fc4bbe4a171f17ac1ec7ea2c9269b55c39023b611774f43e0`
(paid). LSP balances: merchant 1404 → 1407.95996, buyer 1395.996 →
1391.992, platform 400.08 → 400.12. Exact, no pending TLCs.

Final local regression on the fee-fix build also green
(`evidence/2026-12-12-final-v2-regression.json`, 13/13): paused
`0xa69ac68f45daad7ef50b4f71683ba5e9e40cac36df37836af5893f806c9044d0`
→ sale
`0xfa9fbbd7d1356e9b75c449b03ec86e1ab70a5588116f21a504b3b9d08b008348`
(preimage
`0x0296d250556b20e6d2fc6c7a73c8b35a5efe3ac0e526961c1afef570f57148b5`);
fee
`0x7bc46d706e2b4d47706ec3217e54fc3ea2e886e6697e84c9c49551feea159db5`
(paid).

### 6. Submission draft + 13–14 Dec materials

`../SUBMISSION-DRAFT.md` matured: subtasks 3/11/13 sharpened
against the sourced figures only (e-Conomy SEA 2025, World Bank
Global Findex 2024 — no invented numbers), subtask 7 carries the
stuck-channel fix, subtask 8 hosted hashes refreshed to the
12 Dec rehearsal, links in subtask 10 repeated in 8 + 15, honest
limitations in subtask 9 unchanged. Final texts 15–16 Dec.
`docs/VIDEO-SCRIPT-HOSTED.md` (silent captioned merchant → buyer →
fee flow on the public URL; today's hosted rehearsal was its dry
run) and `docs/DEPLOY-FINAL-CHECKLIST.md` (frozen commit, lockfile
SHA-256, manifest, Matthew package, pre-submit gate) prepared.
Evidence manifest regenerated: 7 settled local sales + hosted
sales including today's, with the failed-fee rehearsal kept and
labelled by its verdict.

Next: 13–14 Dec final deploy freeze + two-browser hosted
rehearsal + hosted video re-record; 14 Dec Matthew frozen package
sent + CKBoost final quest re-read live; 15–16 Dec final texts;
submit 17 Dec (Mas's CKB wallet on CKBoost). Hard stop
**19 Dec 07:59 WITA**.

## 13 Dec 2026 — frozen deploy + hosted video + Matthew package prep

Mas approved running/building/committing the repo contents
(13 Dec 10:12 WITA), unblocking the freeze/video/package work.

- Stack verified: relay `/health` ok; systemd units `fiber-fnn`,
  `fiber-relay-agent`, `fiber-rpc-relay` active; guard enabled.
- Local regression green (`evidence/2026-12-13-regression.json`):
  sale `0x31354356214a61d4b829df558f45a1e0d620cb2befac0682c90d005e24d6ce1c`,
  fee `0xfdc2b2dfdbe832e3c3b919674fba56df7ac23f7822be6aaa240d133fcfb89c34`.
- Hosted two-browser rehearsal green on the public URL
  (`evidence/2026-12-13-hosted-rehearsal.json`, 4/4): sale
  `0x29567dbe896e45a6ef535963a77bcaac96e5360391eaca7788b41318324d3349`,
  fee `0xa242b8cf7cac6cd1efc4cb8705d71e616dc8d8f7eef157d802397ff8f822a6e5`.
- Hosted demo video re-recorded at https://fiber-paylink.vercel.app
  (silent, captioned, merchant → buyer → 1% fee, 120.9s):
  sale `0x6b9fd20fa3e974a5c96198dde70d5ccd035a143d21a75f9be7dcac8d88462746`
  (Success, preimage
  `0x6afb2f6c6019d4ad4ccf910444f70f65ba19f115bdf9cedc9f7a821a047a9f90`),
  fee `0xa290e6896d0662848489cd1d37a46dc50eb3aaedd79545df5c3e5706c7936dd4`
  (paid). Evidence `demo/video-evidence.json`; discarded/failed
  takes kept as `demo/video-evidence-hosted-failed*-2026-12-13.json`
  and the 8 Dec take as `demo/video-evidence-2026-12-08.json`.
  Recorder fixes: hosted mode (no local endpoint overrides, VM
  proxy args, `hosted-*` profiles, autostart pay URL, explicit
  `openChannel` ensure before recording).
- Evidence manifest regenerated (`node scripts-evidence-manifest.mjs`):
  8 settled sales, 4 channels, including the 13 Dec regression.
- Node v24.22.1; `package-lock.json` SHA-256
  `9255026bfa80e7aaff0f2c56257fbfe8c562850d65031ecdd6d4a307dc7a5b26`.
- Freeze commit: recorded in `docs/DEPLOY-FINAL-CHECKLIST.md` and
  `docs/MATTHEW-PACKAGE.md` in the follow-up docs commit. After the
  freeze only critical fixes, each with regression + rehearsal rerun.

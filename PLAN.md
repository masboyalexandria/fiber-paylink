# Fiber PayLink — Build plan (4–18 Dec 2026)

Deadline: **Fri 18 Dec 2026 23:59 UTC = Sat 19 Dec 2026 07:59 WITA (re-verified on the live CKBoost page 4 Dec 2026; supersedes the 2 Dec 20 Dec note).**
Submit via CKBoost. Solo entry (team name: solo — Best Team prize needs a
team, so it is out of reach; target 1st–5th or commendation).

## Architecture

```
Buyer browser ──► Fiber WASM node (fiber-js) ──WSS──► public testnet node
Seller browser ─► Fiber WASM node (fiber-js) ──WSS──► public testnet node
        ▲                                                        │
        │  payment link (URL carries invoice + seller pubkey)    │
        └────────────── invoice paid via channel ────────────────┘
No backend. Static hosting only (needs COOP/COEP headers).
```

Key files to build (all under `src/`):

| File | Purpose |
|---|---|
| `lib/fiber.ts` | Fiber node lifecycle: `start`, `nodeInfo`, `listPeers`, `connectPeer`, `openChannel`, `newInvoice`, `sendPayment`, `getPayment`, `getInvoice`. Wraps `@nervosnetwork/fiber-js`. Persists node keys in IndexedDB/localStorage so the seller identity survives refresh. |
| `lib/links.ts` | Encode/decode payment links: `?pay=<invoice>&seller=<pubkey>&item=...&amount=...`. |
| `components/SellerDashboard.tsx` | Start node → show CKB address + faucet hint → create payment link (item, price in CKB) → list invoices with live PAID status polling. |
| `components/PayPage.tsx` | Buyer view: shows item + amount → start node → fund hint → open channel if none → pay invoice → success screen with payment hash. |
| `components/NodeStatus.tsx` | Shared: node state, peer count, channel list, balance. |
| `App.tsx` | Router (no lib needed): `#/` seller view, `#/pay?...` buyer view. |

## Day-by-day plan (WITA)

- **4 Dec (Fri) — Day 1: Node boots.** `lib/fiber.ts`: start WASM node in
  browser, `nodeInfo` + `listPeers` against the public WSS peer. Verify
  `crossOriginIsolated === true` locally and on the deployed host.
  Claim testnet CKB from the Pudge faucet for two test identities.
- **5–6 Dec — Channel + payment core.** Open a channel (seller node ↔
  public node, buyer node ↔ public node), `newInvoice` on seller,
  `sendPayment` from buyer, confirm via `getPayment`/`getInvoice`.
  This is the riskiest step — prove it end-to-end first, before any UI polish.
- **7–9 Dec — Payment links + dashboard.** Link encode/decode, seller
  dashboard (create link, copy link, invoice list, PAID polling),
  buyer pay page (item summary, pay button, success state).
- **10–11 Dec — Polish + edge cases.** Channel-already-open handling,
  insufficient-balance messaging, faucet guidance, mobile layout,
  error states in plain Indonesian + English.
- **12–13 Dec — Deploy + rehearse.** Deploy static build (Firebase Hosting
  already used for HybridScribe, or Vercel) with COOP/COEP headers.
  Full two-browser rehearsal, record demo video (silent, per Mas's
  preference — no voiceover), write submission texts (PMF, market,
  go-to-market, roadmap).
- **14–16 Dec — Buffer + docs.** Technical breakdown, README final,
  submission draft on CKBoost (needs Mas's hand for account/registration
  if not done — flag early).
- **17–18 Dec — Submit.** Final video + hosted link + docs submitted on
  CKBoost well before 18 Dec 23:59 UTC. Keep 20 Dec 07:59 WITA as hard stop (koreksi 2 Des).

## Risks & mitigations

1. **WASM node won't start on the host** (missing COOP/COEP headers) →
   test headers on day 1; Firebase Hosting supports custom headers.
2. **Public testnet node unreachable / channel threshold** → fall back to
   running a native `fnn` node on this VM as the counterparty peer
   (docs: Basic Transfer; binary v0.10.1) and point both browser nodes at it.
3. **Channel funding needs testnet CKB + on-chain confirmation time** →
   fund early, open channels once, reuse them across the demo.
4. **CKBoost registration/submission needs Mas's hand** (account, wallet
   connect) → ask Mas during prep week (30 Nov–4 Dec), not at the deadline.
5. **Payout method/currency unverified** → confirm via CKBoost/Telegram
   during prep week; do not assume.

## Submission checklist (from the announcement)

- [ ] Project summary
- [ ] Target audience, market research, product-market fit, user acquisition
- [ ] Team name and members
- [ ] Hosted product interface
- [ ] Video demonstration (shows Fiber-connected functionality)
- [ ] Technical breakdown incl. how the project uses Fiber
- [ ] Future roadmap and go-to-market strategy
- [ ] AI allowance claim ($20, if applicable)
- [ ] State clearly what is fully working vs mocked/simulated

---

## Jadwal revisi 2 Des 2026 (menggantikan tabel hari di atas)

Alasan revisi: tabel lama menaruh build inti Fiber pada 5–9 Des, padahal
4–7 Des 01:00 WITA Maya mengerjakan ETHGlobal (stake 0,005 ETH Mas hanya
kembali bila submit sukses), 7 Des submit PredArena, dan 8 Des pagi submit
Reddit. Jadwal baru tetap memulai tepat di hari pertama hackathon (syarat
"proyek baru"), tetapi memindahkan build inti ke setelah ETHGlobal.

Fakta resmi terverifikasi 2 Des 2026 dari pengumuman Nervos
(https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371):
registrasi CKBoost sudah live; sesi persiapan 30 Nov–4 Des; hackathon
4–18 Des (UTC); submisi tutup **18 Des 23:59 UTC = 19 Des 07:59 WITA**,
tanpa perpanjangan; pool $20.000 (1st $6.500 / 2nd $4.000 / 3rd $3.000 /
4th $2.000 / 5th $1.000 / 5× commendation $500 / Best Team $1.000);
quest CKBoost butuh CKB testnet dari Pudge Faucet (faucet.nervos.org);
AI tooling allowance sampai $20 untuk submisi yang berhasil. Metode
pembayaran hadiah TIDAK dinyatakan di pengumuman — konfirmasi via halaman
kampanye CKBoost / grup Telegram Build on CKB saat registrasi.

| Tanggal (WITA) | Kerja | Penjadwalan |
|---|---|---|
| 2 Des | Registrasi CKBoost (langkah tangan Mas, item 3 urutan hari ini) + klaim quest awal | chat utama |
| 4 Des 09:00 | Hari 1: boot node WASM, nodeInfo/listPeers, cek COOP/COEP, klaim faucet dua identitas, BUILD-LOG | cron `fiber-day1-4des` |
| 8–9 Des | Inti: channel + invoice + pembayaran end-to-end; eskalasi bila belum terbukti 10 Des 12:00 | cron `fiber-build-8des` |
| 10–12 Des | Link pembayaran, halaman bayar, dashboard seller, poles UX, uji dua browser | lanjutan `fiber-build-8des` |
| 13–14 Des | Deploy final (COOP/COEP), rehearsal, video demo senyap | lanjutan |
| 15–16 Des | Teks submisi CKBoost + akses kode privat juri + draf submisi | lanjutan |
| 17 Des | Submit; verifikasi tercatat di CKBoost | lanjutan |
| 18 Des | Buffer perbaikan saja (tutup 19 Des 07:59 WITA) | — |

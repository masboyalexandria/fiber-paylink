# Fiber PayLink — hosted demo video script (record 13–14 Dec 2026)

Silent with short text captions, real CKB testnet flow on the public
URL, target 2–3 minutes (max 5). Recorded through the real UI in
three role windows (merchant / buyer / platform) against
https://fiber-paylink.vercel.app — the same path judges will try.
Nothing is mocked; node boot and channel setup happen before
recording (channels already ready), everything shown settling
settles live during the take. Dry-run this script once on the
hosted URL on 12 Dec; record the final take 13–14 Dec.

## Flow (merchant → buyer → fee)

1. **Card (3s):** "Fiber PayLink — sell anything with a payment
   link. Real Fiber payments on CKB testnet."
2. **Merchant dashboard (hosted URL):** shop node running, channel
   ready. Caption: "The merchant's shop node runs in her browser
   tab — nothing to install."
3. **Create link:** type product "Sesi Mentoring Bisnis Online",
   price 8 CKB, click **Create link**. Caption: "Name it, price
   it, share the link."
4. **Share:** show QR + WhatsApp/Telegram buttons. Caption: "Share
   it anywhere — chat, bio, or QR."
5. **Buyer opens the link** (second browser profile): merchant →
   product → price first. Caption: "The buyer sees the product and
   price first. No card, no account, no app."
6. **Buyer pays:** click **Pay 8 CKB now**. Receipt shows "Paid ✓"
   with payment hash. Caption: "Settles in seconds over Fiber
   channels. The payment hash is the receipt."
7. **Merchant dashboard flips to paid.** Caption: "The merchant
   sees the sale the moment it settles."
8. **Fee:** platform issues the 1% fee invoice; merchant clicks
   **Pay 1% fee**. Caption: "PayLink earns 1% per sale — settled as
   its own Fiber payment."
9. **Pause proof (10s):** pause a second link, buyer payment
   fails with plain words. Caption: "A paused link truly cannot be
   paid — the invoice is cancelled on the node."
10. **Closing card:** hosted URL + repo + "every hash in this
    video is in docs/EVIDENCE-MANIFEST.md".

## Recording checklist

- [ ] Hosted rehearsal green on the frozen build before recording.
- [ ] Merchant + buyer + platform channels ready (funding cells live).
- [ ] Dry run once end-to-end on the public URL; check captions do
      not overlap UI text (8 Dec take-2 lesson).
- [ ] After the take: re-verify sale + fee hashes against LSP
      `list_channels` and funding txs on Pudge; record them in
      `demo/video-evidence.json` and BUILD-LOG.
- [ ] Replace `demo/fiber-paylink-demo.mp4` only with a verified
      take; keep discarded takes' evidence files.

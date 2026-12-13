# Fiber PayLink — final deploy checklist (13–14 Dec 2026)

For the frozen review package sent to Matthew Brace / 0XCON on
14 Dec and the CKBoost submission on 17 Dec (hard stop
19 Dec 07:59 WITA).

## Freeze (13 Dec)

- [x] Final commit on `main`; record the exact SHA here and in
      BUILD-LOG: `64a4a070fc7ebf02ad4a5181afbbffca29c587ed`
- [ ] `npm run build` green from a clean checkout of that commit.
- [ ] `package-lock.json` committed and unchanged since the frozen
      commit; record its SHA-256: `9255026bfa80e7aaff0f2c56257fbfe8c562850d65031ecdd6d4a307dc7a5b26`
- [x] Node version recorded (build/harness): v24.22.1
      (`docs/FNN-CONFIG-SANITIZED.md`).
- [x] Vercel production deployment of the frozen commit READY;
      live asset verified to contain the frozen build's marker
      strings; COOP/COEP headers present; `crossOriginIsolated`
      true in a clean browser.
- [x] Relay `/health` = ok; `fiber-lsp-guard` enabled, last run
      succeeded; systemd units `fiber-fnn`, `fiber-relay-agent`,
      `fiber-rpc-relay` active.

## Proof on the frozen build (13–14 Dec)

- [x] Local regression green (dated EVIDENCE_OUT + SHOT_PREFIX).
- [x] Two-browser hosted rehearsal green on the public URL; sale +
      fee hashes recorded in BUILD-LOG and the evidence manifest.
- [ ] Funding txs re-verified `committed` + cells live via CKB RPC.
- [x] Hosted video recorded per `docs/VIDEO-SCRIPT-HOSTED.md`;
      take verified against LSP balances before it replaces the
      8 Dec video.
- [ ] `node scripts-evidence-manifest.mjs` regenerated; manifest
      includes the frozen-build sales.

## Matthew frozen package (14 Dec)

- [x] Exact commit SHA + lockfile SHA-256 (above).
- [ ] `docs/FNN-CONFIG-SANITIZED.md` pinned to the frozen commit.
- [ ] `docs/PAYMENT-FLOW.md` (flow + trust boundaries) current.
- [ ] `docs/REVIEW-SCENARIOS.md` success + failure scenarios with
      expected results, updated for the 12 Dec stuck-channel fix.
- [ ] `docs/EVIDENCE-MANIFEST.md` + `docs/evidence-manifest.json`
      regenerated from the frozen build's evidence.
- [x] SHA-256 manifest of the package files generated and included.
- [ ] Package sent; delivery read back (sent record verified).

## Submission (15–17 Dec)

- [ ] CKBoost final quest re-read live; prize split re-verified.
- [ ] Final texts for all 15 subtasks (links in 10, repeated in
      8 + 15); Quest 3's 4 prompts mapped from the same texts.
- [ ] Pre-submit gate: every identifier verified at its source,
      every judge-facing link fetched live, demo + proof links on
      the first screen.
- [ ] Submit 17 Dec with Mas's CKB wallet connected on CKBoost
      (scheduled hand step); saved record read back after reload.

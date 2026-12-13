# Fiber PayLink — frozen review package for Matthew Brace / 0XCON

Prepared 13 Dec 2026 for the 14–16 Dec review window. Send 14 Dec;
do not send early without re-verifying the live surfaces.

## Frozen build

- Repo: https://github.com/masboyalexandria/fiber-paylink
- Freeze commit: `64a4a070fc7ebf02ad4a5181afbbffca29c587ed`
  (docs-only commits after this do not change code)
- Live demo: https://fiber-paylink.vercel.app (COOP/COEP verified
  13 Dec, relay `/health` ok)
- Node v24.22.1; `package-lock.json` SHA-256
  `9255026bfa80e7aaff0f2c56257fbfe8c562850d65031ecdd6d4a307dc7a5b26`
- Clean-checkout `npm ci && npm run build` green at the freeze commit.

## Read in this order

1. `docs/PAYMENT-FLOW.md` — flow + trust boundaries.
2. `docs/REVIEW-SCENARIOS.md` — success + failure scenarios.
3. `docs/FNN-CONFIG-SANITIZED.md` — LSP versions + sanitized config.
4. `docs/EVIDENCE-MANIFEST.md` + `docs/evidence-manifest.json` —
   link ↔ invoice ↔ settlement ↔ tx evidence (8 settled sales).
5. `demo/fiber-paylink-demo.mp4` (120.9s, recorded live at the
   hosted URL 13 Dec) + `demo/video-evidence.json`:
   sale `0x6b9fd20fa3e974a5c96198dde70d5ccd035a143d21a75f9be7dcac8d88462746`,
   fee `0xa290e6896d0662848489cd1d37a46dc50eb3aaedd79545df5c3e5706c7936dd4`.
6. `BUILD-LOG.md` 13 Dec section — regression + hosted rehearsal
   hashes on the frozen build.

## Package file SHA-256 (at freeze commit)

```
5a3ed5d46bb3dcc50554fb4668455f9c785acea10128aa62d2910224db4068d0  docs/PAYMENT-FLOW.md
624a8fc389d34df9e11d64725da7f1d1d5e04a6dd716fd4b5b9fdc9a599af0aa  docs/REVIEW-SCENARIOS.md
c63b97e4337c3a28c4a5d07630029ddcb47424e256b46b12426dfc0290ac1dd7  docs/FNN-CONFIG-SANITIZED.md
d3b59b5d010f0a0011c300197bcc0e2b3c6a97a7640ec610edfe5ab186f346c5  docs/EVIDENCE-MANIFEST.md
e2d43424053f9378096bb3084796eec5c686e5979c2f231a9925c58b84d48235  docs/evidence-manifest.json
812ce8bb10d784bb03de692a6139f11bcae3c5a05a734e939a96ad71b68d10b8  demo/fiber-paylink-demo.mp4
8932b11addb0f9768e63829ee8b2d5d113b37f32c3f01912a092089709590969  demo/video-evidence.json
9255026bfa80e7aaff0f2c56257fbfe8c562850d65031ecdd6d4a307dc7a5b26  package-lock.json
84515aae8a67c74512e684a2022a9260d42017431a3a3314f9f13f83bc25a6c3  README.md
```

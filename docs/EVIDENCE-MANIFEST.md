# Fiber PayLink — evidence manifest

Generated 2026-12-10T01:07:06.397Z by `scripts-evidence-manifest.mjs` from the
machine-readable files in `evidence/`. Every identifier below is copied
programmatically from those files. Funding transactions are checkable on
the Pudge explorer; settlement is cross-checked against the LSP's
`list_channels` balance deltas after each run (BUILD-LOG.md records the
reconciliations).

## Channels (funding cells on CKB testnet)

| Channel | Hub | Funding tx |
|---|---|---|
| `0xe0d498a192416b55dfb30759c9947c2b6d2f9d5cd404e61bb1fd930b697148ff` | PayLink LSP | [0x9cef37fc92927e7088df68a3e0c86a18c861e144da9b8184138c61e0117e7e33](https://pudge.explorer.nervos.org/transaction/0x9cef37fc92927e7088df68a3e0c86a18c861e144da9b8184138c61e0117e7e33) |
| `0x74427775e69af5cc177dc6357e1547384ad5a68fdc22c80e90f40471b03798bc` | PayLink LSP | [0x857f7230e4a8f0136ba61a6086efd2fadf38d99a69e1ac230bb791e4e8fbe0a3](https://pudge.explorer.nervos.org/transaction/0x857f7230e4a8f0136ba61a6086efd2fadf38d99a69e1ac230bb791e4e8fbe0a3) |
| `0xd1c1abcb93cc38eb6a748b56a7b9bef6760fd87e6b7f3a0f37d060e2de46d37f` | public thrall hub (8 Dec liquidity probe, not the product path) | [0x78ae71bb76d231bad2ca56a423b7dcbf53ebbfcc23496190f2b332b6b95500b6](https://pudge.explorer.nervos.org/transaction/0x78ae71bb76d231bad2ca56a423b7dcbf53ebbfcc23496190f2b332b6b95500b6) |
| `0x5ac9349f3a9a8032a8d01037ae23dca4619a9d0623dc4868962098544a32db8e` | PayLink LSP | [0x1dd9aa9b12dcc272f82a19046b4fed94f9a071c6c01945b8db635d4bd5ea8b9f](https://pudge.explorer.nervos.org/transaction/0x1dd9aa9b12dcc272f82a19046b4fed94f9a071c6c01945b8db635d4bd5ea8b9f) |

## Settled sales (link → invoice → settlement → fee)

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-09-product-e2e.json)

- Run: product-e2e 9 Dec 2026 (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders
- Link id: `1b17466c`
- Paused invoice payment hash: `0x1b17466c428e3a770a39b92921c33116c8e93d16aec7af6c61b1294a05b274a1`
- Settled invoice payment hash: `0x3bad875f6d333c3a8d71a5190f4a132faac18b9272851f7f79325e95a26489c5`
- Sale payment hash: `0x3bad875f6d333c3a8d71a5190f4a132faac18b9272851f7f79325e95a26489c5`
- Sale preimage: `0x7159fabc06afa0d4d235d9507f53d61abce446edca49603334192a7242618316`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0x56a64aa687014a450789b98d3a46a6e7fc24a9afaf5997829009861a08299428` (status paid)
- Assertions: 8/8 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-10-product-e2e.json)

- Run: product-e2e 10 Dec 2026 after QR/share + guidance polish (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `ae660294`
- Paused invoice payment hash: `0xae660294185975c1c44b485c85d11ed9b6847d62038b7db96fabb2008507ebf9`
- Settled invoice payment hash: `0x83de2bc23b5c35d45f05969f155ec4ab190dce5f098e5d1eeb21cb493b26e260`
- Sale payment hash: `0x83de2bc23b5c35d45f05969f155ec4ab190dce5f098e5d1eeb21cb493b26e260`
- Sale preimage: `0x8ab06bcb8d4d6d822b26f051b84b12063469d2d0e268657ab13dab2a27139de9`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0xe064a47391f903573d8510df0f486e54b105f50b5f9a7173918aea87c5ed866b` (status paid)
- Assertions: 13/13 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-10-regression.json)

- Run: product-e2e 10 Dec 2026 regression before polish (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders
- Link id: `e5a96f30`
- Paused invoice payment hash: `0xe5a96f30c4fe71870de2679308529ab81e616470ff9115da8cb9fdc3fa735859`
- Settled invoice payment hash: `0x1ddb096390bb7cd3c6c1c9e46b060c50402956ee6e64522b736f220a054f7ae0`
- Sale payment hash: `0x1ddb096390bb7cd3c6c1c9e46b060c50402956ee6e64522b736f220a054f7ae0`
- Sale preimage: `0xe649047c1c0ec24b8fab4c93f2cc681e8128a391d374986c80a20ad84d071999`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0xfe3ec9d04d0c2c4be3eea791d61a1e3bee53140dba809448e13aa2ffd91c07bd` (status paid)
- Assertions: 8/8 PASS

## How to verify independently

1. Open each funding tx on Pudge: status `committed`, funding cell live.
2. Re-run `node scripts-verify-evidence.mjs` — it re-checks every funding
   tx against the CKB RPC.
3. For each sale, the preimage hashes to the payment hash (SHA-256), and
   the merchant/buyer/platform channel deltas in BUILD-LOG.md reconcile
   to the shannon from the LSP's `list_channels`.

# Fiber PayLink — evidence manifest

Generated 2026-12-13T02:54:43.093Z by `scripts-evidence-manifest.mjs` from the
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

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-11-regression.json)

- Run: product-e2e 11 Dec 2026 regression after stale-channel fix (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `78dd9626`
- Paused invoice payment hash: `0x78dd962663188a16940385c42fe3f88c6bccf4ab2db9524c368d631ba25e43ea`
- Settled invoice payment hash: `0xa3da18321e94f9717f64c5e683af80932fd2801318307c8453c180e75aa8835e`
- Sale payment hash: `0xa3da18321e94f9717f64c5e683af80932fd2801318307c8453c180e75aa8835e`
- Sale preimage: `0x736c1fe0490436a627552a3ed0b3c309383664407dd7001241bc805b67b15d85`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0x72af5b16397359d83c574fdb70aad08ffd402fde25ced35089b7b026412f2acc` (status paid)
- Assertions: 13/13 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-12-final-regression.json)

- Run: product-e2e 12 Dec 2026 final-build regression (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `2e9bf529`
- Paused invoice payment hash: `0x2e9bf5293960545749c6973a092fe2cf34ed3052d171a9758d9a61d8dad21f8a`
- Settled invoice payment hash: `0xb73c7b0dd4d54474f42f0c007a9b6a56f03e3d8407159ee9474acf7c59a8136c`
- Sale payment hash: `0xb73c7b0dd4d54474f42f0c007a9b6a56f03e3d8407159ee9474acf7c59a8136c`
- Sale preimage: `0x2b1c3164421549db621c6f592ad83d688b1bf0a2c59b2a2760f39ca6cfbdc89e`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0x799fda4392dce5db95758b4b150548e2af64f2c9d0b47d7709f5dd99142f35de` (status paid)
- Assertions: 13/13 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-12-final-v2-regression.json)

- Run: product-e2e 12 Dec 2026 final build regression after fee in-flight fix (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `a69ac68f`
- Paused invoice payment hash: `0xa69ac68f45daad7ef50b4f71683ba5e9e40cac36df37836af5893f806c9044d0`
- Settled invoice payment hash: `0xfa9fbbd7d1356e9b75c449b03ec86e1ab70a5588116f21a504b3b9d08b008348`
- Sale payment hash: `0xfa9fbbd7d1356e9b75c449b03ec86e1ab70a5588116f21a504b3b9d08b008348`
- Sale preimage: `0x0296d250556b20e6d2fc6c7a73c8b35a5efe3ac0e526961c1afef570f57148b5`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0x7bc46d706e2b4d47706ec3217e54fc3ea2e886e6697e84c9c49551feea159db5` (status paid)
- Assertions: 13/13 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-12-regression.json)

- Run: product-e2e 12 Dec 2026 regression after stuck-channel fix (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `8547e1a7`
- Paused invoice payment hash: `0x8547e1a731c754b5b4c13eb2295e8dbbc95b6ad8927ec73b678900fffd44dc4d`
- Settled invoice payment hash: `0xe1b2a357cec28e36e1481f3eda80223a244cb59567b08c1021613442237e75df`
- Sale payment hash: `0xe1b2a357cec28e36e1481f3eda80223a244cb59567b08c1021613442237e75df`
- Sale preimage: `0x812add1615a073b9361d99037003b4f3e7f754f370fe6f1988d4bca87ef626b5`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0x45bb58a54542aeff5f6d26d6444914b8022a4dcb1335c12d574eca162b8fc647` (status paid)
- Assertions: 13/13 PASS

### Kelas Foto Produk HP — 6 CKB (evidence/2026-12-13-regression.json)

- Run: product-e2e 13 Dec 2026 regression (LSP hub)
- Verdict: PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders, QR/share + new-merchant guidance verified in UI
- Link id: `ce317d46`
- Paused invoice payment hash: `0xce317d46c73851c2e791c533422c324630eaec6297531ff89c8320e2c8c9c266`
- Settled invoice payment hash: `0x31354356214a61d4b829df558f45a1e0d620cb2befac0682c90d005e24d6ce1c`
- Sale payment hash: `0x31354356214a61d4b829df558f45a1e0d620cb2befac0682c90d005e24d6ce1c`
- Sale preimage: `0xe76c7262230039b44a8d718b0b9511a51feaff7ee493c934c3bd7fe1a738b830`
- Sale status: Success
- Fee (1% = 0.06 CKB) payment hash: `0xfdc2b2dfdbe832e3c3b919674fba56df7ac23f7822be6aaa240d133fcfb89c34` (status paid)
- Assertions: 13/13 PASS

## Hosted judge-path sales (public URL → public LSP WSS → settlement)

### Sesi Konsultasi Toko Online — 4 CKB (evidence/2026-12-10-hosted-rehearsal.json)

- Run: hosted-rehearsal 10 Dec 2026 (public URL + LSP WSS tunnel)
- Base URL: https://fiber-paylink.vercel.app
- Verdict: HOSTED PROVEN: judge path settles on the public URL — sale + 1% fee over LSP public WSS, public CKB RPC, cross-origin isolated
- merchant channel `0x57135c1be0069f968fba7f09e29d19c2a8c734650cb0e03ea3d830f3122a5a85` — funding tx [0x3e924503b3cb67309ad10613f677ba9c6447dc4d4e9a017039a8bf86ee29ab97](https://pudge.explorer.nervos.org/transaction/0x3e924503b3cb67309ad10613f677ba9c6447dc4d4e9a017039a8bf86ee29ab97)
- buyer channel `0x02d46f45da06aa8a5793494bf67998537265f07e7179418642386b47b78ba469` — funding tx [0x77a7dd5d3dd31a52288849a49a2a90bc78bb02553c1e9497426f55a5d9f64571](https://pudge.explorer.nervos.org/transaction/0x77a7dd5d3dd31a52288849a49a2a90bc78bb02553c1e9497426f55a5d9f64571)
- Link id: `71aa1464`
- Settled invoice payment hash: `0x71aa1464bc4363d4d67a7728f159d9e4173f8c0b55418a31d69f74db70c39d61`
- Sale payment hash: `0x71aa1464bc4363d4d67a7728f159d9e4173f8c0b55418a31d69f74db70c39d61`
- Sale preimage: `0xfb217c12162fa20f6d893f789cf08cf0514f26660733a74ed95141867b3c433f`
- Sale status: Success
- Fee (1% = 0.04 CKB) payment hash: `0xb56bfb25a1c6343a5eebd505377c2defe4527bb9ffcf5184cabc239addb0dccf`
- Assertions: 4/4 PASS

### Sesi Konsultasi Toko Online — 4 CKB (evidence/2026-12-11-hosted-rehearsal.json)

- Run: hosted-rehearsal 10 Dec 2026 (public URL + LSP WSS tunnel)
- Base URL: https://fiber-paylink.vercel.app
- Verdict: HOSTED PROVEN: judge path settles on the public URL — sale + 1% fee over LSP public WSS, public CKB RPC, cross-origin isolated
- merchant channel `0xde4863d8a586301373abccaee32be8816a521c49655f3a3b591630b7497d1544` — funding tx [0xbaa65ffd6009dbe82b18aaa3c2fe8436d6f375245c6a440749c16aab74cd3609](https://pudge.explorer.nervos.org/transaction/0xbaa65ffd6009dbe82b18aaa3c2fe8436d6f375245c6a440749c16aab74cd3609)
- buyer channel `0xe750937b39ef4032754be88c6922e46139e278c0882c05123c94745dd8dbbe9e` — funding tx [0x4b640d211ca15a7a517eaaabc2fd63069189ab6eb4dac52b03f97a10f0b6f743](https://pudge.explorer.nervos.org/transaction/0x4b640d211ca15a7a517eaaabc2fd63069189ab6eb4dac52b03f97a10f0b6f743)
- Link id: `e40f393b`
- Settled invoice payment hash: `0xe40f393b980a6de522d75c20f5c6faa47c83f6b73441bb2253be7679b66c99a5`
- Sale payment hash: `0xe40f393b980a6de522d75c20f5c6faa47c83f6b73441bb2253be7679b66c99a5`
- Sale preimage: `0x79777f7d54cb3140f907f310000950ab663f28e046660bb715999d39268a297c`
- Sale status: Success
- Fee (1% = 0.04 CKB) payment hash: `0x44cd5963c14fee8576798b597ea43eaf7a2b068d48d3d79df96ea4b7bf3d9f0a`
- Assertions: 4/4 PASS

### Sesi Konsultasi Toko Online — 4 CKB (evidence/2026-12-12-hosted-rehearsal-v2.json)

- Run: hosted-rehearsal 10 Dec 2026 (public URL + LSP WSS tunnel)
- Base URL: https://fiber-paylink.vercel.app
- Verdict: HOSTED PROVEN: judge path settles on the public URL — sale + 1% fee over LSP public WSS, public CKB RPC, cross-origin isolated
- merchant channel `0x78b4f937363a1d4f30f1bbf49f61bfadc3620568a36a9709c515d9f0392cc2e1` — funding tx [0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe](https://pudge.explorer.nervos.org/transaction/0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe)
- buyer channel `0x626ea2bdda36a850a56dae9e1a0f6113801f92c1e1820cd68083565a13e57e62` — funding tx [0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e](https://pudge.explorer.nervos.org/transaction/0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e)
- Link id: `27c73cc3`
- Settled invoice payment hash: `0x27c73cc3a5e3bc4a517032a8b5f33133025b070038055f3e141a7cac28671d43`
- Sale payment hash: `0x27c73cc3a5e3bc4a517032a8b5f33133025b070038055f3e141a7cac28671d43`
- Sale preimage: `0xa6ed6b647f0d2cd5a7a94c0d8bf351f5b5776d36e47096a59cff7d9085960541`
- Sale status: Success
- Fee (1% = 0.04 CKB) payment hash: `0x29407209754e5f1fc4bbe4a171f17ac1ec7ea2c9269b55c39023b611774f43e0`
- Assertions: 4/4 PASS

### Sesi Konsultasi Toko Online — 4 CKB (evidence/2026-12-12-hosted-rehearsal.json)

- Run: hosted-rehearsal 10 Dec 2026 (public URL + LSP WSS tunnel)
- Base URL: https://fiber-paylink.vercel.app
- Verdict: FAILED: Assertion failed: hosted merchant link records fee paid — feeStatus=failed, fee hash 0xb752ce575fefc2ec56ccd3ca6ff302c0d40381d5157a9ab36016df50e4db09a7
- merchant channel `0x78b4f937363a1d4f30f1bbf49f61bfadc3620568a36a9709c515d9f0392cc2e1` — funding tx [0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe](https://pudge.explorer.nervos.org/transaction/0xc8a012fb937516eb795a41904100e5d6317b5e12c85eb70d3af64cde7841cefe)
- buyer channel `0x626ea2bdda36a850a56dae9e1a0f6113801f92c1e1820cd68083565a13e57e62` — funding tx [0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e](https://pudge.explorer.nervos.org/transaction/0xc39d67e10be9d9ab941bfa4389a7fbf45b0cd8f62106894c00b3085588b4755e)
- Link id: `35574673`
- Settled invoice payment hash: `0x355746736650fe5a8fa5a152174968584b8fc9fa163478a43b354dbfcdc4125d`
- Sale payment hash: `0x355746736650fe5a8fa5a152174968584b8fc9fa163478a43b354dbfcdc4125d`
- Sale preimage: `0x052bdcb2ca1389498c25ca53f07006804550652ca43508e022692f4aec3dc30c`
- Sale status: Success
- Fee (1% = 0.04 CKB) payment hash: `0xb752ce575fefc2ec56ccd3ca6ff302c0d40381d5157a9ab36016df50e4db09a7`
- Assertions: 3/4 PASS

### Sesi Konsultasi Toko Online — 4 CKB (evidence/2026-12-13-hosted-rehearsal.json)

- Run: hosted-rehearsal 10 Dec 2026 (public URL + LSP WSS tunnel)
- Base URL: https://fiber-paylink.vercel.app
- Verdict: HOSTED PROVEN: judge path settles on the public URL — sale + 1% fee over LSP public WSS, public CKB RPC, cross-origin isolated
- merchant channel `0x6ea7feddc766446dc97502fa21d8e1b3dd531399ca013996c0f6b38a0802e479` — funding tx [0xbb51d727d45b8a2f70cc70ce6dac55103542e314de8439c1bf21d406ddee9c41](https://pudge.explorer.nervos.org/transaction/0xbb51d727d45b8a2f70cc70ce6dac55103542e314de8439c1bf21d406ddee9c41)
- buyer channel `0x701766a224ed49bf325143b5e209231396e3502ba3a0e328f9cc376217c5560f` — funding tx [0xe3e94b511d8d3e01f3fa3a450ec98728de90edc92a838ba18324aa9ce69679cf](https://pudge.explorer.nervos.org/transaction/0xe3e94b511d8d3e01f3fa3a450ec98728de90edc92a838ba18324aa9ce69679cf)
- Link id: `29567dbe`
- Settled invoice payment hash: `0x29567dbe896e45a6ef535963a77bcaac96e5360391eaca7788b41318324d3349`
- Sale payment hash: `0x29567dbe896e45a6ef535963a77bcaac96e5360391eaca7788b41318324d3349`
- Sale preimage: `0x7d56570cbe954551cdab009d71a5b9f1d5136bde27ad9575cab9afaedbd424f8`
- Sale status: Success
- Fee (1% = 0.04 CKB) payment hash: `0xa242b8cf7cac6cd1efc4cb8705d71e616dc8d8f7eef157d802397ff8f822a6e5`
- Assertions: 4/4 PASS

## How to verify independently

1. Open each funding tx on Pudge: status `committed`, funding cell live.
2. Re-run `node scripts-verify-evidence.mjs` — it re-checks every funding
   tx against the CKB RPC.
3. For each sale, the preimage hashes to the payment hash (SHA-256), and
   the merchant/buyer/platform channel deltas in BUILD-LOG.md reconcile
   to the shannon from the LSP's `list_channels`.

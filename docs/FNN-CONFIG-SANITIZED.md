# Fiber PayLink — LSP node versions + sanitized fnn config

For the independent review packet (Matthew Brace / 0XCON, window
14–16 Dec 2026). Prepared 11 Dec 2026; the frozen copy at 14 Dec will
pin the exact commit + lockfile SHA-256 alongside this file.

## Versions (verified live 11 Dec 2026)

| Component | Version |
|---|---|
| fnn (PayLink LSP, native binary) | Fiber v0.10.1 (commit d9b6bbd, 2026-11-14) |
| `@nervosnetwork/fiber-js` (browser WASM node) | ^0.10.1 (lockfile-pinned; exact resolved version in `package-lock.json`) |
| Node.js (build/harness) | v24.22.1 |
| React / Vite | ^19.3.1 / ^8.4.0 |
| `qrcode` | ^1.5.4 |
| CKB network | testnet (Pudge), RPC `https://testnet.ckbapp.dev/` |
| Fiber chain_hash (testnet) | `0x10639e0895502b5688a6be8cf69460d76541bfa4821629d86d62ba0aae3f9606` |

## LSP identity (public)

- Pubkey: `026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc`
- Peer id: `QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC`
- Announced node name: `fiber-paylink-lsp`
- CKB testnet address: `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2ruaj2vgdplnv080y2765l64ykv8t945sfg5hg0`
- Public judge path: browser WSS → Cloudflare Workers relay
  (`fiber-paylink-relay.masboyalexandria.workers.dev`, transport only;
  libp2p peer identity is cryptographic, so the relay cannot
  impersonate the LSP) → fnn WS port 8229.

## Sanitized fnn config (operative fields only)

Source: `fnn-lsp/data/config.yml` on the operator VM. The config file
contains no secrets: the Fiber secret key lives in the node's data
directory encrypted under `FIBER_SECRET_KEY_PASSWORD` (supplied from a
chmod-600 file outside the repo at process start), and the CKB key is
stored encrypted in `data/ckb/key`. Neither value appears here or in
the repo.

```yaml
fiber:
  listening_addr: "/ip4/127.0.0.1/tcp/8228"
  listening_addrs:
    - "/ip4/127.0.0.1/tcp/8229/ws"
  bootnode_addrs: []
  announce_listening_addr: true
  announce_private_addr: true        # local LSP; browsers dial via the relay WSS
  announced_node_name: "fiber-paylink-lsp"
  announced_addrs:
    - "/ip4/127.0.0.1/tcp/8229/ws"
  chain: testnet
  # scripts: FundingLock / CommitmentLock code hashes + cell deps are the
  # stock testnet deployment (fiber-scripts migration 2025-02-28-111246),
  # unmodified.
  # channel auto-accept: enabled, acceptor funding 500 CKB (lowered from
  # 2000 CKB on 10 Dec so the LSP's free balance always covers an accept;
  # see BUILD-LOG 10 Dec hosted-proven note).
rpc:
  listening_addr: "127.0.0.1:8227"    # loopback only; never exposed publicly
ckb:
  rpc_url: "http://127.0.0.1:19002/"  # local relay to https://testnet.ckbapp.dev/
                                      # (VM egress constraint; production browsers
                                      # call the public RPC directly)
```

## Operational notes for reviewers

- The LSP is the product's liquidity backend (like card-processing
  infrastructure); it is trusted for **availability only**. It cannot
  move merchant or buyer funds: channel balances are enforced by the
  Fiber commitment transactions on CKB, and every settlement in
  `docs/EVIDENCE-MANIFEST.md` can be re-checked against the chain.
- RPC (8227) binds loopback and is not reachable from the public
  internet; the only public surface is the WSS transport above.
- Endpoint liveness is guarded by systemd units
  (`relay/systemd/`, Restart=always) plus the `fiber-lsp-guard`
  backstop every 30 minutes (reinstalls units if the VM was replaced,
  restarts dead units, logs public `/health`).
- All funds are CKB testnet. No mainnet keys exist in this system.

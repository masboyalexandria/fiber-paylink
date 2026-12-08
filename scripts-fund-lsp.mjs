// Fund the local Fiber LSP (fnn) with 3,000 testnet CKB from the buyer
// test identity, so the LSP can auto-accept channels with real liquidity.
import { ccc } from "@ckb-ccc/core";
import { readFileSync, writeFileSync } from "node:fs";

const client = new ccc.ClientPublicTestnet();
const lspKey = readFileSync(
  `${process.env.HOME}/workspace/frantic-and-agents/fiber-lsp-ckb-key.txt`,
  "utf8",
).trim();
const lspSigner = new ccc.SignerCkbPrivateKey(client, lspKey);
const lspAddress = await lspSigner.getRecommendedAddress();
const lspAddr = await ccc.Address.fromString(lspAddress, client);
const balanceOf = async (addr) =>
  Number(
    await client.getCellsCapacity({
      script: addr.script,
      scriptType: "lock",
      scriptSearchMode: "exact",
    }),
  ) / 1e8;

let balance = await balanceOf(lspAddr);
console.log(`LSP address: ${lspAddress} balance: ${balance} CKB`);

if (balance < 1000) {
  const identities = JSON.parse(
    readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
  ).identities;
  const buyerSigner = new ccc.SignerCkbPrivateKey(client, identities.buyer.ckbKey);
  const tx = ccc.Transaction.from({
    outputs: [{ lock: lspAddr.script, capacity: ccc.fixedPointFrom(3000) }],
  });
  await tx.completeInputsByCapacity(buyerSigner);
  await tx.completeFeeBy(buyerSigner, 1000);
  const txHash = await buyerSigner.sendTransaction(tx);
  console.log(`funding tx: ${txHash}`);
  console.log(`explorer: https://pudge.explorer.nervos.org/transaction/${txHash}`);
  for (let i = 0; i < 30; i++) {
    const res = await fetch("https://testnet.ckbapp.dev/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [txHash] }),
    }).then((r) => r.json());
    const status = res?.result?.tx_status?.status;
    console.log(`tx status: ${status}`);
    if (status === "committed") break;
    await new Promise((r) => setTimeout(r, 8000));
  }
  balance = await balanceOf(lspAddr);
  console.log(`LSP balance after funding: ${balance} CKB`);
}

writeFileSync(
  `${process.env.HOME}/workspace/fiber-hackathon/fnn-lsp/lsp-info.json`,
  JSON.stringify(
    {
      pubkey: "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc",
      ckbAddress: lspAddress,
      balanceCkb: balance,
      wsAddress: "/ip4/127.0.0.1/tcp/8229/ws",
      rpc: "http://127.0.0.1:8227/",
      fundedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);
console.log("saved lsp-info.json");

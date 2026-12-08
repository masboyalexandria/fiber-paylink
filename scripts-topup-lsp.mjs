// Top up the PayLink LSP so it can auto-accept merchant + buyer +
// platform channels (2,000 CKB each). Seller sends 2,500, buyer 2,500.
import { ccc } from "@ckb-ccc/core";
import { readFileSync } from "node:fs";

const client = new ccc.ClientPublicTestnet();
const identities = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
).identities;
const lspInfo = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/fiber-hackathon/fnn-lsp/lsp-info.json`, "utf8"),
);
const lspAddr = await ccc.Address.fromString(lspInfo.ckbAddress, client);

async function balanceOf(address) {
  const addr = await ccc.Address.fromString(address, client);
  return (
    Number(
      await client.getCellsCapacity({
        script: addr.script,
        scriptType: "lock",
        scriptSearchMode: "exact",
      }),
    ) / 1e8
  );
}

async function send(fromName, amountCkb) {
  const signer = new ccc.SignerCkbPrivateKey(client, identities[fromName].ckbKey);
  const tx = ccc.Transaction.from({
    outputs: [{ lock: lspAddr.script, capacity: ccc.fixedPointFrom(amountCkb) }],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const txHash = await signer.sendTransaction(tx);
  console.log(`${fromName} -> LSP ${amountCkb} CKB tx: ${txHash}`);
  for (let i = 0; i < 30; i++) {
    const res = await fetch("https://testnet.ckbapp.dev/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [txHash] }),
    }).then((r) => r.json());
    if (res?.result?.tx_status?.status === "committed") break;
    await new Promise((r) => setTimeout(r, 8000));
  }
  console.log(`${fromName} tx committed`);
  return txHash;
}

console.log(`LSP balance before: ${await balanceOf(lspInfo.ckbAddress)} CKB`);
await send("seller", 2500);
await send("buyer", 2500);
console.log(`LSP balance after: ${await balanceOf(lspInfo.ckbAddress)} CKB`);
console.log(`seller balance: ${await balanceOf(identities.seller.ckbAddress)} CKB`);
console.log(`buyer balance: ${await balanceOf(identities.buyer.ckbAddress)} CKB`);

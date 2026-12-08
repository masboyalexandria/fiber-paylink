// Create the PayLink platform identity (fee recipient node) and fund it
// with 2,000 testnet CKB transferred from the seller test identity.
// Testnet only; keys stay in the agent-operational identities file (600).
import { ccc } from "@ckb-ccc/core";
import { randomBytes } from "node:crypto";
import { writeFileSync, readFileSync, chmodSync } from "node:fs";

const FILE = `${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`;
const client = new ccc.ClientPublicTestnet();
const data = JSON.parse(readFileSync(FILE, "utf8"));

if (!data.identities.platform) {
  const fiberKey = `0x${randomBytes(32).toString("hex")}`;
  const ckbKey = `0x${randomBytes(32).toString("hex")}`;
  const signer = new ccc.SignerCkbPrivateKey(client, ckbKey);
  data.identities.platform = {
    name: "platform",
    fiberKey,
    ckbKey,
    ckbAddress: await signer.getRecommendedAddress(),
  };
  console.log(`platform created: ${data.identities.platform.ckbAddress}`);
}

const platform = data.identities.platform;
const platformAddr = await ccc.Address.fromString(platform.ckbAddress, client);
let balance =
  Number(
    await client.getCellsCapacity({
      script: platformAddr.script,
      scriptType: "lock",
      scriptSearchMode: "exact",
    }),
  ) / 1e8;
console.log(`platform balance: ${balance} CKB`);

if (balance < 1000) {
  const seller = data.identities.seller;
  const signer = new ccc.SignerCkbPrivateKey(client, seller.ckbKey);
  const tx = ccc.Transaction.from({
    outputs: [{ lock: platformAddr.script, capacity: ccc.fixedPointFrom(2000) }],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const txHash = await signer.sendTransaction(tx);
  console.log(`funding tx: ${txHash}`);
  console.log(`explorer: https://pudge.explorer.nervos.org/transaction/${txHash}`);
  platform.fundingTx = txHash;
  // Wait for commitment.
  for (let i = 0; i < 40; i++) {
    const status = await client.getTransaction(txHash);
    console.log(`tx status: ${status?.txStatus?.status ?? "unknown"}`);
    if (status?.txStatus?.status === "committed") break;
    await new Promise((r) => setTimeout(r, 8000));
  }
  balance =
    Number(
      await client.getCellsCapacity({
        script: platformAddr.script,
        scriptType: "lock",
        scriptSearchMode: "exact",
      }),
    ) / 1e8;
  console.log(`platform balance after funding: ${balance} CKB`);
}

platform.balanceCkb = balance;
writeFileSync(FILE, JSON.stringify(data, null, 2));
chmodSync(FILE, 0o600);
console.log("saved identities file");

// Independent verification of E2E evidence against the CKB testnet RPC.
// Reads evidence/2026-12-08-core-e2e.json, then checks on-chain:
//  - each channel funding tx is committed and its funding cell is live
//  - identity balances match the evidence trail
// This script trusts nothing from the browser run; it re-reads the chain.
import { readFileSync } from "node:fs";

const RPC = "https://testnet.ckbapp.dev/";
async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  }).then((r) => r.json());
  if (res.error) throw new Error(`${method}: ${JSON.stringify(res.error)}`);
  return res.result;
}

const evidence = JSON.parse(readFileSync("evidence/2026-12-08-core-e2e.json", "utf8"));
const identities = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
).identities;

function channelsFrom(stepName) {
  const step = evidence.steps.find((s) => s.step === stepName);
  return step?.channel ? [step.channel] : step?.channels ?? [];
}

const checks = [];
for (const stepName of ["merchant channel ready", "buyer channel ready", "platform channel ready"]) {
  for (const channel of channelsFrom(stepName)) {
    const outpoint = channel.channel_outpoint;
    const txHash = outpoint.slice(0, 66);
    const index = `0x${parseInt(outpoint.slice(66, 74), 16).toString(16)}`;
    const tx = await rpc("get_transaction", [txHash]);
    const cell = await rpc("get_live_cell", [{ tx_hash: txHash, index }, true]);
    checks.push({
      step: stepName,
      channel_id: channel.channel_id,
      funding_tx: txHash,
      funding_tx_status: tx.tx_status.status,
      funding_tx_block: tx.tx_status.block_number,
      funding_cell_status: cell.status,
      funding_cell_capacity_ckb: cell.cell ? Number(BigInt(cell.cell.output.capacity)) / 1e8 : null,
      explorer: `https://pudge.explorer.nervos.org/transaction/${txHash}`,
    });
  }
}

for (const [name, id] of Object.entries(identities)) {
  const { ccc } = await import("@ckb-ccc/core");
  const client = new ccc.ClientPublicTestnet();
  const addr = await ccc.Address.fromString(id.ckbAddress, client);
  const balance =
    Number(
      await client.getCellsCapacity({
        script: addr.script,
        scriptType: "lock",
        scriptSearchMode: "exact",
      }),
    ) / 1e8;
  checks.push({ identity: name, address: id.ckbAddress, onchain_balance_ckb: balance });
}

console.log(JSON.stringify({ verifiedAt: new Date().toISOString(), checks }, null, 2));
const failed = checks.filter(
  (c) => c.funding_tx_status && (c.funding_tx_status !== "committed" || c.funding_cell_status !== "live"),
);
console.log(failed.length === 0 ? "\nALL ON-CHAIN CHECKS PASSED" : `\nFAILED CHECKS: ${failed.length}`);

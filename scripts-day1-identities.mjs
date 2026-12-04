// Day 1: create the two Fiber test identities (seller + buyer).
// Keys are agent-operational testnet keys (never Mas's wallet).
// Private keys -> ~/workspace/frantic-and-agents/fiber-test-identities.json (600)
// Public addresses are printed for BUILD-LOG.md.
import { ccc } from "@ckb-ccc/core";
import { randomBytes } from "node:crypto";
import { writeFileSync, existsSync, readFileSync, chmodSync } from "node:fs";

const OUT = `${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`;
const client = new ccc.ClientPublicTestnet();

async function makeIdentity(name, existing) {
  if (existing) return existing;
  const fiberKey = `0x${randomBytes(32).toString("hex")}`;
  const ckbKey = `0x${randomBytes(32).toString("hex")}`;
  const signer = new ccc.SignerCkbPrivateKey(client, ckbKey);
  const ckbAddress = await signer.getRecommendedAddress();
  return { name, fiberKey, ckbKey, ckbAddress };
}

let data = { network: "ckb-testnet", created: new Date().toISOString(), identities: {} };
if (existsSync(OUT)) data = JSON.parse(readFileSync(OUT, "utf8"));

for (const name of ["seller", "buyer"]) {
  data.identities[name] = await makeIdentity(name, data.identities[name]);
  const id = data.identities[name];
  const addr = await ccc.Address.fromString(id.ckbAddress, client);
  let balanceCkb = null;
  try {
    balanceCkb =
      Number(
        await client.getCellsCapacity({ script: addr.script, scriptType: "lock", scriptSearchMode: "exact" }),
      ) / 1e8;
  } catch (e) {
    console.log(`${name}: balance check failed: ${e.message?.slice(0, 120)}`);
  }
  id.balanceCkb = balanceCkb;
  console.log(`${name}: ${id.ckbAddress} balance=${balanceCkb} CKB`);
}

writeFileSync(OUT, JSON.stringify(data, null, 2));
chmodSync(OUT, 0o600);
console.log(`saved: ${OUT}`);

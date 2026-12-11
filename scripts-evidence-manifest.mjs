// Evidence manifest generator (10 Dec 2026, for the Matthew Brace
// frozen review package). Reads the machine-readable E2E evidence in
// evidence/ and emits docs/evidence-manifest.json +
// docs/EVIDENCE-MANIFEST.md linking every settled sale:
// payment link -> invoice/payment hash -> settlement (preimage) ->
// fee settlement -> channel funding txs on CKB testnet (Pudge).
// Identifiers are copied programmatically from the evidence files,
// never transcribed by hand. Re-run after each new E2E run:
//   node scripts-evidence-manifest.mjs
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const PUDGE = "https://pudge.explorer.nervos.org/transaction/";

function stepOf(ev, name) {
  return ev.steps.find((s) => s.step === name);
}

function saleFromProductRun(file) {
  const ev = JSON.parse(readFileSync(file, "utf8"));
  const created = stepOf(ev, "payment link created")?.link;
  const resumed = stepOf(ev, "link resumed with fresh invoice")?.link;
  const payment = stepOf(ev, "buyer payment settled")?.payment;
  const fee = stepOf(ev, "platform fee settled")?.link;
  const merchantFee = ev.assertions.find((a) => a.name.includes("fee paid"));
  if (!created || !payment) return null;
  return {
    evidenceFile: file,
    run: ev.run,
    verdict: ev.verdict,
    link: {
      id: created.id,
      item: created.item,
      priceCkb: created.priceCkb,
      pausedInvoicePaymentHash: created.paymentHash,
      settledInvoicePaymentHash: resumed?.paymentHash ?? created.paymentHash,
      settledInvoice: resumed?.invoice ?? created.invoice,
    },
    sale: {
      paymentHash: payment.payment_hash,
      preimage: payment.payment_preimage,
      status: payment.status,
      routingFeeShannon: payment.fee,
    },
    fee: fee
      ? {
          paymentHash: fee.paymentHash,
          priceCkb: fee.priceCkb,
          status: fee.status,
          merchantRecord: merchantFee?.detail ?? null,
        }
      : null,
    assertions: ev.assertions.map((a) => ({ name: a.name, ok: a.ok })),
  };
}

function saleFromHostedRun(file) {
  const ev = JSON.parse(readFileSync(file, "utf8"));
  const created = stepOf(ev, "hosted payment link created")?.link;
  const payment = stepOf(ev, "hosted sale settled")?.payment;
  const feeLink = stepOf(ev, "hosted fee invoice created")?.feeLink;
  const merchantAfterFee = stepOf(ev, "hosted fee settled")?.merchantAfterFee;
  const merchantChannel = stepOf(ev, "hosted merchant channel ready via public LSP WSS")?.channel;
  const buyerChannel = stepOf(ev, "hosted buyer channel ready")?.channel;
  if (!created || !payment) return null;
  const chan = (c, role) =>
    c
      ? {
          role,
          channelId: c.channel_id,
          fundingTx: c.channel_outpoint.slice(0, 66),
          pudgeUrl: `${PUDGE}${c.channel_outpoint.slice(0, 66)}`,
          hubPubkey: c.pubkey ?? null,
        }
      : null;
  return {
    evidenceFile: file,
    run: ev.run,
    base: ev.base,
    verdict: ev.verdict,
    channels: [chan(merchantChannel, "merchant"), chan(buyerChannel, "buyer")].filter(Boolean),
    link: {
      id: created.id,
      item: created.item,
      priceCkb: created.priceCkb,
      settledInvoicePaymentHash: created.paymentHash,
      settledInvoice: created.invoice,
    },
    sale: {
      paymentHash: payment.payment_hash,
      preimage: payment.payment_preimage,
      status: payment.status,
      routingFeeShannon: payment.fee,
    },
    fee: feeLink
      ? {
          paymentHash: feeLink.paymentHash,
          priceCkb: feeLink.priceCkb,
          status: feeLink.status,
          merchantRecord: merchantAfterFee ?? null,
        }
      : null,
    assertions: ev.assertions.map((a) => ({ name: a.name, ok: a.ok })),
  };
}

function channelsFromCore(file) {
  const ev = JSON.parse(readFileSync(file, "utf8"));
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") {
      if (v.channel_id && v.channel_outpoint) {
        const tx = v.channel_outpoint.slice(0, 66);
        if (!out.some((c) => c.channelId === v.channel_id)) {
          out.push({
            channelId: v.channel_id,
            fundingTx: tx,
            pudgeUrl: `${PUDGE}${tx}`,
            state: v.state?.state_name ?? null,
            hubPubkey: v.pubkey ?? null,
            hub:
              v.pubkey === "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc"
                ? "PayLink LSP"
                : "public thrall hub (8 Dec liquidity probe, not the product path)",
          });
        }
      }
      Object.values(v).forEach(walk);
    }
  };
  walk(ev);
  return { run: ev.run, verdict: ev.verdict, channels: out };
}

const files = readdirSync("evidence").filter((f) => f.endsWith(".json")).sort();
const productFiles = files.filter((f) => f.includes("product-e2e") || f.includes("regression"));
const core = channelsFromCore("evidence/2026-12-08-core-e2e.json");
const sales = productFiles
  .map((f) => saleFromProductRun(`evidence/${f}`))
  .filter(Boolean);
const hostedSales = files
  .filter((f) => f.includes("hosted-rehearsal"))
  .map((f) => saleFromHostedRun(`evidence/${f}`))
  .filter(Boolean);

const manifest = {
  generatedAt: new Date().toISOString(),
  network: "CKB testnet (Pudge)",
  lsp: {
    pubkey: "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc",
    peerId: "QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC",
    fnnVersion: "0.10.1",
    autoAcceptFundingCkb: 500,
  },
  coreChannels: core,
  settledSales: sales,
  hostedSales,
  verification:
    "Funding txs re-checked against CKB RPC by scripts-verify-evidence.mjs; sale/fee settlement cross-checked against LSP list_channels balance deltas (exact, shannon-level) after each run — see BUILD-LOG.md.",
};

writeFileSync("docs/evidence-manifest.json", JSON.stringify(manifest, null, 2));

const lines = [
  "# Fiber PayLink — evidence manifest",
  "",
  `Generated ${manifest.generatedAt} by \`scripts-evidence-manifest.mjs\` from the`,
  "machine-readable files in `evidence/`. Every identifier below is copied",
  "programmatically from those files. Funding transactions are checkable on",
  "the Pudge explorer; settlement is cross-checked against the LSP's",
  "`list_channels` balance deltas after each run (BUILD-LOG.md records the",
  "reconciliations).",
  "",
  "## Channels (funding cells on CKB testnet)",
  "",
  "| Channel | Hub | Funding tx |",
  "|---|---|---|",
  ...core.channels.map((c) => `| \`${c.channelId}\` | ${c.hub} | [${c.fundingTx}](${c.pudgeUrl}) |`),
  "",
  "## Settled sales (link → invoice → settlement → fee)",
  "",
];
for (const s of sales) {
  lines.push(
    `### ${s.link.item} — ${s.link.priceCkb} CKB (${s.evidenceFile})`,
    "",
    `- Run: ${s.run}`,
    `- Verdict: ${s.verdict}`,
    `- Link id: \`${s.link.id}\``,
    `- Paused invoice payment hash: \`${s.link.pausedInvoicePaymentHash}\``,
    `- Settled invoice payment hash: \`${s.link.settledInvoicePaymentHash}\``,
    `- Sale payment hash: \`${s.sale.paymentHash}\``,
    `- Sale preimage: \`${s.sale.preimage}\``,
    `- Sale status: ${s.sale.status}`,
    s.fee
      ? `- Fee (1% = ${s.fee.priceCkb} CKB) payment hash: \`${s.fee.paymentHash}\` (status ${s.fee.status})`
      : "- Fee: not recorded in this run",
    `- Assertions: ${s.assertions.filter((a) => a.ok).length}/${s.assertions.length} PASS`,
    "",
  );
}
lines.push(
  "## Hosted judge-path sales (public URL → public LSP WSS → settlement)",
  "",
);
for (const s of hostedSales) {
  lines.push(
    `### ${s.link.item} — ${s.link.priceCkb} CKB (${s.evidenceFile})`,
    "",
    `- Run: ${s.run}`,
    `- Base URL: ${s.base}`,
    `- Verdict: ${s.verdict}`,
    ...s.channels.map(
      (c) => `- ${c.role} channel \`${c.channelId}\` — funding tx [${c.fundingTx}](${c.pudgeUrl})`,
    ),
    `- Link id: \`${s.link.id}\``,
    `- Settled invoice payment hash: \`${s.link.settledInvoicePaymentHash}\``,
    `- Sale payment hash: \`${s.sale.paymentHash}\``,
    `- Sale preimage: \`${s.sale.preimage}\``,
    `- Sale status: ${s.sale.status}`,
    s.fee
      ? `- Fee (1% = ${s.fee.priceCkb} CKB) payment hash: \`${s.fee.paymentHash}\``
      : "- Fee: not recorded in this run",
    `- Assertions: ${s.assertions.filter((a) => a.ok).length}/${s.assertions.length} PASS`,
    "",
  );
}
lines.push(
  "## How to verify independently",
  "",
  "1. Open each funding tx on Pudge: status `committed`, funding cell live.",
  "2. Re-run `node scripts-verify-evidence.mjs` — it re-checks every funding",
  "   tx against the CKB RPC.",
  "3. For each sale, the preimage hashes to the payment hash (SHA-256), and",
  "   the merchant/buyer/platform channel deltas in BUILD-LOG.md reconcile",
  "   to the shannon from the LSP's `list_channels`.",
  "",
);
writeFileSync("docs/EVIDENCE-MANIFEST.md", lines.join("\n"));
console.log(`manifest: ${sales.length} settled sales, ${core.channels.length} channels`);
for (const s of sales) console.log(`- ${s.evidenceFile}: sale ${s.sale.paymentHash} fee ${s.fee?.paymentHash}`);

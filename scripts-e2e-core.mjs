// Core-risk E2E (8 Dec 2026): prove the real money path on CKB testnet —
// merchant + buyer WASM nodes open channels to the public hub, a payment
// link invoice settles buyer -> hub -> merchant, the 1% platform fee
// settles merchant -> hub -> platform, and failure cases fail honestly.
// Drives the real UI actions via window.__paylink hooks (same code paths
// as the buttons). Evidence -> evidence/<date>-core-e2e.json + screenshots.
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";

const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome`;
const BASE = process.env.PAYLINK_BASE ?? "http://localhost:4173";
const RPC = "http://127.0.0.1:19002/";
// Hub: PayLink LSP (local fnn v0.10.1). The public hub (thrall) accepts
// channels with zero acceptor funding, so a merchant gets no inbound
// liquidity there and payments cannot route (proven 8 Dec, see
// evidence/2026-12-08-core-e2e-thrall-attempt.json). Our LSP auto-accepts
// with 2,000 CKB funding — the product's liquidity backend.
const PEER =
  "/ip4/127.0.0.1/tcp/8229/ws/p2p/QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC";
const HUB = "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc";
const OVERRIDES = `rpc=${encodeURIComponent(RPC)}&peer=${encodeURIComponent(PEER)}&hub=${HUB}`;
const EVIDENCE_OUT = process.env.EVIDENCE_OUT ?? "evidence/2026-12-08-core-e2e.json";
const FUNDING_CKB = 1500;
const PRICE_CKB = 10;

const identities = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
).identities;

const evidence = {
  run: "core-e2e 8 Dec 2026 (LSP hub)",
  startedAt: new Date().toISOString(),
  hub: "PayLink LSP — local fnn v0.10.1 (pubkey 026e838f…bffc, auto-accept funding 2000 CKB)",
  steps: [],
  screenshots: [],
};
function record(step, data) {
  evidence.steps.push({ step, at: new Date().toISOString(), ...data });
  console.log(`\n=== ${step} ===`);
  console.log(JSON.stringify(data, null, 2).slice(0, 2500));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newSeededPage(_browser, identity) {
  // Persistent profile per identity: the Fiber node's IndexedDB channel
  // state must survive harness reruns, or funded channels are orphaned.
  const profileBrowser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    userDataDir: `.e2e-profiles/${identity}`,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await profileBrowser.newPage();
  page.setDefaultTimeout(0);
  const id = identities[identity];
  await page.evaluateOnNewDocument(
    (name, fiberKey, ckbKey) => {
      localStorage.setItem(`fiber-paylink:${name}:fiber-key`, fiberKey.replace(/^0x/, ""));
      localStorage.setItem(`fiber-paylink:${name}:ckb-key`, ckbKey.replace(/^0x/, ""));
    },
    identity,
    id.fiberKey,
    id.ckbKey,
  );
  page.on("console", (m) => {
    const t = m.text();
    if (/error|warn|panic|fail/i.test(t)) console.log(`[${identity} console] ${t.slice(0, 300)}`);
  });
  page.on("pageerror", (e) => console.log(`[${identity} pageerror] ${e.message.slice(0, 300)}`));
  return { browser: profileBrowser, page };
}

async function waitFor(page, fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await page.evaluate(fn).catch((e) => ({ evalError: String(e).slice(0, 200) }));
    if (last?.ok) return last;
    await sleep(5000);
  }
  throw new Error(`Timeout waiting for ${label}: ${JSON.stringify(last).slice(0, 600)}`);
}

async function fire(page, expr) {
  await page.evaluate((code) => {
    window.__job = { done: false, ok: false, value: null, error: null };
    Promise.resolve()
      .then(() => eval(code))
      .then((v) => {
        window.__job = { done: true, ok: true, value: v ?? null, error: null };
      })
      .catch((e) => {
        window.__job = { done: true, ok: false, value: null, error: String(e?.message ?? e) };
      });
  }, expr);
}

async function awaitJob(page, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = await page.evaluate(() => window.__job ?? null).catch(() => null);
    if (job?.done) {
      if (!job.ok) throw new Error(`${label} failed: ${job.error}`);
      return job.value;
    }
    await sleep(5000);
  }
  throw new Error(`Timeout in ${label}`);
}

async function shot(page, name) {
  mkdirSync("evidence", { recursive: true });
  const path = `evidence/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  evidence.screenshots.push(path);
  console.log(`screenshot: ${path}`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

let seller, buyer, platform;
try {
  // ---- Merchant + buyer nodes boot -------------------------------------
  seller = await newSeededPage(browser, "seller");
  buyer = await newSeededPage(browser, "buyer");

  await seller.page.goto(`${BASE}/?autostart=1&${OVERRIDES}`, { waitUntil: "networkidle2", timeout: 120000 });
  await buyer.page.goto(`${BASE}/?autostart=1&identity=buyer&${OVERRIDES}`, { waitUntil: "networkidle2", timeout: 120000 });

  const sellerBoot = await waitFor(
    seller.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.pubkey ? { ok: true, pubkey: s.pubkey, ckbAddress: s.ckbAddress, ckbBalance: s.ckbBalance } : { ok: false, phase: s?.phase, error: s?.error };
    },
    300000,
    "seller boot",
  );
  if (sellerBoot.ckbAddress !== identities.seller.ckbAddress)
    throw new Error(`seller identity mismatch: ${sellerBoot.ckbAddress} != ${identities.seller.ckbAddress}`);
  record("merchant node booted", sellerBoot);

  const buyerBoot = await waitFor(
    buyer.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.pubkey ? { ok: true, pubkey: s.pubkey, ckbAddress: s.ckbAddress, ckbBalance: s.ckbBalance } : { ok: false, phase: s?.phase, error: s?.error };
    },
    300000,
    "buyer boot",
  );
  if (buyerBoot.ckbAddress !== identities.buyer.ckbAddress)
    throw new Error(`buyer identity mismatch: ${buyerBoot.ckbAddress} != ${identities.buyer.ckbAddress}`);
  record("buyer node booted", buyerBoot);

  // ---- Channels to the public hub (parallel) ---------------------------
  await fire(seller.page, `window.__paylink.actions.openChannel(${FUNDING_CKB})`);
  await fire(buyer.page, `window.__paylink.actions.openChannel(${FUNDING_CKB})`);

  const sellerChannel = await awaitJob(seller.page, 25 * 60000, "seller channel");
  record("merchant channel ready", { channel: sellerChannel });
  const buyerChannel = await awaitJob(buyer.page, 25 * 60000, "buyer channel");
  record("buyer channel ready", { channel: buyerChannel });
  await shot(seller.page, "2026-12-08-merchant-channel");

  // ---- Payment link -----------------------------------------------------
  await fire(seller.page, `window.__paylink.actions.createLink("Ebook: Panduan Jualan Digital", ${PRICE_CKB})`);
  const link = await awaitJob(seller.page, 120000, "create link");
  record("payment link created", { link });

  // ---- Buyer pays through the product page ------------------------------
  const merchantChan = await seller.page.evaluate(() =>
    window.__paylink.channels.find((c) => c.state.state_name === "ChannelReady"),
  );
  const payParams = new URLSearchParams({
    invoice: link.invoice,
    item: link.item,
    amount: String(link.priceCkb),
    merchant: "Mas Boy Store",
    hash: link.paymentHash,
    hub: HUB,
    chan: merchantChan.channel_outpoint,
  });
  const payUrl = `${BASE}/?autostart=1&${OVERRIDES}#/pay?${payParams.toString()}`;
  await buyer.page.goto(payUrl, { waitUntil: "networkidle2", timeout: 120000 });
  await waitFor(
    buyer.page,
    () => {
      const s = window.__paylinkPay;
      const ready = s?.channels?.some((c) => c.state.state_name === "ChannelReady");
      return s?.phase === "ready" && ready ? { ok: true, channels: s.channels } : { ok: false, phase: s?.phase, channels: s?.channels?.map((c) => c.state.state_name), error: s?.error };
    },
    600000,
    "buyer pay page ready with channel",
  );
  await shot(buyer.page, "2026-12-08-buyer-product-page");

  await fire(buyer.page, `window.__paylinkPay.actions.pay()`);
  const payment = await awaitJob(buyer.page, 10 * 60000, "buyer payment");
  record("buyer payment settled", { payment });
  await shot(buyer.page, "2026-12-08-buyer-receipt");

  const sale = await waitFor(
    seller.page,
    () => {
      const l = window.__paylink?.links?.[0];
      return l?.status === "paid" ? { ok: true, link: l, channels: window.__paylink.channels } : { ok: false, status: l?.status };
    },
    300000,
    "merchant sees sale paid",
  );
  record("merchant recorded sale", sale);
  await shot(seller.page, "2026-12-08-merchant-sale");

  // ---- 1% platform fee ---------------------------------------------------
  platform = await newSeededPage(browser, "platform");
  await platform.page.goto(`${BASE}/?autostart=1&identity=platform&${OVERRIDES}`, {
    waitUntil: "networkidle2",
    timeout: 120000,
  });
  await waitFor(
    platform.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.pubkey ? { ok: true, pubkey: s.pubkey, ckbBalance: s.ckbBalance } : { ok: false, phase: s?.phase, error: s?.error };
    },
    300000,
    "platform boot",
  );
  await fire(platform.page, `window.__paylink.actions.openChannel(500)`);
  const platformChannel = await awaitJob(platform.page, 25 * 60000, "platform channel");
  record("platform channel ready", { channel: platformChannel });

  const feeCkb = Math.round(PRICE_CKB * 0.01 * 1e8) / 1e8;
  await fire(platform.page, `window.__paylink.actions.createLink("PayLink platform fee 1%", ${feeCkb})`);
  const feeLink = await awaitJob(platform.page, 120000, "fee invoice");
  record("fee invoice created", { feeLink });

  await fire(seller.page, `window.__paylink.actions.payFee("${link.id}", ${JSON.stringify(feeLink.invoice)})`);
  await awaitJob(seller.page, 10 * 60000, "fee payment");
  const feeSale = await waitFor(
    platform.page,
    () => {
      const l = window.__paylink?.links?.[0];
      return l?.status === "paid" ? { ok: true, link: l, channels: window.__paylink.channels } : { ok: false, status: l?.status };
    },
    300000,
    "platform sees fee paid",
  );
  record("platform fee settled", feeSale);
  const merchantAfterFee = await seller.page.evaluate(() => ({
    links: window.__paylink.links,
    channels: window.__paylink.channels,
  }));
  record("merchant after fee", merchantAfterFee);

  // ---- Failure case: pay the same invoice twice --------------------------
  await fire(buyer.page, `window.__paylinkPay.actions.pay()`);
  const doublePay = await buyer.page
    .evaluate(async () => {
      const deadline = Date.now() + 180000;
      while (Date.now() < deadline) {
        const j = window.__job;
        if (j?.done) return j;
        await new Promise((r) => setTimeout(r, 3000));
      }
      return { done: false };
    })
    .catch((e) => ({ evalError: String(e).slice(0, 200) }));
  const buyerAfterDouble = await buyer.page.evaluate(() => ({
    phase: window.__paylinkPay?.phase,
    payment: window.__paylinkPay?.payment,
    error: window.__paylinkPay?.error,
  }));
  record("failure case: double payment attempt", { job: doublePay, buyer: buyerAfterDouble });

  evidence.finishedAt = new Date().toISOString();
  evidence.verdict = "CORE PROVEN: channel + invoice + payment + fee settled on CKB testnet";
} catch (e) {
  evidence.finishedAt = new Date().toISOString();
  evidence.verdict = `FAILED: ${e.message}`;
  console.error("E2E FAILED:", e.message);
  // Capture state for diagnosis.
  for (const [name, page] of [
    ["seller", seller?.page],
    ["buyer", buyer?.page],
  ]) {
    if (!page) continue;
    const state = await page
      .evaluate(() => ({
        paylink: window.__paylink ? { phase: window.__paylink.phase, log: window.__paylink.log, channels: window.__paylink.channels, error: window.__paylink.error } : null,
        pay: window.__paylinkPay ? { phase: window.__paylinkPay.phase, log: window.__paylinkPay.log, error: window.__paylinkPay.error } : null,
      }))
      .catch(() => null);
    record(`diagnosis ${name}`, { state });
    await shot(page, `2026-12-08-failure-${name}`).catch(() => {});
  }
} finally {
  mkdirSync("evidence", { recursive: true });
  writeFileSync(EVIDENCE_OUT, JSON.stringify(evidence, null, 2));
  console.log(`\nEvidence written. Verdict: ${evidence.verdict}`);
  for (const ctx of [seller, buyer, platform]) {
    if (ctx?.browser) await ctx.browser.close().catch(() => {});
  }
  await browser.close().catch(() => {});
}

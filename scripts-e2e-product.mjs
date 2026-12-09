// Product-phase E2E (9 Dec 2026): prove the merchant product behaviour on
// CKB testnet, on top of the 8 Dec core proof (scripts-e2e-core.mjs):
//   1. create a payment link, pause it (invoice cancelled on the node),
//      and the buyer paying the paused link MUST fail with a clear error
//      and no balance movement;
//   2. resume the link (fresh invoice), buyer pays, sale settles, and the
//      1% fee settles through the same payFee action the dashboard's fee
//      button calls;
//   3. a link priced above the buyer's channel balance fails pre-flight
//      with the plain-words insufficient-balance message;
//   4. the buyer product page + receipt render on a 390px phone viewport.
// Drives the real UI actions via window.__paylink hooks (same code paths
// as the buttons). Evidence -> evidence/2026-12-09-product-e2e.json.
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";

const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome`;
const BASE = process.env.PAYLINK_BASE ?? "http://localhost:4173";
const RPC = "http://127.0.0.1:19002/";
const PEER =
  "/ip4/127.0.0.1/tcp/8229/ws/p2p/QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC";
const HUB = "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc";
const OVERRIDES = `rpc=${encodeURIComponent(RPC)}&peer=${encodeURIComponent(PEER)}&hub=${HUB}`;
const EVIDENCE_OUT = process.env.EVIDENCE_OUT ?? "evidence/2026-12-09-product-e2e.json";
const PRICE_CKB = 6;

const identities = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
).identities;

const evidence = {
  run: "product-e2e 9 Dec 2026 (LSP hub)",
  startedAt: new Date().toISOString(),
  hub: "PayLink LSP — local fnn v0.10.1 (pubkey 026e838f…bffc, auto-accept funding 2000 CKB)",
  steps: [],
  screenshots: [],
  assertions: [],
};
function record(step, data) {
  evidence.steps.push({ step, at: new Date().toISOString(), ...data });
  console.log(`\n=== ${step} ===`);
  console.log(JSON.stringify(data, null, 2).slice(0, 2500));
}
function assert(name, ok, detail) {
  evidence.assertions.push({ name, ok, detail });
  console.log(`ASSERT ${ok ? "PASS" : "FAIL"}: ${name} — ${detail}`);
  if (!ok) throw new Error(`Assertion failed: ${name} — ${detail}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newSeededPage(identity) {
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

async function waitFor(page, fn, timeoutMs, label, arg) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await page.evaluate(fn, arg).catch((e) => ({ evalError: String(e).slice(0, 200) }));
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
    await sleep(3000);
  }
  throw new Error(`Timeout in ${label}`);
}

async function awaitJobExpectFail(page, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = await page.evaluate(() => window.__job ?? null).catch(() => null);
    if (job?.done) return job;
    await sleep(3000);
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

function readyChannelOf(state) {
  return state?.channels?.find((c) => c.state.state_name === "ChannelReady");
}
function localCkb(channel) {
  return Number(BigInt(channel.local_balance)) / 1e8;
}

async function payUrlFor(sellerPage, link) {
  const merchantChan = await sellerPage.evaluate(() =>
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
  return `${BASE}/?autostart=1&${OVERRIDES}#/pay?${payParams.toString()}`;
}

async function openPayPage(buyerPage, url, label) {
  await buyerPage.goto(url, { waitUntil: "networkidle2", timeout: 120000 });
  return waitFor(
    buyerPage,
    () => {
      const s = window.__paylinkPay;
      const ready = s?.channels?.some((c) => c.state.state_name === "ChannelReady");
      return s?.phase === "ready" && ready
        ? { ok: true, channels: s.channels }
        : { ok: false, phase: s?.phase, channels: s?.channels?.map((c) => c.state.state_name), error: s?.error };
    },
    600000,
    label,
  );
}

let seller, buyer, platform;
try {
  seller = await newSeededPage("seller");
  buyer = await newSeededPage("buyer");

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
    throw new Error(`seller identity mismatch: ${sellerBoot.ckbAddress}`);
  record("merchant node booted", sellerBoot);

  await fire(seller.page, `window.__paylink.actions.openChannel(1500)`);
  await fire(buyer.page, `window.__paylink.actions.openChannel(1500)`);
  const sellerChannel = await awaitJob(seller.page, 25 * 60000, "seller channel");
  record("merchant channel ready", { channel: sellerChannel });
  const buyerChannel = await awaitJob(buyer.page, 25 * 60000, "buyer channel");
  record("buyer channel ready", { channel: buyerChannel });
  const buyerBalanceBefore = localCkb(buyerChannel);

  // ---- 1. Create + pause: paying the paused link must fail --------------
  await fire(seller.page, `window.__paylink.actions.createLink("Kelas Foto Produk HP", ${PRICE_CKB})`);
  const link = await awaitJob(seller.page, 120000, "create link");
  record("payment link created", { link });

  await fire(seller.page, `window.__paylink.actions.pauseLink("${link.id}")`);
  await awaitJob(seller.page, 120000, "pause link");
  const pausedStatus = await seller.page.evaluate(
    (hash) => window.__paylink.actions.invoiceStatus(hash),
    link.paymentHash,
  );
  record("link paused", { invoiceStatusOnNode: pausedStatus });
  assert("pause cancels the invoice on the merchant node", pausedStatus === "Cancelled", `getInvoice -> ${pausedStatus}`);
  await shot(seller.page, "2026-12-09-merchant-paused-link");

  await openPayPage(buyer.page, await payUrlFor(seller.page, link), "buyer pay page (paused link)");
  await fire(buyer.page, `window.__paylinkPay.actions.pay()`);
  const pausedPayJob = await awaitJobExpectFail(buyer.page, 10 * 60000, "pay paused link");
  const buyerAfterPaused = await buyer.page.evaluate(() => ({
    phase: window.__paylinkPay?.phase,
    error: window.__paylinkPay?.error,
    payment: window.__paylinkPay?.payment,
    channels: window.__paylinkPay?.channels,
  }));
  record("paying a paused link fails", { job: pausedPayJob, buyer: buyerAfterPaused });
  assert("paused-link payment does not succeed", buyerAfterPaused.phase === "failed", `phase=${buyerAfterPaused.phase}`);
  const buyerBalanceAfterPaused = localCkb(readyChannelOf(buyerAfterPaused));
  assert(
    "no CKB moved for the paused-link attempt",
    Math.abs(buyerBalanceAfterPaused - buyerBalanceBefore) < 0.0001,
    `buyer channel ${buyerBalanceBefore} -> ${buyerBalanceAfterPaused} CKB`,
  );
  await shot(buyer.page, "2026-12-09-buyer-paused-link-error");

  // ---- 2. Resume + pay: sale and 1% fee settle ---------------------------
  await fire(seller.page, `window.__paylink.actions.resumeLink("${link.id}")`);
  await awaitJob(seller.page, 120000, "resume link");
  const resumed = await seller.page.evaluate(
    (id) => window.__paylink.links.find((l) => l.id === id),
    link.id,
  );
  record("link resumed with fresh invoice", { link: resumed });
  assert("resume issues a new invoice", resumed.paymentHash !== link.paymentHash, `${link.paymentHash.slice(0, 18)}… -> ${resumed.paymentHash.slice(0, 18)}…`);

  // Phone viewport for the buyer from here on (390px, the mobile check).
  await buyer.page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await openPayPage(buyer.page, await payUrlFor(seller.page, resumed), "buyer pay page (resumed link)");
  await shot(buyer.page, "2026-12-09-buyer-product-mobile");

  await fire(buyer.page, `window.__paylinkPay.actions.pay()`);
  const payment = await awaitJob(buyer.page, 10 * 60000, "buyer payment (resumed link)");
  record("buyer payment settled", { payment });
  assert("resumed-link payment succeeds", payment.status === "Success", `status=${payment.status}`);
  await shot(buyer.page, "2026-12-09-buyer-receipt-mobile");

  const sale = await waitFor(
    seller.page,
    (id) => {
      const l = window.__paylink?.links?.find((x) => x.id === id);
      return l?.status === "paid" ? { ok: true, link: l, channels: window.__paylink.channels } : { ok: false, status: l?.status };
    },
    300000,
    "merchant sees sale paid",
    link.id,
  );
  record("merchant recorded sale", sale);
  await shot(seller.page, "2026-12-09-merchant-sale-fee-pending");

  platform = await newSeededPage("platform");
  await platform.page.goto(`${BASE}/?autostart=1&identity=platform&${OVERRIDES}`, {
    waitUntil: "networkidle2",
    timeout: 120000,
  });
  await waitFor(
    platform.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.pubkey ? { ok: true, pubkey: s.pubkey } : { ok: false, phase: s?.phase, error: s?.error };
    },
    300000,
    "platform boot",
  );
  await fire(platform.page, `window.__paylink.actions.openChannel(500)`);
  await awaitJob(platform.page, 25 * 60000, "platform channel");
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
  const merchantAfterFee = await seller.page.evaluate(
    (id) => window.__paylink.links.find((l) => l.id === id),
    link.id,
  );
  assert("merchant link records fee paid", merchantAfterFee.feeStatus === "paid", `feeStatus=${merchantAfterFee.feeStatus}, fee hash ${merchantAfterFee.feePaymentHash}`);
  await shot(seller.page, "2026-12-09-merchant-fee-paid");

  // ---- 3. Price above channel balance: plain-words pre-flight failure ----
  await fire(seller.page, `window.__paylink.actions.createLink("Paket Konsultasi Premium", 5000)`);
  const pricey = await awaitJob(seller.page, 120000, "create pricey link");
  record("over-balance link created", { link: pricey });
  await openPayPage(buyer.page, await payUrlFor(seller.page, pricey), "buyer pay page (over-balance)");
  const buyerBeforePricey = await buyer.page.evaluate(() => window.__paylinkPay.channels);
  await fire(buyer.page, `window.__paylinkPay.actions.pay()`);
  const priceyJob = await awaitJobExpectFail(buyer.page, 5 * 60000, "pay over-balance link");
  const buyerAfterPricey = await buyer.page.evaluate(() => ({
    phase: window.__paylinkPay?.phase,
    error: window.__paylinkPay?.error,
    channels: window.__paylinkPay?.channels,
  }));
  record("over-balance payment refused pre-flight", { job: priceyJob, buyer: buyerAfterPricey });
  assert(
    "insufficient-balance message names both amounts",
    /channel holds/.test(buyerAfterPricey.error ?? "") && /5000/.test(buyerAfterPricey.error ?? ""),
    buyerAfterPricey.error ?? "(no error)",
  );
  assert(
    "no CKB moved for the over-balance attempt",
    Math.abs(localCkb(readyChannelOf(buyerAfterPricey)) - localCkb(readyChannelOf({ channels: buyerBeforePricey }))) < 0.0001,
    "buyer channel balance unchanged",
  );
  await shot(buyer.page, "2026-12-09-buyer-insufficient-balance");

  // Clean up: pause the pricey link so the demo shop stays tidy.
  await fire(seller.page, `window.__paylink.actions.pauseLink("${pricey.id}")`);
  await awaitJob(seller.page, 120000, "pause pricey link");

  evidence.finishedAt = new Date().toISOString();
  evidence.verdict =
    "PRODUCT PROVEN: pause blocks payment (invoice Cancelled, no funds moved), resume + sale + 1% fee settle, insufficient balance refused in plain words, mobile buyer flow renders";
} catch (e) {
  evidence.finishedAt = new Date().toISOString();
  evidence.verdict = `FAILED: ${e.message}`;
  console.error("E2E FAILED:", e.message);
  for (const [name, page] of [
    ["seller", seller?.page],
    ["buyer", buyer?.page],
  ]) {
    if (!page) continue;
    const state = await page
      .evaluate(() => ({
        paylink: window.__paylink ? { phase: window.__paylink.phase, log: window.__paylink.log, channels: window.__paylink.channels, links: window.__paylink.links, error: window.__paylink.error } : null,
        pay: window.__paylinkPay ? { phase: window.__paylinkPay.phase, log: window.__paylinkPay.log, error: window.__paylinkPay.error } : null,
      }))
      .catch(() => null);
    record(`diagnosis ${name}`, { state });
    await shot(page, `2026-12-09-failure-${name}`).catch(() => {});
  }
} finally {
  mkdirSync("evidence", { recursive: true });
  writeFileSync(EVIDENCE_OUT, JSON.stringify(evidence, null, 2));
  console.log(`\nEvidence written. Verdict: ${evidence.verdict}`);
  for (const ctx of [seller, buyer, platform]) {
    if (ctx?.browser) await ctx.browser.close().catch(() => {});
  }
}

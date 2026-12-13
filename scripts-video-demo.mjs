// Demo video recorder (8 Dec 2026): records the REAL Fiber PayLink flow
// on CKB testnet through the actual UI — merchant creates a payment link,
// buyer pays it over Fiber via the PayLink LSP, the sale settles, and the
// 1% platform fee settles. Frames come from CDP screencast per role
// window; captions are injected as on-page overlays so judges always know
// whose screen they see and what is happening. Assembly: ffmpeg (separate
// step). Evidence: demo/video-evidence.json.
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";

const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome`;
const BASE = process.env.PAYLINK_BASE ?? "http://localhost:4173";
const RPC = "http://127.0.0.1:19002/";
const PEER = "/ip4/127.0.0.1/tcp/8229/ws/p2p/QmSoMVNCeUUVGbV4ExcweFJbsE8NfZo265FtDNNFFW1YFC";
const HUB = "026e838fdb7904a5ed6d3e84fc3b29b67c095b7b5c0ace25370187edf32e19bffc";
const HOSTED = !BASE.includes("localhost");
const OVERRIDES = HOSTED ? "" : `rpc=${encodeURIComponent(RPC)}&peer=${encodeURIComponent(PEER)}&hub=${HUB}`;
const FRAMES_ROOT = "/tmp/paylink-video-frames";
const PRODUCT = "Sesi Mentoring Bisnis Online";
const PRICE = 8;
const FEE = 0.08;

const identities = JSON.parse(
  readFileSync(`${process.env.HOME}/workspace/frantic-and-agents/fiber-test-identities.json`, "utf8"),
).identities;

const evidence = {
  run: `demo video recording 13 Dec 2026 (${HOSTED ? "hosted public URL" : "local"}, LSP hub, real UI clicks)`, base: BASE,
  startedAt: new Date().toISOString(),
  product: PRODUCT,
  priceCkb: PRICE,
  feeCkb: FEE,
  segments: [],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(msg) {
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);
}

async function newSeededPage(identity) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    userDataDir: `.e2e-profiles/${HOSTED ? "hosted-" : ""}${identity}`,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--window-size=1280,800", ...(HOSTED ? ["--proxy-server=http://127.0.0.1:18080", "--ignore-certificate-errors"] : [])],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.25 });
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
  page.on("pageerror", (e) => log(`[${identity} pageerror] ${e.message.slice(0, 200)}`));
  return { browser, page };
}

async function waitFor(page, fn, timeoutMs, label, arg) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await page.evaluate(fn, arg).catch((e) => ({ evalError: String(e).slice(0, 200) }));
    if (last?.ok) return last;
    await sleep(2000);
  }
  throw new Error(`Timeout waiting for ${label}: ${JSON.stringify(last).slice(0, 500)}`);
}

// ---- screencast segment recorder -------------------------------------------
class Recorder {
  constructor(page, name) {
    this.page = page;
    this.name = name;
    this.dir = `${FRAMES_ROOT}/${name}`;
    this.frames = []; // {file, ts}
    this.session = null;
    this.t0 = 0;
  }
  async start() {
    mkdirSync(this.dir, { recursive: true });
    this.session = await this.page.createCDPSession();
    this.t0 = Date.now();
    this.session.on("Page.screencastFrame", async (ev) => {
      const idx = this.frames.length;
      const file = `f${String(idx).padStart(6, "0")}.jpg`;
      writeFileSync(`${this.dir}/${file}`, Buffer.from(ev.data, "base64"));
      this.frames.push({ file, ts: (Date.now() - this.t0) / 1000 });
      await this.session.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
    });
    await this.session.send("Page.startScreencast", {
      format: "jpeg",
      quality: 88,
      maxWidth: 1600,
      maxHeight: 1000,
      everyNthFrame: 1,
    });
    log(`recording segment ${this.name}`);
  }
  async stop(tailHoldSec = 2) {
    await sleep(tailHoldSec * 1000);
    await this.session.send("Page.stopScreencast").catch(() => {});
    await sleep(300);
    // Build ffmpeg concat list with per-frame durations.
    const lines = [];
    for (let i = 0; i < this.frames.length; i++) {
      const cur = this.frames[i];
      const next = this.frames[i + 1];
      const dur = next ? Math.max(0.04, next.ts - cur.ts) : tailHoldSec;
      lines.push(`file '${cur.file}'`);
      lines.push(`duration ${dur.toFixed(3)}`);
    }
    if (this.frames.length) lines.push(`file '${this.frames[this.frames.length - 1].file}'`);
    writeFileSync(`${this.dir}/concat.txt`, lines.join("\n"));
    const total = this.frames.length ? this.frames[this.frames.length - 1].ts + tailHoldSec : 0;
    evidence.segments.push({ name: this.name, frames: this.frames.length, durationSec: total });
    log(`segment ${this.name}: ${this.frames.length} frames, ~${total.toFixed(1)}s`);
    return total;
  }
}

// ---- caption overlay ---------------------------------------------------------
async function installOverlay(page, role) {
  await page.evaluate((role) => {
    const old = document.getElementById("demo-overlay");
    if (old) old.remove();
    const style = document.createElement("style");
    style.textContent = `
      #demo-role { position: fixed; top: 14px; right: 14px; z-index: 99999; pointer-events: none;
        background: #0b3d2e; color: #fff; font: 700 15px/1.2 system-ui, sans-serif;
        padding: 7px 14px; border-radius: 999px; letter-spacing: .04em; box-shadow: 0 2px 10px rgba(0,0,0,.35); }
      #demo-caption { position: fixed; left: 0; right: 0; bottom: 0; z-index: 99999; pointer-events: none;
        background: rgba(8, 20, 16, .92); color: #fff; font: 600 21px/1.35 system-ui, sans-serif;
        padding: 14px 26px 16px; text-align: center; }
      #demo-caption .step { color: #7ee2b8; font-weight: 800; margin-right: 10px; }
      #demo-highlight { outline: 4px solid #ffb020 !important; outline-offset: 3px; border-radius: 6px; }
    `;
    document.head.appendChild(style);
    const badge = document.createElement("div");
    badge.id = "demo-role";
    badge.textContent = role;
    document.body.appendChild(badge);
    const cap = document.createElement("div");
    cap.id = "demo-caption";
    cap.innerHTML = "";
    document.body.appendChild(cap);
  }, role);
}
async function caption(page, step, text) {
  await page.evaluate(
    (step, text) => {
      const cap = document.getElementById("demo-caption");
      if (cap) cap.innerHTML = `<span class="step">${step}</span>${text}`;
    },
    step,
    text,
  );
  log(`caption ${step} ${text}`);
}
async function highlight(page, selectorFn, arg) {
  await page.evaluate(
    (fnSrc, arg) => {
      document.querySelectorAll("#demo-highlight").forEach((e) => e.removeAttribute("id"));
      const el = eval(fnSrc)(arg);
      if (el) {
        el.id = "demo-highlight";
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    },
    selectorFn.toString(),
    arg,
  );
  await sleep(700);
}
async function clearHighlight(page) {
  await page.evaluate(() => document.querySelectorAll("#demo-highlight").forEach((e) => e.removeAttribute("id")));
}

// Click a button by its visible text (real UI click).
async function clickButtonByText(page, text) {
  const handle = await page.evaluateHandle((text) => {
    const btns = [...document.querySelectorAll("button")];
    return btns.find((b) => b.textContent.trim().startsWith(text)) ?? null;
  }, text);
  const el = handle.asElement();
  if (!el) throw new Error(`button not found: ${text}`);
  await el.scrollIntoViewIfNeeded().catch(() => {});
  await sleep(400);
  await el.click();
  log(`clicked "${text}"`);
}

async function typeInto(page, finderFn, value, arg) {
  const handle = await page.evaluateHandle(finderFn, arg);
  const el = handle.asElement();
  if (!el) throw new Error("input not found");
  await el.scrollIntoViewIfNeeded().catch(() => {});
  await el.click();
  await sleep(250);
  // Robust clear for React controlled inputs: select all + delete, verify.
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await sleep(200);
  await el.type(value, { delay: 60 });
  await sleep(300);
  const actual = await el.evaluate((n) => n.value);
  if (actual !== value) {
    // Fallback: native setter + input event (React picks it up).
    await el.evaluate((n, v) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(n, v);
      n.dispatchEvent(new Event("input", { bubbles: true }));
      n.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    await sleep(300);
    const after = await el.evaluate((n) => n.value);
    if (after !== value) throw new Error(`typeInto failed: wanted "${value}", got "${after}"`);
  }
  log(`typed "${value}"`);
}

rmSync(FRAMES_ROOT, { recursive: true, force: true });
mkdirSync(FRAMES_ROOT, { recursive: true });

let seller, buyer, platform;
try {
  // ---- Pre-boot all three nodes (setup, not recorded) ---------------------
  seller = await newSeededPage("seller");
  buyer = await newSeededPage("buyer");
  platform = await newSeededPage("platform");

  await seller.page.goto(`${BASE}/?autostart=1&${OVERRIDES}`, { waitUntil: "networkidle2", timeout: 120000 });
  await buyer.page.goto(`${BASE}/?autostart=1&identity=buyer&${OVERRIDES}`, { waitUntil: "networkidle2", timeout: 120000 });
  await platform.page.goto(`${BASE}/?autostart=1&identity=platform&${OVERRIDES}`, { waitUntil: "networkidle2", timeout: 120000 });

  for (const [name, ctx] of [["seller", seller], ["buyer", buyer], ["platform", platform]]) {
    await waitFor(ctx.page, () => window.__paylink?.phase === "running" ? { ok: true } : { ok: false, phase: window.__paylink?.phase }, 300000, `${name} node running`);
    await ctx.page.evaluate((funding) => { window.__chanJob = window.__paylink.actions.openChannel(funding).then(() => "ready").catch((e) => String(e?.message ?? e)); }, name === "platform" ? 500 : 1500);
    const boot = await waitFor(
      ctx.page,
      () => {
        const s = window.__paylink;
        const ready = s?.channels?.some((c) => c.state.state_name === "ChannelReady");
        return s?.phase === "running" && ready
          ? { ok: true, channels: s.channels.map((c) => ({ id: c.channel_id, local: c.local_balance, remote: c.remote_balance })) }
          : { ok: false, phase: s?.phase, error: s?.error };
      },
      600000,
      `${name} boot + channel ready`,
    );
    log(`${name} ready: ${JSON.stringify(boot.channels)}`);
    evidence[`${name}ChannelsBefore`] = boot.channels;
  }

  // Merchant shop name for the video.
  await seller.page.evaluate(() => {
    localStorage.setItem("fiber-paylink:merchant:name", "Mas Boy Store");
  });
  await seller.page.reload({ waitUntil: "networkidle2", timeout: 120000 });
  await waitFor(
    seller.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.channels?.some((c) => c.state.state_name === "ChannelReady")
        ? { ok: true }
        : { ok: false, phase: s?.phase };
    },
    600000,
    "seller reboot after rename",
  );

  // Clean failed-take artifacts: cancel any active unsold link, keep only
  // genuinely paid sales in the dashboard history. Also settle any sale
  // whose 1% fee is still pending (take 1 left one) against the platform's
  // matching active fee invoice, so the books are clean before take 2.
  await seller.page.evaluate(async () => {
    const links = window.__paylink?.links ?? [];
    for (const l of links) {
      if (l.status === "active") await window.__paylink.actions.pauseLink(l.id).catch(() => {});
    }
  });
  const pendingFee = await seller.page.evaluate(() =>
    (window.__paylink?.links ?? []).filter((l) => l.status === "paid" && l.feeStatus === "pending").map((l) => l.id),
  );
  if (pendingFee.length) {
    const feeInvoice = await platform.page.evaluate(() => {
      const l = (window.__paylink?.links ?? []).find((x) => x.status === "active" && x.item.includes("fee"));
      return l ? { id: l.id, invoice: l.invoice } : null;
    });
    if (!feeInvoice) throw new Error("pending fee but no active platform fee invoice");
    for (const id of pendingFee) {
      await seller.page.evaluate(
        (id, invoice) => {
          window.__feeJob = { done: false, ok: false, error: null };
          window.__paylink.actions
            .payFee(id, invoice)
            .then(() => (window.__feeJob = { done: true, ok: true, error: null }))
            .catch((e) => (window.__feeJob = { done: true, ok: false, error: String(e?.message ?? e) }));
        },
        id,
        feeInvoice.invoice,
      );
      await waitFor(
        seller.page,
        (id) => {
          const l = window.__paylink?.links?.find((x) => x.id === id);
          return l?.feeStatus === "paid" ? { ok: true, feeHash: l.feePaymentHash } : { ok: false, feeStatus: l?.feeStatus, job: window.__feeJob };
        },
        600000,
        `settle pending fee for ${id}`,
        id,
      );
      log(`settled pending fee for link ${id}`);
    }
    evidence.take1FeeSettled = { linkIds: pendingFee, feeInvoiceId: feeInvoice.id };
  }
  await seller.page.evaluate(() => {
    const kept = (window.__paylink?.links ?? []).filter((l) => l.status === "paid");
    localStorage.setItem("fiber-paylink:merchant:links", JSON.stringify(kept));
  });
  await seller.page.reload({ waitUntil: "networkidle2", timeout: 120000 });
  await waitFor(
    seller.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.channels?.some((c) => c.state.state_name === "ChannelReady")
        ? { ok: true, links: s.links.map((l) => `${l.item}:${l.status}`) }
        : { ok: false, phase: s?.phase };
    },
    600000,
    "seller reboot after cleanup",
  );
  log("seller dashboard cleaned (paid sales kept)");

  // Platform window labels itself as the platform, not the shop.
  await platform.page.evaluate(() => {
    localStorage.setItem("fiber-paylink:merchant:name", "PayLink Platform");
  });
  await platform.page.reload({ waitUntil: "networkidle2", timeout: 120000 });
  await waitFor(
    platform.page,
    () => {
      const s = window.__paylink;
      return s?.phase === "running" && s.channels?.some((c) => c.state.state_name === "ChannelReady")
        ? { ok: true }
        : { ok: false, phase: s?.phase };
    },
    600000,
    "platform reboot after rename",
  );

  // ---- Segment 1: merchant creates the link --------------------------------
  await installOverlay(seller.page, "MERCHANT — Mas Boy Store");
  const rec1 = new Recorder(seller.page, "01-merchant-create");
  await rec1.start();
  await caption(seller.page, "Step 1 of 5", "Merchant dashboard — shop node running, payment channel ready");
  await seller.page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(5000);
  await highlight(seller.page, () => [...document.querySelectorAll("p")].find((p) => p.textContent.includes("ChannelReady")));
  await sleep(2500);
  await clearHighlight(seller.page);

  await caption(seller.page, "Step 2 of 5", "Merchant creates a payment link — product name and price");
  await typeInto(
    seller.page,
    () => document.querySelectorAll("section.card input")[1],
    PRODUCT,
  );
  await typeInto(seller.page, () => document.querySelectorAll("section.card input")[2], String(PRICE));
  await highlight(seller.page, () => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Create link"));
  await sleep(1200);
  await clickButtonByText(seller.page, "Create link");
  await clearHighlight(seller.page);

  const linkRow = await waitFor(
    seller.page,
    (product) => {
      const rows = [...document.querySelectorAll(".link-row")];
      const row = rows.find((r) => r.textContent.includes(product));
      const input = row?.querySelector("input[readonly]");
      return row && input?.value ? { ok: true, url: input.value, text: row.textContent.slice(0, 200) } : { ok: false };
    },
    120000,
    "link row appears",
    PRODUCT,
  );
  const uiPayUrl = linkRow.url;
  // VM harness only: the shared link intentionally carries production
  // endpoints; locally we add the relay/LSP endpoint overrides in the
  // search part (same invoice, same link — routing plumbing only).
  const hashPart = uiPayUrl.slice(uiPayUrl.indexOf("#"));
  const payUrl = HOSTED ? `${BASE}/#/pay?autostart=1&${hashPart.slice(hashPart.indexOf("?") + 1)}` : `${BASE}/?autostart=1&${OVERRIDES}${hashPart}`;
  log(`pay URL: ${payUrl.slice(0, 160)}…`);
  const linkMeta = await seller.page.evaluate((product) => {
    const l = window.__paylink.links.find((x) => x.item === product);
    return l ? { id: l.id, paymentHash: l.paymentHash, invoice: l.invoice } : null;
  }, PRODUCT);
  evidence.link = linkMeta;
  evidence.payUrl = uiPayUrl;

  await caption(seller.page, "Step 2 of 5", "Link ready — share it anywhere. Buyers need no account and no install");
  await highlight(seller.page, (product) => [...document.querySelectorAll(".link-row")].find((r) => r.textContent.includes(product)), PRODUCT);
  await sleep(6000);
  await clearHighlight(seller.page);
  await rec1.stop(2.5);

  // ---- Segment 2: buyer pays ------------------------------------------------
  await buyer.page.goto(payUrl, { waitUntil: "networkidle2", timeout: 120000 });
  await waitFor(buyer.page, () => window.__paylinkPay?.phase ? { ok: true } : { ok: false }, 300000, "buyer pay node phase");
  await buyer.page.evaluate(() => { window.__chanJob = window.__paylinkPay.actions.openChannel(1500).then(() => "ready").catch((e) => String(e?.message ?? e)); });
  await waitFor(
    buyer.page,
    () => {
      const s = window.__paylinkPay;
      const ready = s?.channels?.some((c) => c.state.state_name === "ChannelReady");
      return s?.phase === "ready" && ready ? { ok: true } : { ok: false, phase: s?.phase, error: s?.error };
    },
    600000,
    "buyer pay page ready",
  );
  await installOverlay(buyer.page, "BUYER — opens the payment link");
  const rec2 = new Recorder(buyer.page, "02-buyer-pay");
  await rec2.start();
  await caption(buyer.page, "Step 3 of 5", "Buyer opens the link — product and price up front, this page is the wallet");
  await buyer.page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(5500);
  await highlight(buyer.page, () => document.querySelector("section.card.product"));
  await sleep(2500);
  await clearHighlight(buyer.page);
  await caption(buyer.page, "Step 3 of 5", "One tap to pay over Fiber Network");
  await highlight(buyer.page, () => [...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith("Pay ")));
  await sleep(1200);
  await clickButtonByText(buyer.page, `Pay ${PRICE} CKB`);
  await clearHighlight(buyer.page);
  await caption(buyer.page, "Step 3 of 5", "Paying over Fiber — buyer → PayLink LSP → merchant");
  const paid = await waitFor(
    buyer.page,
    () => {
      const s = window.__paylinkPay;
      return s?.phase === "paid" && s.payment
        ? { ok: true, payment: s.payment, channels: s.channels }
        : { ok: false, phase: s?.phase, error: s?.error };
    },
    600000,
    "buyer payment settles",
  );
  evidence.payment = paid.payment;
  evidence.buyerChannelsAfter = paid.channels;
  log(`payment settled: ${JSON.stringify(paid.payment).slice(0, 300)}`);
  await caption(buyer.page, "Step 3 of 5", "Paid ✓ — settled over Fiber on CKB testnet, receipt shows the payment hash");
  await highlight(buyer.page, () => document.querySelector(".receipt"));
  await sleep(8000);
  await clearHighlight(buyer.page);
  await rec2.stop(2.5);

  // ---- Segment 3: merchant sees the sale ------------------------------------
  await installOverlay(seller.page, "MERCHANT — Mas Boy Store");
  const rec3 = new Recorder(seller.page, "03-merchant-sale");
  await rec3.start();
  await caption(seller.page, "Step 4 of 5", "Merchant dashboard — the sale settles and the link flips to paid");
  await seller.page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  const sale = await waitFor(
    seller.page,
    (product) => {
      const l = window.__paylink?.links?.find((x) => x.item === product);
      return l?.status === "paid" ? { ok: true, link: l, channels: window.__paylink.channels } : { ok: false, status: l?.status };
    },
    300000,
    "merchant sees sale paid",
    PRODUCT,
  );
  evidence.sale = sale.link;
  evidence.sellerChannelsAfterSale = sale.channels;
  await highlight(seller.page, (product) => [...document.querySelectorAll(".link-row")].find((r) => r.textContent.includes(product)), PRODUCT);
  await sleep(6000);
  await caption(seller.page, "Step 4 of 5", `Sale settled — ${PRICE} CKB received in the merchant channel`);
  await highlight(seller.page, () => [...document.querySelectorAll("p")].find((p) => p.textContent.includes("ChannelReady")));
  await sleep(6000);
  await clearHighlight(seller.page);
  await rec3.stop(2.5);

  // ---- Segment 4: 1% platform fee settles -----------------------------------
  await installOverlay(platform.page, "PLATFORM — PayLink fee node");
  const rec4a = new Recorder(platform.page, "04a-platform-fee-link");
  await rec4a.start();
  await caption(platform.page, "Step 5 of 5", "After each sale, the 1% platform fee settles over Fiber");
  await platform.page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(4000);
  const platformLinkIdsBefore = await platform.page.evaluate(() =>
    (window.__paylink?.links ?? []).map((l) => l.id),
  );
  await typeInto(platform.page, () => document.querySelectorAll("section.card input")[1], "PayLink platform fee 1%");
  await typeInto(platform.page, () => document.querySelectorAll("section.card input")[2], String(FEE));
  await clickButtonByText(platform.page, "Create link");
  const feeMeta = await waitFor(
    platform.page,
    (beforeIds) => {
      const l = (window.__paylink?.links ?? []).find((x) => !beforeIds.includes(x.id) && x.invoice);
      return l ? { ok: true, id: l.id, invoice: l.invoice, paymentHash: l.paymentHash } : { ok: false };
    },
    120000,
    "new fee invoice created",
    platformLinkIdsBefore,
  );
  evidence.feeInvoice = feeMeta;
  await sleep(3500);
  await rec4a.stop(2);

  // Merchant pays the fee (product action; fee invoice issued by platform).
  await seller.page.evaluate(
    (id, invoice) => {
      window.__feeJob = { done: false, ok: false, error: null };
      window.__paylink.actions
        .payFee(id, invoice)
        .then(() => (window.__feeJob = { done: true, ok: true, error: null }))
        .catch((e) => (window.__feeJob = { done: true, ok: false, error: String(e?.message ?? e) }));
    },
    linkMeta.id,
    feeMeta.invoice,
  );
  const feeDone = await waitFor(
    seller.page,
    (id) => {
      const l = window.__paylink?.links?.find((x) => x.id === id);
      return l?.feeStatus === "paid" && l.feePaymentHash
        ? { ok: true, link: l, channels: window.__paylink.channels }
        : { ok: false, feeStatus: l?.feeStatus, job: window.__feeJob };
    },
    600000,
    "fee payment settles on the new sale",
    linkMeta.id,
  );
  const feePlatformSide = await waitFor(
    platform.page,
    (id) => {
      const l = window.__paylink?.links?.find((x) => x.id === id);
      return l?.status === "paid" ? { ok: true, link: l, channels: window.__paylink.channels } : { ok: false, status: l?.status };
    },
    300000,
    "platform sees fee paid",
    feeMeta.id,
  );
  evidence.feePlatformSide = feePlatformSide.link;
  evidence.fee = feeDone.link;
  evidence.sellerChannelsAfterFee = feeDone.channels;
  log(`fee settled: ${JSON.stringify(feeDone.link).slice(0, 300)}`);

  await installOverlay(seller.page, "MERCHANT — Mas Boy Store");
  const rec4b = new Recorder(seller.page, "04b-merchant-fee-paid");
  await rec4b.start();
  await caption(seller.page, "Step 5 of 5", "Fee paid — merchant keeps 99%, platform earns 1% per sale");
  await highlight(seller.page, (product) => [...document.querySelectorAll(".link-row")].find((r) => r.textContent.includes(product)), PRODUCT);
  await sleep(7000);
  await clearHighlight(seller.page);
  await rec4b.stop(2.5);

  const platformAfter = await platform.page.evaluate(() => ({
    links: window.__paylink.links,
    channels: window.__paylink.channels,
  }));
  evidence.platformAfter = platformAfter;

  evidence.finishedAt = new Date().toISOString();
  evidence.verdict = "RECORDED: real UI flow settled on CKB testnet (sale + 1% fee)";
} catch (e) {
  evidence.finishedAt = new Date().toISOString();
  evidence.verdict = `FAILED: ${e.message}`;
  console.error("VIDEO RECORD FAILED:", e.message);
  for (const [name, ctx] of [["seller", seller], ["buyer", buyer], ["platform", platform]]) {
    if (!ctx?.page) continue;
    const state = await ctx.page
      .evaluate(() => ({
        paylink: window.__paylink ? { phase: window.__paylink.phase, error: window.__paylink.error, log: window.__paylink.log?.slice(-8) } : null,
        pay: window.__paylinkPay ? { phase: window.__paylinkPay.phase, error: window.__paylinkPay.error, log: window.__paylinkPay.log?.slice(-8) } : null,
      }))
      .catch(() => null);
    log(`diagnosis ${name}: ${JSON.stringify(state).slice(0, 600)}`);
    await ctx.page.screenshot({ path: `${FRAMES_ROOT}/failure-${name}.png` }).catch(() => {});
  }
} finally {
  mkdirSync("demo", { recursive: true });
  writeFileSync("demo/video-evidence.json", JSON.stringify(evidence, null, 2));
  console.log(`\nEvidence written. Verdict: ${evidence.verdict}`);
  for (const ctx of [seller, buyer, platform]) {
    if (ctx?.browser) await ctx.browser.close().catch(() => {});
  }
}

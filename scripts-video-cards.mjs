// Renders title + closing cards for the demo video. Closing card carries
// the real hashes from demo/video-evidence.json so judges can verify the
// settlement on the Pudge explorer.
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome`;
const CARDS = "/tmp/paylink-cards";
mkdirSync(CARDS, { recursive: true });

const evidence = JSON.parse(readFileSync("demo/video-evidence.json", "utf8"));
if (!evidence.payment?.payment_hash) throw new Error("evidence has no payment hash — recording incomplete");

const payHash = evidence.payment.payment_hash;
const feeHash = evidence.fee?.feePaymentHash ?? evidence.feeInvoice?.paymentHash;
const merchantFundingTx = evidence.sellerChannelsAfterSale?.[0]?.channel_outpoint?.slice(0,66) ?? "see docs/EVIDENCE-MANIFEST.md";
const buyerFundingTx = evidence.buyerChannelsAfter?.[0]?.channel_outpoint?.slice(0,66) ?? "see docs/EVIDENCE-MANIFEST.md";

const closingHtml = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { width:1600px; height:1000px; background: linear-gradient(135deg, #07231a 0%, #0b3d2e 55%, #0e5c44 100%);
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color:#fff;
    display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:70px 90px; }
  h1 { font-size:64px; font-weight:900; margin-bottom:8px; }
  h1 .accent { color:#7ee2b8; }
  .sub { font-size:29px; font-weight:600; color:#d9f5e8; line-height:1.4; max-width:1200px; }
  .proofbox { margin-top:36px; background:rgba(0,0,0,.35); border:1px solid rgba(255,255,255,.3);
    border-radius:16px; padding:26px 34px; text-align:left; font-size:21px; line-height:1.65; max-width:1350px; }
  .proofbox .label { color:#7ee2b8; font-weight:800; }
  .proofbox code { font-family: ui-monospace, Menlo, monospace; font-size:19px; color:#fff; word-break:break-all; }
  .foot { margin-top:34px; font-size:24px; color:#bfe9d6; line-height:1.5; }
  .foot strong { color:#fff; }
</style></head><body>
  <h1>Settled for real — <span class="accent">verify it yourself</span></h1>
  <div class="sub">The sale and the 1% fee in this video settled over Fiber on CKB testnet.</div>
  <div class="proofbox">
    <div><span class="label">Sale payment hash</span><br><code>${payHash}</code></div>
    <div style="margin-top:14px"><span class="label">1% fee payment hash</span><br><code>${feeHash}</code></div>
    <div style="margin-top:14px"><span class="label">Channel funding txs (Pudge explorer)</span><br>
      merchant <code>${merchantFundingTx}</code><br>
      buyer&nbsp;&nbsp;&nbsp;&nbsp; <code>${buyerFundingTx}</code></div>
  </div>
  <div class="foot">Try it: <strong>fiber-paylink.vercel.app</strong> · Repo: <strong>github.com/masboyalexandria/fiber-paylink</strong> · Explorer: <strong>pudge.explorer.nervos.org</strong> — payment links for small merchants, 1% per sale.<br>
  Architecture note: payments route through the PayLink LSP (the product's liquidity backend) — the public testnet hub holds zero inbound liquidity, proven and documented in the repo.</div>
</body></html>`;
const titleHtml = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:1600px;height:1000px;background:linear-gradient(135deg,#07231a,#0e5c44);font-family:system-ui,sans-serif;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:80px}h1{font-size:84px;font-weight:900}h1 span{color:#7ee2b8}p{font-size:34px;margin-top:24px;line-height:1.45;color:#d9f5e8}</style></head><body><h1>Fiber <span>PayLink</span></h1><p>Sell anything with a payment link.<br>Real Fiber payments on CKB testnet — recorded live at fiber-paylink.vercel.app</p></body></html>`;
writeFileSync(`${CARDS}/title-card.html`, titleHtml);
writeFileSync(`${CARDS}/closing-card.html`, closingHtml);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
for (const [html, png] of [
  [`${CARDS}/title-card.html`, `${CARDS}/title-card.png`],
  [`${CARDS}/closing-card.html`, `${CARDS}/closing-card.png`],
]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  await page.goto(`file://${html}`, { waitUntil: "networkidle0" });
  await page.screenshot({ path: png });
  console.log(`rendered ${png}`);
  await page.close();
}
await browser.close();

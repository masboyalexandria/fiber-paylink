// Day 1 headless verification: boot the WASM node in real Chrome,
// read crossOriginIsolated + nodeInfo + listPeers, save evidence JSON.
import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";

const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome`;
const TARGET_URL = process.argv[2] ?? "http://localhost:4173/?autostart=1&identity=seller";
const OUT = process.argv[3] ?? "/tmp/fiber-day1-result.json";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  // All traffic goes to the local relay (scripts-day1-relay.mjs); no proxy.
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
const consoleLog = [];
page.on("console", (m) => consoleLog.push(`[${m.type()}] ${m.text()}`.slice(0, 500)));
page.on("pageerror", (e) => consoleLog.push(`[pageerror] ${e.message}`.slice(0, 500)));
page.on("requestfailed", (r) => consoleLog.push(`[reqfail] ${r.url().slice(0, 140)} ${r.failure()?.errorText}`));
page.on("response", (r) => {
  if (!r.url().includes("localhost:4173")) consoleLog.push(`[resp] ${r.status()} ${r.url().slice(0, 140)}`);
});

await page.goto(TARGET_URL, { waitUntil: "networkidle2", timeout: 120000 });

let result = null;
const deadline = Date.now() + 240000;
while (Date.now() < deadline) {
  result = await page.evaluate(() => window.__fiberDay1 ?? null);
  if (result?.phase === "error") break;
  if (result?.phase === "running" && result?.nodeInfo && (result?.peers?.peers?.length ?? 0) >= 1) {
    break;
  }
  // Nudge a peers refresh through the UI every cycle once running.
  if (result?.phase === "running") {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Refresh"));
      btn?.click();
    });
  }
  await new Promise((r) => setTimeout(r, 5000));
}

await page.screenshot({ path: "/tmp/fiber-day1.png", fullPage: true });
const evidence = { url: TARGET_URL, checkedAt: new Date().toISOString(), result, consoleLog: consoleLog.slice(-40) };
writeFileSync(OUT, JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2).slice(0, 6000));
await browser.close();

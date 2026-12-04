/**
 * Fail-open smoke test: loads the built userscript on ordinary sites and checks
 * that the page still renders and no page errors are introduced.
 *
 * Usage: npm run build && node scripts/smoke-sites.mjs
 */
import { readFile } from "node:fs/promises";

const sites = [
  "https://example.com/",
  "https://news.ycombinator.com/",
  "https://en.wikipedia.org/wiki/Astronomy",
  "https://github.com/",
  "https://intercelestial.com/the-quasar/",
  "https://linegee.net/mbvdd",
];

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const userscript = await readFile(new URL("../dist/adblock-killer.user.js", import.meta.url), "utf8");
const browser = await chromium.launch({ headless: true });
let failed = false;

for (const url of sites) {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  await context.addInitScript({ content: userscript });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  let textLength = 0;
  let adapter = null;
  let events = 0;
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(2500);
    const info = await page.evaluate(() => ({
      textLength: (document.body.innerText || "").length,
      adapter: window.__adblockKiller?.adapter ?? null,
      events: (window.__adblockKiller?.events ?? []).length,
    }));
    textLength = info.textLength;
    adapter = info.adapter;
    events = info.events;
  } catch (error) {
    errors.push(String(error));
  }

  const ok = textLength > 100 && errors.length === 0;
  if (!ok) failed = true;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${url}`);
  console.log(`  adapter: ${adapter}  text: ${textLength}  events: ${events}  errors: ${errors.length}`);
  if (errors.length) console.log(`  ${errors.slice(0, 3).join(" | ")}`);

  await context.close();
}

await browser.close();
process.exit(failed ? 1 : 0);

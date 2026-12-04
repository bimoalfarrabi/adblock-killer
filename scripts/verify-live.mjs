/**
 * Live-site verification for intercelestial.com.
 *
 * Simulates Brave Shields (navigator.brave + blocked ad domains), injects the
 * built userscript at document-start, and checks that the three detection
 * vectors are neutralized:
 *   1. navigator.brave is gone
 *   2. hidden bait elements report a healthy box
 *   3. blocked probe requests resolve with 200
 *
 * Usage:
 *   npm run build
 *   node scripts/verify-live.mjs [url]
 */
import { readFile } from "node:fs/promises";

const url = process.argv[2] ?? "https://intercelestial.com/the-quasar/";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const userscript = await readFile(new URL("../dist/adblock-killer.user.js", import.meta.url), "utf8");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  viewport: { width: 1366, height: 900 },
});

await context.addInitScript(() => {
  try {
    Object.defineProperty(navigator, "brave", {
      value: { isBrave: () => Promise.resolve(true) },
      configurable: true,
    });
  } catch (error) {}
});
await context.addInitScript({ content: userscript });

const blocked = [];
await context.route("**/*", (route) => {
  const requestUrl = route.request().url();
  if (/portalfluently|riskaudioblinked|googlesyndication|doubleclick|adservice|taboola|outbrain|openfpcdn|flushpersist|adsbygoogle/i.test(requestUrl)) {
    blocked.push(requestUrl);
    return route.abort();
  }
  return route.continue();
});

const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(3000);

const result = await page.evaluate(async () => {
  const style = document.createElement("style");
  style.textContent = ".ads-banner{display:none !important}";
  document.head.appendChild(style);

  const bait = document.createElement("div");
  bait.className = "ads-banner";
  bait.style.cssText = "position:absolute;left:-9999px;top:-9999px;width:300px;height:250px;";
  document.body.appendChild(bait);

  const control = document.createElement("div");
  control.className = "ads-banner";
  control.style.cssText = "display:none;position:absolute;left:-9999px;top:-9999px;width:300px;height:250px;";
  document.body.appendChild(control);

  const probe = await fetch("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js")
    .then((response) => ({ ok: response.ok, status: response.status }))
    .catch(() => ({ ok: false, status: 0 }));

  const baitStyle = getComputedStyle(bait);

  return {
    adapter: window.__adblockKiller?.adapter ?? null,
    brave: typeof navigator.brave,
    braveIn: "brave" in navigator,
    bait: {
      offsetHeight: bait.offsetHeight,
      offsetWidth: bait.offsetWidth,
      display: baitStyle.display,
      visibility: baitStyle.visibility,
      rectWidth: Math.round(bait.getBoundingClientRect().width),
    },
    control: {
      offsetHeight: control.offsetHeight,
      display: getComputedStyle(control).display,
    },
    probe,
    events: (window.__adblockKiller?.events ?? []).map((event) => event.type),
    hasWall: /adblock|brave shields/i.test(document.body.innerText || ""),
  };
});

const checks = {
  "navigator.brave is falsy": !result.brave || result.brave === "undefined",
  "bait reports a healthy box": result.bait.offsetHeight > 0 && result.bait.offsetWidth > 0 && result.bait.display !== "none",
  "inline-hidden control stays hidden": result.control.offsetHeight === 0 && result.control.display === "none",
  "probe request is faked": result.probe.ok && result.probe.status === 200,
  "adapter matched": result.adapter === "intercelestial",
};

console.log(`URL: ${url}`);
console.log(`blocked requests: ${blocked.length}`);
console.log(JSON.stringify(result, null, 2));
if (errors.length) console.log("page errors:\n" + errors.slice(0, 5).join("\n"));

let failed = false;
for (const [label, ok] of Object.entries(checks)) {
  if (!ok) failed = true;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${label}`);
}

await browser.close();
process.exit(failed ? 1 : 0);
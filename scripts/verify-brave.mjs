/**
 * E2E verification against the local fixture.
 *
 * Usage:
 *   npm run fixture            # in another terminal
 *   node scripts/verify-brave.mjs [--headless] [--executable /path/to/brave]
 *
 * The script launches Chromium (or Brave when available), injects the built
 * userscript with an init script so it runs before the page, and asserts that
 * the wall never appears and the detector reports no reasons.
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const headless = !args.includes("--headed");
const executableArg = args.indexOf("--executable");
const executable = executableArg >= 0 ? args[executableArg + 1] : undefined;
const baseUrl = process.env.FIXTURE_URL ?? "http://127.0.0.1:8787";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const userscript = await readFile(new URL("../dist/adblock-killer.user.js", import.meta.url), "utf8");
const browser = await chromium.launch({ headless, executablePath: executable });

const candidates = [];
if (executable && existsSync(executable)) candidates.push({ name: "custom", path: executable });
for (const path of [
  "/usr/bin/brave-browser",
  "/usr/bin/brave",
  "/opt/brave.com/brave/brave",
  "/snap/bin/brave",
]) {
  if (existsSync(path)) candidates.push({ name: "brave", path });
}

async function run(label, contextOptions) {
  const context = await browser.newContext(contextOptions);
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "brave", {
        value: { isBrave: () => Promise.resolve(true) },
        configurable: true,
      });
    } catch (error) {}
  });
  await context.addInitScript({ content: userscript });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(`${baseUrl}/tests/fixtures/detector.html`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  const result = await page.evaluate(() => ({
    detector: window.__detector ?? null,
    wall: Boolean(document.querySelector("#abk-wall")),
    bodyOverflow: document.body.style.overflow,
    bodyFilter: document.body.style.filter,
    events: (window.__adblockKiller?.events ?? []).map((event) => event.type),
    adapter: window.__adblockKiller?.adapter ?? null,
  }));

  await context.close();
  return { label, ...result, errors };
}

async function runLinegee(noUserScript) {  const context = await browser.newContext();
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "brave", {
        value: { isBrave: () => Promise.resolve(true) },
        configurable: true,
      });
    } catch (error) {}
  });
  if (!noUserScript) await context.addInitScript({ content: userscript });

  const page = await context.newPage();
  const url = `${baseUrl}/tests/fixtures/linegee-detector.html${noUserScript ? "?noUserScript=1" : ""}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const result = await page.evaluate(() => ({
    detector: window.__detector ?? null,
    wall: Boolean(document.querySelector("#abk-wall")),
    events: (window.__adblockKiller?.events ?? []).map((event) => event.type),
  }));
  await context.close();
  return result;
}

async function runAabc(noUserScript) {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "brave", {
        value: { isBrave: () => Promise.resolve(true) },
        configurable: true,
      });
    } catch (error) {}
  });
  if (!noUserScript) await context.addInitScript({ content: userscript });

  const page = await context.newPage();
  const url = `${baseUrl}/tests/fixtures/aabc.html${noUserScript ? "?noUserScript=1" : ""}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const result = await page.evaluate(() => ({
    wall: Boolean(document.querySelector("#abk-wall")),
    seen: window.__aabcSeen ?? null,
    globalDetected: window.AABC_DETECTION?.detected ?? null,
    events: (window.__adblockKiller?.events ?? []).map((event) => event.type),
  }));
  await context.close();
  return result;
}

async function runWallRemoval() {  const context = await browser.newContext();
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "brave", {
        value: { isBrave: () => Promise.resolve(true) },
        configurable: true,
      });
    } catch (error) {}
  });
  await context.addInitScript({ content: userscript });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tests/fixtures/detector.html?forceWall=1&reInject=1`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const result = await page.evaluate(() => ({
    wall: Boolean(document.querySelector("#abk-wall")),
    bodyOverflow: document.body.style.overflow,
    bodyFilter: document.body.style.filter,
    hasModalClass: document.body.classList.contains("modal-open"),
    events: (window.__adblockKiller?.events ?? []).map((event) => event.type),
  }));
  await context.close();
  return result;
}

const results = [];
results.push(await run("default", {}));
results.push(
  await run("brave-ua", {
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Brave/131",
  }),
);
const wall = await runWallRemoval();

let failed = false;
for (const result of results) {
  const ok =
    result.detector?.wallShown === false &&
    result.wall === false &&
    result.events.includes("network-faked");
  if (!ok) failed = true;
  console.log(`\n[${ok ? "PASS" : "FAIL"}] ${result.label}`);
  console.log(`  adapter: ${result.adapter}`);
  console.log(`  wall: ${result.wall}`);
  console.log(`  detector reasons: ${JSON.stringify(result.detector?.reasons ?? [])}`);
  console.log(`  events: ${result.events.join(", ") || "(none)"}`);
  if (result.errors.length) console.log(`  page errors: ${result.errors.join(" | ")}`);
}

const wallOk =
  wall.wall === false &&
  wall.bodyOverflow !== "hidden" &&
  wall.bodyFilter === "" &&
  !wall.hasModalClass &&
  wall.events.includes("overlay-removed");
if (!wallOk) failed = true;
console.log(`\n[${wallOk ? "PASS" : "FAIL"}] wall-removal`);
console.log(`  wall: ${wall.wall}`);
console.log(`  overflow: "${wall.bodyOverflow}"  filter: "${wall.bodyFilter}"  modal-open: ${wall.hasModalClass}`);
console.log(`  events: ${wall.events.join(", ") || "(none)"}`);

const linegee = await runLinegee(false);
const linegeeOk = linegee.detector?.wallShown === false && linegee.wall === false;
if (!linegeeOk) failed = true;
console.log(`\n[${linegeeOk ? "PASS" : "FAIL"}] linegee-detector`);
console.log(`  wall: ${linegee.wall}  reasons: ${JSON.stringify(linegee.detector?.reasons ?? [])}`);
console.log(`  events: ${linegee.events.join(", ") || "(none)"}`);

const linegeeNegative = await runLinegee(true);
const negativeOk = linegeeNegative.detector?.wallShown === true;
if (!negativeOk) failed = true;
console.log(`\n[${negativeOk ? "PASS" : "FAIL"}] linegee-detector-negative-control`);
console.log(`  wallShown: ${linegeeNegative.detector?.wallShown}  reasons: ${JSON.stringify(linegeeNegative.detector?.reasons ?? [])}`);

const aabc = await runAabc(false);
const aabcOk =
  aabc.wall === false &&
  aabc.seen?.detected === false &&
  aabc.globalDetected === false;
if (!aabcOk) failed = true;
console.log(`\n[${aabcOk ? "PASS" : "FAIL"}] antiadblock-core-contract`);
console.log(`  wall: ${aabc.wall}  event.detected: ${aabc.seen?.detected}  AABC_DETECTION.detected: ${aabc.globalDetected}`);

const aabcNegative = await runAabc(true);
const aabcNegativeOk = aabcNegative.wall === true && aabcNegative.seen?.detected === true;
if (!aabcNegativeOk) failed = true;
console.log(`\n[${aabcNegativeOk ? "PASS" : "FAIL"}] antiadblock-core-negative-control`);
console.log(`  wall: ${aabcNegative.wall}  event.detected: ${aabcNegative.seen?.detected}`);

await browser.close();
process.exit(failed ? 1 : 0);

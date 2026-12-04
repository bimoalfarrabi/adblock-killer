import { readFile } from "node:fs/promises";
import { context } from "esbuild";

const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const meta = pkg.userscript;

const webRequestLine =
  Array.isArray(meta.webRequest) && meta.webRequest.length > 0
    ? `// @webRequest  ${JSON.stringify(meta.webRequest)}\n`
    : "";

const banner = `// ==UserScript==
// @name         ${meta.name}
// @namespace    ${meta.namespace}
// @version      ${pkg.version}
// @description  ${pkg.description}
// @author       ${pkg.author}
// @match        ${meta.match}
// @run-at       ${meta.runAt}
// @grant        ${meta.grant}
${webRequestLine}// @homepageURL  ${pkg.homepage}
// @supportURL   ${pkg.homepage}/issues
// @updateURL    ${pkg.homepage}/raw/main/dist/adblock-killer.user.js
// @downloadURL  ${pkg.homepage}/raw/main/dist/adblock-killer.user.js
// ==/UserScript==
`;

const options = {
  entryPoints: [new URL("../src/index.ts", import.meta.url).pathname],
  bundle: true,
  format: "iife",
  target: ["chrome100", "firefox100"],
  outfile: new URL("../dist/adblock-killer.user.js", import.meta.url).pathname,
  banner: { js: banner },
  legalComments: "none",
  sourcemap: false,
  minify: false,
  define: {
    __ABK_VERSION__: JSON.stringify(pkg.version),
  },
  logLevel: "info",
};

const ctx = await context(options);

if (process.argv.includes("--watch")) {
  await ctx.watch();
  console.log("watching src/ — rebuild on change");
} else {
  await ctx.rebuild();
  await ctx.dispose();
}

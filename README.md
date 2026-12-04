# AdBlock Killer

A Tampermonkey userscript that neutralizes anti-adblock detection and removes
"disable your adblocker" walls. Built for Brave, works in any Chromium-based
browser with Tampermonkey or Violentmonkey.

## The problem

Most anti-adblock walls are not cosmetic. A site ships a detector that checks
one or more of these:

- a bait element (`.ads-banner`, `.sponsor-ad`, ...) hidden by a filter list
- `navigator.brave` / a Brave user-agent string
- a probe request that fails because the ad domain is blocked
- computed styles on a hidden element

Hiding the modal with CSS or a generic "anti-adblock killer" is not enough: the
detector keeps running, the wall is re-injected, and the page stays scroll-locked.
Blocking the ad domains outright makes detection *more* certain.

This userscript attacks the detection layer instead: it runs before the page's
scripts and makes the probes report a healthy page.

## What it does

| Layer | Behavior |
| --- | --- |
| Stealth hooks | Makes bait elements report a non-zero box, overrides `display:none` / `visibility:hidden` for bait elements, and hides `navigator.brave` |
| AABC guard | Blocks the AntiAdBlock Core script, force-opens its shadow root, and rewrites `aabc:detection` / `window.AABC_DETECTION` to `detected: false` |
| Network hooks | Answers adblock probe requests with a synthetic `200`, so a blocked probe does not look blocked |
| DOM guard | Finds adblock walls by text + overlay geometry, removes the container, and restores scroll / blur / pointer-events |
| Adapters | Per-site selectors and probe patterns: `intercelestial.com` and `linegee.net`, plus a generic fallback |

## Install (Brave)

1. Install [Tampermonkey](https://www.tampermonkey.net/) from the Chrome Web Store.
2. Open the Tampermonkey dashboard, choose **Utilities → Import from file**, and
   select `dist/adblock-killer.user.js`.
3. Reload the page. The script runs at `document-start`, so a hard reload is
   recommended the first time.

For development, use **Install from URL** with:

```text
https://raw.githubusercontent.com/bimoalfarrabi/adblock-killer/main/dist/adblock-killer.user.js
```

Tampermonkey checks the `@updateURL` on this URL, so future builds update
automatically.

## Debug panel

Press `Alt+Shift+A` to toggle a panel with the last events: removed overlays,
faked probes and restored page state. The title shows the installed version. The
panel is isolated in a shadow root and never appears inside iframes.

Settings are stored in `localStorage` under `adblock-killer:settings`:

```json
{ "enabled": true, "debug": false, "aggressive": false, "disabledAdapters": [] }
```

## Development

```bash
npm install
npm run build        # dist/adblock-killer.user.js
npm run dev          # rebuild on change
npm test             # unit tests (vitest + jsdom)
npm run typecheck
```

Browser fixture:

```bash
npm run fixture
# http://127.0.0.1:8787/tests/fixtures/detector.html
# http://127.0.0.1:8787/tests/fixtures/detector.html?forceWall=1&reInject=1
```

The fixture simulates a Brave environment: it defines `navigator.brave`, hides
bait elements with a filter-list-like CSS rule, and serves a 404 for the probe
request. In a working build the detector reports no reasons and no wall appears.

## Adding a site adapter

See [docs/writing-adapters.md](docs/writing-adapters.md). Adapters live in
`src/adapters/` and are data-first: selectors, text patterns, probe URL patterns
and bait selectors.

## Limitations

- It does not unblock ads. It only stops anti-adblock detection and walls.
- Sites that render the wall server-side (before any JavaScript runs) need a
  different approach; the DOM guard still removes the overlay once it appears.
- Closed shadow roots and cross-origin iframe walls cannot be inspected. The
  script also runs inside same-origin child frames.
- A site can change its detector at any time. The generic layer covers common
  probes; new vectors belong in an adapter.

## Ethics

Use it on sites you are allowed to browse. It does not bypass paywalls, DRM or
authentication, and it does not download or redistribute paid content.

## License

MIT

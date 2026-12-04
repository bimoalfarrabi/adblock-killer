# Architecture

`adblock-killer` is a Tampermonkey userscript that runs at `document-start` with
`@grant none`, so it shares the page's JavaScript context and can patch globals
before the site's own bundles execute.

## Layers

1. **Adapter resolution** (`src/adapters/`) picks a site profile from the URL.
   Adapters are data-first: selectors, text patterns, probe URL patterns and bait
   selectors. A site-specific `init` hook is available for edge cases.
2. **Stealth hooks** (`src/core/stealth.ts`) neutralize detection probes:
   `navigator.brave`, element size metrics, `getBoundingClientRect`,
   `getComputedStyle` and `checkVisibility`.
3. **Network hooks** (`src/core/network.ts`) synthesize successful responses for
   adblock probe URLs instead of letting a blocked request fail. A failed probe
   is what convinces the page that an adblocker is active.
4. **DOM guard** (`src/core/dom-guard.ts`) watches the document (including open
   shadow roots) for adblock walls, removes them and restores page state.
5. **Debug panel** (`src/ui/panel.ts`) is opt-in and shows the last events.

## Invariants

- **Fail open.** A hook that throws must be bypassed and the original behavior
  restored. The site must never be broken by the userscript.
- **Never hide real content.** The DOM guard only removes nodes that match an
  adblock-wall signature: adblock text plus overlay geometry.
- **No network blocking.** Probe requests are answered with a synthetic success
  so the detector sees "no adblocker"; the response body is empty.
- **Page context only.** No GM_* APIs are required. Settings live in
  `localStorage` under `adblock-killer:settings`.
- **All frames.** `@noframes` is intentionally absent so iframe walls are
  handled by the same code running in the child frame.

## Bait detection

An element is treated as bait when its `id`/`class`/`data-*` attributes match an
ad-like pattern. For those elements only, hidden-state probes report a healthy
non-zero box. Real layout is untouched: the hooks change what JavaScript reads,
not what CSS paints.

## Adding a site adapter

Create `src/adapters/<site>.ts` exporting a `SiteAdapter`, then register it in
`src/adapters/index.ts`. See `docs/writing-adapters.md`.

# Writing a site adapter

An adapter is a `SiteAdapter` object (see `src/core/types.ts`). Start with data;
only add an `init` hook when the site needs custom logic.

```ts
import type { SiteAdapter } from "../core/types";

export const exampleAdapter: SiteAdapter = {
  id: "example",
  label: "Example",
  match: (url) => url.hostname === "example.com" || url.hostname.endsWith(".example.com"),
  overlaySelectors: ["#adblock-wall", ".adblock-modal"],
  overlayTextPatterns: [/adblock detected/i, /disable your blocker/i],
  detectionUrls: [/example\.com\/api\/probe/i, /ads\.example\.net/i],
  baitSelectors: [".ads-banner", ".sponsor-ad"],
};
```

Register it in `src/adapters/index.ts`:

```ts
export const adapters: SiteAdapter[] = [intercelestialAdapter, exampleAdapter, genericAdapter];
```

Order matters: the first adapter whose `match` returns true wins, then
`genericAdapter` is the fallback.

## Field reference

- `overlaySelectors` — selectors that directly identify the wall container.
  The DOM guard removes the element when it also looks like an overlay.
- `overlayTextPatterns` — extra regexes for wall copy. Keep them specific; a
  broad `/disable/i` will remove legitimate settings modals.
- `detectionUrls` — probe URLs. Matching requests are answered with a synthetic
  `200` so the detector sees a successful load. Never add the page's own HTML or
  API endpoints here.
- `baitSelectors` — extra bait class/id names used by the site's detector. They
  are used by the stealth layer for metric faking.
- `init` — optional. Receives `{ adapter, log, report, isBait, restorePageState }`.

## Finding the vectors

1. Open DevTools → Network and reload. Look for third-party scripts and probes.
2. Search the page's scripts for `adblock`, `brave`, `shields`, `blocker`,
   `detect`, `bait` and `offsetHeight`.
3. In the console, inspect `navigator.brave`, `document.querySelectorAll(".ads-banner")`
   and `getComputedStyle` on bait elements.
4. Use the debug panel (`Alt+Shift+A`) to confirm which layer fired.

## Rules

- Keep adapters narrow. A selector that matches a normal modal is a bug.
- Do not block the site's own first-party scripts. Answer probes instead.
- Add a test in `tests/unit/adapters.test.ts` for the URL match and the key
  patterns.
- If the wall is inside an open shadow root, the DOM guard already handles it.
  Closed shadow roots are out of reach.

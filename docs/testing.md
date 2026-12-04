# Testing

## Unit tests

```bash
npm test
```

Vitest with `jsdom`. Tests live in `tests/unit/` and cover bait detection,
stealth hooks, network fakes, the DOM guard and adapter resolution.

## Browser fixture

The fixture is a deterministic page that simulates the detection stack used by
intercelestial.com:

- it defines `navigator.brave` before the userscript runs
- it hides bait elements with a filter-list-like CSS rule
- it requests `/pagead2/adsbygoogle.js`, which the fixture server answers with 404
- if any vector reports "blocked", it injects a wall and locks scrolling

```bash
npm run fixture
```

Then open:

- `http://127.0.0.1:8787/tests/fixtures/detector.html` — stealth test
- `http://127.0.0.1:8787/tests/fixtures/detector.html?forceWall=1&reInject=1` — wall removal and re-injection test

Assertions in a browser:

```js
window.__detector           // { ran, wallShown, reasons }
document.querySelector("#abk-wall")   // must be null
document.body.style.overflow          // must not be "hidden"
window.__adblockKiller?.events        // overlay-removed / network-faked entries
```

## Live site smoke test

1. Load the page with the userscript enabled.
2. Open the debug panel (`Alt+Shift+A`).
3. Confirm `adapter: intercelestial`, at least one `network-faked` or
   `bait-neutralized` event, and no visible wall.
4. Reload twice: the wall must not come back.

## What the tests do not cover

- Closed shadow roots.
- Cross-origin iframe walls.
- Server-rendered walls that never run client-side detection.
- Browser-specific behavior that only appears in Brave with Shields on. Record
  those cases in `docs/recon-intercelestial.md` and add a fixture case.

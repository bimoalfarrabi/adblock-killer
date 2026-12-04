# Brave notes

Brave is the primary target. Shields is an ad/tracker blocker built into the
browser, so the page cannot rely on a normal extension being present. The
detectors we have seen use four signals.

## Signals

1. **`navigator.brave`** — Brave exposes `navigator.brave.isBrave()`, which
   resolves to `true`. This is the cheapest and most reliable Brave check.
2. **User agent** — some bundles also test `/Brave\//i`. Brave normally presents a
   Chrome UA, but custom UA settings and older builds can include `Brave/`.
3. **Bait elements** — a div with a class such as `ads-banner`, `sponsor-ad`,
   `adbanner` or `banner-ad` is inserted off-screen. Shields' filter lists hide
   it, so `offsetHeight === 0` or `getComputedStyle(...).display === "none"`
   means "blocker present".
4. **Probe requests** — a request to an ad or fingerprint endpoint is expected to
   succeed. A network error or a non-2xx response means "blocker present".

Some sites add a fifth: a "control" element hidden with an inline style. If the
page reports that control as visible, the detector concludes the page is lying.

## How the userscript answers

| Signal | Countermeasure |
| --- | --- |
| `navigator.brave` | `stealth.ts` removes or shadows it and makes `isBrave()` resolve false |
| UA | Brave already sends a Chrome UA; no action |
| Bait metrics | `stealth.ts` fakes a 300×250 box for bait elements hidden by a stylesheet, but **not** for elements hidden inline (so the control check passes) |
| Probe requests | `network.ts` returns a synthetic `200` when a probe fails or is blocked |
| Re-injected wall | `dom-guard.ts` watches the DOM and removes the overlay, restoring scroll and filters |

## Manual check in Brave

1. Install Tampermonkey and import `dist/adblock-killer.user.js`.
2. Keep Shields at the default (Standard) setting.
3. Open the site, then press `Alt+Shift+A`.
4. The panel should show `adapter: intercelestial` and at least one
   `network-faked` event.
5. In the console, `navigator.brave` should be `undefined` and
   `getComputedStyle(document.createElement("div")).display` is normal.
6. Reload twice. The wall must not reappear.

If the wall still appears, capture the element in DevTools and add its selector
and copy to `src/adapters/intercelestial.ts`.

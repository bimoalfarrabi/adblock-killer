# Linegee detector recon

Target: `https://linegee.net/`. The site loads an ad/anti-adblock bundle from
`https://d3dq75ilej3qlf.cloudfront.net/?liqdd=1652737` (~271 KB). It is a
different detector from the intercelestial bundle, but the same idea.

## Detection flow

1. **Bait div.** The bundle picks a random class from this exact list:

   ```text
   isAd contentad google_ad googleAdsense googleAd300x250 insertad
   header-ad-wrapper homeAd homeAd2 iframe-ads item-advertising
   leaderAdvert horizontalAd horizontal_ads idGoogleAdsense
   ```

   It appends a div with `innerHTML = "test"`,
   `position: fixed; left: -200px; opacity: 0`, then after 50 ms checks:

   ```js
   display === "none" ||
   visibility === "hidden" ||
   offsetWidth === 0 ||
   offsetHeight === 0
   ```

   It retries five times, then falls back to the image probe.

2. **Image probe.** It creates `new Image()` with an `onerror` / `onload`
   handler and sets:

   ```js
   img.src = "//" + tagDomain + "/popunder.gif";
   ```

   A network error means "adblock present".

3. **Overlay.** When detected, the bundle sets `adblockDetectedType` and its
   serving method shows an overlay / vetoes the ad product. The overlay copy is
   the usual "AdBlock Detected / turn off Brave Shields" family.

## Why the generic build missed it

- The class names are camelCase or lowercase suffixes (`isAd`, `contentad`,
  `googleAdsense`, `homeAd`, `insertad`, `item-advertising`, ...). The generic
  token-boundary regex only matched some of them (`google_ad`,
  `header-ad-wrapper`, `iframe-ads`, `horizontal_ads`).
- The probe is `/popunder.gif`, which was not in the network hook's probe
  patterns, so a blocked image still fired `onerror`.

## Fix

- `src/core/bait.ts` now has the exact class list plus a CamelCase
  `Ad`/`AD` rule, and `createBaitMatcher()` consumes adapter
  `baitSelectors`.
- `src/core/network.ts` treats `/popunder.gif` as a detection probe, so the
  image src setter fakes a `load` instead of letting a blocked image fire
  `onerror`.
- `src/adapters/linegee.ts` documents the site and its bait selectors.

## Verification

`tests/fixtures/linegee-detector.html` reproduces the detector exactly:

- with the userscript: no wall, no reasons, one `network-faked` event
- with `?noUserScript=1`: `bait:leaderAdvert` is detected and the wall appears

`npm run verify:fixture` runs both cases. A live run against linegee.net with
uBlock Origin and a simulated `navigator.brave` reports:

```json
{
  "adapter": "linegee",
  "brave": "undefined",
  "bait": { "h": 250, "w": 300, "display": "block", "visibility": "visible" },
  "hasAdblockText": false,
  "events": ["adapter-matched", "network-faked"]
}
```

## AntiAdBlock Core (`/mbvdd` style wall)

On some linegee pages the wall is not the generic ad-network modal: it is the
**AntiAdBlock Core** product ("Adblocker detected", "HOW TO DISABLE YOUR
ADBLOCKER", "powered by AntiAdBlock Core").

Its documented contract is:

- `window.AABC_DETECTION = { detected, blockerType, path, browser }`
- a `CustomEvent` named `aabc:detection` dispatched on `window`, with the result
  in `event.detail`

The service deliberately returns **no result** to headless / WebDriver browsers,
which is why a headless reproduction shows no wall. The contract is therefore
covered by `tests/fixtures/aabc.html` and a negative control.

`src/core/aabc.ts` installs before page scripts and does three things:

1. rewrites the `aabc:detection` event detail to `detected: false`,
2. keeps `window.AABC_DETECTION.detected` false even when the script writes the
   real result,
3. adds a capture-phase listener as a fallback.

The site handler therefore takes its normal path and never renders the wall.

### Recovery mode notice

AntiAdBlock Core runs in **Recovery mode** by default, and in that mode the
notice is rendered by its own script — the `aabc:detection` event is only sent
in Detection API mode. v0.1.3 therefore adds a second layer:

- cancels `antiadblockcore.com` requests with `@webRequest` and the dynamic
  script hook, including tags that carry `data-aabc-site`,
- force-opens closed shadow roots for the `linegee`, `intercelestial` and
  `antiadblockcore` adapters. The `attachShadow` hook is installed at
  **document-start**, not on DOMContentLoaded, because the notice is created
  before the DOM is ready and would otherwise stay closed,
- scans custom `aabc-*` / `antiadblock-*` hosts and removes them when they look
  like a full-screen overlay,
- as a last resort, removes an **empty** `div`/`section` host that is
  fixed/absolute, has `z-index >= 1000` and covers at least 40% of the viewport
  even when its closed root was created before the hook.

The notice is a closed-shadow-root component, so without the forced-open hook
the DOM guard cannot see it even when the wall is in the top frame.

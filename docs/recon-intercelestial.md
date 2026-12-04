# Intercelestial detector recon

Target: `https://intercelestial.com/`. This is a working note for the
`intercelestial` adapter. It records what has been confirmed from the live
bundle, not what the screenshot suggests.

## Scripts involved

| Script | Role |
| --- | --- |
| `intercelestial.com/h94a3020ca7b/js/vendor~d18b5d763427eaf4_26` (~150 KB) | First-party, obfuscated. Contains the Brave check, bait measurement, wall copy and modal markup. |
| `portalfluently.com/sfp.js` (~38 KB) | FingerprintJS bundle including `domBlockers`, which detects Brave/uBlock/AdBlock by measuring bait elements. |
| `riskaudioblinked.com/96/df/fd/...js` (~77 KB) | Obfuscated ad script with `adblockDetector` and `adblockCounteraction` modules. |

The first-party bundle must be allowed to load. Blocking it outright changes the
page's own behavior; the stealth hooks are meant to neutralize its probes
instead.

## Confirmed detection vectors

1. **Brave API** — the bundle contains `navigator.brave.isBrave` and a
   `/Brave\//i` user-agent fallback. Decoded flags include `braveOnly`,
   `brave_shields`, `blockerType`, `detecting` and `detection`.
2. **Bait metrics** — a div is created and hidden by the filter list, then
   measured with `getComputedStyle` and `offsetHeight`/`offsetWidth`.
   Decoded bait class names: `ads-banner`, `sponsor-ad`, `adbanner`,
   `banner-ad`.
3. **Probe requests** — the third-party scripts report blocker state through
   fingerprint/probe endpoints. A failed request reads as "blocker present".
4. **Control element** — the standard anti-tamper trick: an element hidden with
   an inline style must still read as hidden. The userscript deliberately does
   not fake inline-hidden elements, so this check passes.

## Wall copy (from the screenshot and bundle fragments)

- `AdBlock Detected`
- `We've detected that you're using Brave Shields. Please turn it off to view the content.`
- `I've disabled it`

Decoded bundle fragments match: `AdBlock De` + `ck Detecte`, `Brave Shie` +
`ve Shields`, `modal="true"`, `I've disabl...`.

## Reproduction status

With a Playwright Chromium, `navigator.brave` defined before the userscript and
ad domains aborted, the homepage and article pages did **not** show the wall.
The screenshot page appears to be a download/ad landing flow rather than a
normal article. The adapter therefore targets the confirmed copy and the generic
overlay heuristic rather than a page-specific selector.

Live verification (`npm run verify:live`) confirms that, on
`https://intercelestial.com/the-quasar/`, the userscript neutralizes all three
vectors: `navigator.brave` is falsy, a stylesheet-hidden `.ads-banner` reports
300×250, an inline-hidden control stays hidden, and the probe request resolves
200 with a `network-faked` event.

## Recommended adapter config

```ts
overlayTextPatterns: [
  /adblock\s*detected/i,
  /brave\s*shields?/i,
  /turn\s*(it|them)\s*off/i,
  /i['’]ve\s*disabled/i,
],
overlaySelectors: [
  '[class*="adblock"]',
  '[id*="adblock"]',
  '[class*="adblocker"]',
  '[id*="adblocker"]',
  '[class*="blocker-modal"]',
  '[id*="blocker-modal"]',
  '[class*="adblock-wall"]',
  '[id*="adblock-wall"]',
],
detectionUrls: [
  /portalfluently\.com/i,
  /riskaudioblinked\.com/i,
  /flushpersist\.com/i,
  /openfpcdn\.io/i,
],
baitSelectors: [".ads-banner", ".sponsor-ad", ".adbanner", ".banner-ad"],
```

Do not add the first-party bundle (`/h94a3020ca7b/`, `/sf3d7cbd3949/`) to
`detectionUrls`: it is page UI, not a probe. The network layer should only fake
the third-party probes.

## Unrelated script to leave alone

The HTML contains a Cloudflare/LiteSpeed anti-bot snippet using
`sessionStorage.ll_r` and a POST to `/` with an `hq` field. It is not part of the
adblock wall. Do not intercept it.

## Open questions

- The exact download/ad landing URL from the screenshot. If it is reachable,
  add its container selector to the adapter and a fixture case.
- Whether the wall is also rendered in a cross-origin iframe. If so, the child
  frame is out of reach of the top frame's DOM guard; the userscript does run in
  same-origin frames.
- Whether the bundle re-checks after the "I've disabled it" click. The DOM guard
  removes the wall without clicking, so this only matters for re-injection.

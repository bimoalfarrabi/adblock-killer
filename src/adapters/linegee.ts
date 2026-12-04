import type { SiteAdapter } from "../core/types";

/**
 * linegee.net ships an ad/anti-adblock bundle from
 * `d3dq75ilej3qlf.cloudfront.net` that:
 *   1. creates a div with one of the bait class names below and checks
 *      display/visibility/offsetWidth/offsetHeight,
 *   2. falls back to an image probe at `//<tagDomain>/popunder.gif`.
 *
 * The bait class list is taken verbatim from the detector; several names are
 * camelCase and would not match the generic boundary regex.
 */
export const linegeeAdapter: SiteAdapter = {
  id: "linegee",
  label: "Linegee",
  match: (url: URL): boolean =>
    url.hostname === "linegee.net" || url.hostname.endsWith(".linegee.net"),
  overlayTextPatterns: [
    /adblock\s*detected/i,
    /adblocker\s*detected/i,
    /brave\s*shields?/i,
    /turn\s*(it|them)\s*off/i,
    /i['’]ve\s*disabled/i,
    /how\s*to\s*disable\s*your\s*adblocker/i,
    /powered\s*by\s*antiadblock/i,
    /disable.{0,40}(adblock|blocker|shield)/i,
  ],
  overlaySelectors: [
    '[class*="adblock"]',
    '[id*="adblock"]',
    '[class*="adblocker"]',
    '[id*="adblocker"]',
    '[class*="blocker-modal"]',
    '[id*="blocker-modal"]',
    '[class*="aabc"]',
    '[id*="aabc"]',
    '[class*="antiadblock"]',
    '[id*="antiadblock"]',
  ],
  detectionUrls: [
    /popunder\.gif/i,
    /d3dq75ilej3qlf\.cloudfront\.net/i,
    /fstatic\.netpub\.media/i,
    /hostileconductive\.com/i,
  ],
  forceOpenShadowRoots: true,
  baitSelectors: [
    ".isAd",
    ".contentad",
    ".google_ad",
    ".googleAdsense",
    ".googleAd300x250",
    ".insertad",
    ".header-ad-wrapper",
    ".homeAd",
    ".homeAd2",
    ".iframe-ads",
    ".item-advertising",
    ".leaderAdvert",
    ".horizontalAd",
    ".horizontal_ads",
    ".idGoogleAdsense",
  ],
};

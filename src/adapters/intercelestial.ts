import type { SiteAdapter } from "../core/types";

export const intercelestialAdapter: SiteAdapter = {
  id: "intercelestial",
  label: "Intercelestial",
  match: (url: URL): boolean =>
    url.hostname === "intercelestial.com" || url.hostname.endsWith(".intercelestial.com"),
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
  forceOpenShadowRoots: true,
  baitSelectors: [".ads-banner", ".sponsor-ad", ".adbanner", ".banner-ad"],
};

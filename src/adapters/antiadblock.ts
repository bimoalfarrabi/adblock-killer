import type { SiteAdapter } from "../core/types";

/**
 * AntiAdBlock Core's own script. It is the thing that renders the Recovery
 * notice, so the adapter force-opens its shadow root for the DOM guard.
 */
export const antiadblockAdapter: SiteAdapter = {
  id: "antiadblockcore",
  label: "AntiAdBlock Core",
  match: (url: URL): boolean =>
    url.hostname === "antiadblockcore.com" || url.hostname.endsWith(".antiadblockcore.com"),
  overlayTextPatterns: [
    /adblocker\s*detected/i,
    /how\s*to\s*disable\s*your\s*adblocker/i,
    /powered\s*by\s*antiadblock/i,
  ],
  overlaySelectors: [
    '[class*="aabc"]',
    '[id*="aabc"]',
    '[class*="antiadblock"]',
    '[id*="antiadblock"]',
  ],
  detectionUrls: [/antiadblockcore\.com/i],
  forceOpenShadowRoots: true,
};

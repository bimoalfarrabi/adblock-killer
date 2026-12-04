const BAIT_TOKENS = [
  "ad",
  "ads",
  "advert",
  "advertisement",
  "advertising",
  "adblock",
  "adblocker",
  "ad-banner",
  "adbanner",
  "ads-banner",
  "banner-ad",
  "ad-slot",
  "ad-container",
  "ad-wrapper",
  "ad-unit",
  "ad-zone",
  "ad-placeholder",
  "ad-placement",
  "adsbox",
  "adsbygoogle",
  "dfp",
  "gpt-ad",
  "div-gpt-ad",
  "taboola",
  "outbrain",
  "popunder",
  "honeypot",
  "bait",
  "adguard",
  "abp",
  "sponsor",
  "sponsored",
  "promo",
  "pub_300x250",
  "pub_300x251",
  "ad_rectangle",
  "ad_leaderboard",
] as const;

/** Attributes whose mere presence marks an element as an ad container. */
const BAIT_ATTRIBUTES = ["data-ad", "data-ad-slot", "data-google-query-id"] as const;

/**
 * Exact class names used by the ad/bait detector shipped on linegee.net and
 * other sites on the same platform. Most of these are camelCase or lowercase
 * suffixes, so the boundary regex alone would miss them.
 */
const KNOWN_BAIT_NAMES = new Set([
  "isad",
  "contentad",
  "google_ad",
  "googleadsense",
  "googlead300x250",
  "insertad",
  "header-ad-wrapper",
  "homead",
  "homead2",
  "iframe-ads",
  "item-advertising",
  "leaderadvert",
  "horizontalad",
  "horizontal_ads",
  "idgoogleadsense",
]);

/**
 * CamelCase ad tokens: isAd, homeAd2, googleAd300x250, horizontalAd. "download"
 * and "address" never match because the "Ad" must be uppercase.
 */
const CAMEL_AD_PATTERN = /(?:^|[a-z])(?:Ad|AD)(?:[A-Z0-9]|$)/;

const escapeToken = (token: string): string => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const tokenSource = BAIT_TOKENS.map(escapeToken).join("|");

/**
 * Tokens must sit on non-alphanumeric boundaries so "header", "loading",
 * "download", "address", "shadow" and "public" never match, while
 * "ads-banner", "banner-ad" or "pub_300x250" do.
 */
export const BAIT_PATTERN = new RegExp(
  `(?:^|[^a-z0-9])(?:${tokenSource})(?:$|[^a-z0-9])`,
  "i",
);

/**
 * Cheap negative filter: if none of these substrings occur in the haystack,
 * the full boundary regex cannot match either, so we skip it entirely.
 */
const FAST_PATH_SUBSTRINGS = [
  "ad",
  "sponsor",
  "promo",
  "dfp",
  "gpt",
  "abp",
  "bait",
  "popunder",
  "outbrain",
  "taboola",
  "pub_300",
] as const;

const classNameOf = (element: Element): string => {
  const className: unknown = element.className;
  if (typeof className === "string") return className;
  // SVG elements expose className as an SVGAnimatedString.
  if (className && typeof className === "object" && "baseVal" in className) {
    const baseVal = (className as { baseVal?: unknown }).baseVal;
    if (typeof baseVal === "string") return baseVal;
  }
  return "";
};

const cache = new WeakMap<Element, boolean>();

export function isBaitElement(element: Element): boolean {
  const cached = cache.get(element);
  if (cached !== undefined) return cached;

  let haystack = `${element.id} ${classNameOf(element)}`;
  for (const attribute of BAIT_ATTRIBUTES) {
    if (element.hasAttribute(attribute)) {
      cache.set(element, true);
      return true;
    }
    const value = element.getAttribute(attribute);
    if (value) haystack += ` ${value}`;
  }

  const lower = haystack.toLowerCase();
  let result = false;
  if (FAST_PATH_SUBSTRINGS.some((needle) => lower.includes(needle))) {
    result = BAIT_PATTERN.test(haystack);
  }
  if (!result) {
    const classes = classNameOf(element).split(/\s+/).filter(Boolean);
    if (classes.some((name) => KNOWN_BAIT_NAMES.has(name.toLowerCase()))) {
      result = true;
    } else if (element.id && KNOWN_BAIT_NAMES.has(element.id.toLowerCase())) {
      result = true;
    } else {
      result = CAMEL_AD_PATTERN.test(haystack);
    }
  }

  cache.set(element, result);
  return result;
}

/**
 * Build an adapter-aware matcher. Adapter `baitSelectors` are plain CSS
 * selectors, so a new site can add its detector's class names without touching
 * the core list.
 */
export function createBaitMatcher(extraSelectors: string[] = []): (element: Element) => boolean {
  if (extraSelectors.length === 0) return isBaitElement;
  return (element: Element): boolean => {
    if (isBaitElement(element)) return true;
    for (const selector of extraSelectors) {
      try {
        if (element.matches(selector)) return true;
      } catch {
        // Invalid adapter selector: ignore it.
      }
    }
    return false;
  };
}

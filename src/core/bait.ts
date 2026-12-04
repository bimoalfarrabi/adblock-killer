const BAIT_TOKENS = [
  "ad",
  "ads",
  "advert",
  "advertisement",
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

  cache.set(element, result);
  return result;
}

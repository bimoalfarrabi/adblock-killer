import { describe, expect, it } from "vitest";
import { BAIT_PATTERN, createBaitMatcher, isBaitElement } from "../../src/core/bait";

const el = (attrs: Record<string, string>): HTMLElement => {
  const node = document.createElement("div");
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "id") node.id = value;
    else if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  return node;
};

describe("BAIT_PATTERN", () => {
  it("matches ad-like tokens on boundaries", () => {
    expect(BAIT_PATTERN.test("ads-banner")).toBe(true);
    expect(BAIT_PATTERN.test("sponsor-ad")).toBe(true);
    expect(BAIT_PATTERN.test("adbanner")).toBe(true);
    expect(BAIT_PATTERN.test("banner-ad")).toBe(true);
    expect(BAIT_PATTERN.test("adblock-honeypot")).toBe(true);
    expect(BAIT_PATTERN.test("div-gpt-ad")).toBe(true);
    expect(BAIT_PATTERN.test("pub_300x250")).toBe(true);
    expect(BAIT_PATTERN.test("Ad_Unit")).toBe(true);
  });

  it("does not match innocent words containing token fragments", () => {
    expect(BAIT_PATTERN.test("public")).toBe(false);
    expect(BAIT_PATTERN.test("publish")).toBe(false);
    expect(BAIT_PATTERN.test("download")).toBe(false);
    expect(BAIT_PATTERN.test("address")).toBe(false);
    expect(BAIT_PATTERN.test("shadow")).toBe(false);
    expect(BAIT_PATTERN.test("header")).toBe(false);
    expect(BAIT_PATTERN.test("loading")).toBe(false);
    expect(BAIT_PATTERN.test("avatar-badge")).toBe(false);
  });
});

describe("isBaitElement", () => {
  it("flags bait classes and ids", () => {
    expect(isBaitElement(el({ class: "ads-banner" }))).toBe(true);
    expect(isBaitElement(el({ class: "sponsor-ad inner" }))).toBe(true);
    expect(isBaitElement(el({ id: "adbanner" }))).toBe(true);
    expect(isBaitElement(el({ class: "banner-ad" }))).toBe(true);
    expect(isBaitElement(el({ class: "adblock-honeypot" }))).toBe(true);
    expect(isBaitElement(el({ id: "content", class: "main" }))).toBe(false);
  });

  it("flags bait data attributes by name", () => {
    expect(isBaitElement(el({ "data-ad-slot": "12345" }))).toBe(true);
    expect(isBaitElement(el({ "data-ad": "" }))).toBe(true);
    expect(isBaitElement(el({ "data-google-query-id": "abc" }))).toBe(true);
    expect(isBaitElement(el({ "data-tracking-id": "ad" }))).toBe(false);
  });

  it("is negative for everyday words", () => {
    expect(isBaitElement(el({ class: "public" }))).toBe(false);
    expect(isBaitElement(el({ class: "download-button" }))).toBe(false);
    expect(isBaitElement(el({ id: "address-form" }))).toBe(false);
    expect(isBaitElement(el({ class: "shadow header loading" }))).toBe(false);
  });

  it("flags the linegee detector bait class list", () => {
    const names = [
      "isAd",
      "contentad",
      "google_ad",
      "googleAdsense",
      "googleAd300x250",
      "insertad",
      "header-ad-wrapper",
      "homeAd",
      "homeAd2",
      "iframe-ads",
      "item-advertising",
      "leaderAdvert",
      "horizontalAd",
      "horizontal_ads",
      "idGoogleAdsense",
    ];
    for (const name of names) {
      expect(isBaitElement(el({ class: name })), name).toBe(true);
    }
  });

  it("supports adapter bait selectors", () => {
    const matcher = createBaitMatcher([".linegee-chaff", "#bait-unit"]);
    expect(matcher(el({ class: "linegee-chaff" }))).toBe(true);
    expect(matcher(el({ id: "bait-unit" }))).toBe(true);
    expect(matcher(el({ class: "article" }))).toBe(false);
  });

  it("caches per element in a WeakMap and stays consistent", () => {
    const node = el({ class: "ad-slot" });
    expect(isBaitElement(node)).toBe(true);
    expect(isBaitElement(node)).toBe(true);

    const clean = el({ class: "article" });
    expect(isBaitElement(clean)).toBe(false);
    clean.className = "advert";
    // Cached verdict intentionally does not change after class mutation.
    expect(isBaitElement(clean)).toBe(false);
  });
});

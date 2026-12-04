import { describe, expect, it } from "vitest";
import { adapters, resolveAdapter } from "../../src/adapters";
import { antiadblockAdapter } from "../../src/adapters/antiadblock";
import { genericAdapter } from "../../src/adapters/generic";
import { intercelestialAdapter } from "../../src/adapters/intercelestial";
import { linegeeAdapter } from "../../src/adapters/linegee";

const GENERIC_PROBES = [
  "https://pagead2.googlesyndication.com/getconfig",
  "https://securepubads.g.doubleclick.net/tag/js/gpt.js",
  "https://example.com/pageads/adsbygoogle.js",
  "https://cdn.taboola.com/libtrc/loader.js",
  "https://widgets.outbrain.com/outbrain.js",
  "https://api.fingerprintjs.io/v1",
  "https://openfpcdn.io/fingerprint/v4",
  "https://flushpersist.com/pixel",
];

const INTERCELESTIAL_PROBES = [
  "https://portalfluently.com/track",
  "https://riskaudioblinked.com/ping",
  "https://flushpersist.com/pixel",
  "https://openfpcdn.io/fingerprint/v4",
];

const LINEGEE_PROBES = [
  "https://linegee.net/popunder.gif",
  "https://d3dq75ilej3qlf.cloudfront.net/?liqdd=1652737",
  "https://fstatic.netpub.media/static/x.js",
  "https://hostileconductive.com/x/invoke.js",
];

describe("adapters", () => {
  it("resolves intercelestial.com to the intercelestial adapter", () => {
    expect(resolveAdapter(new URL("https://intercelestial.com/article"))?.id).toBe("intercelestial");
    expect(
      resolveAdapter(new URL("https://www.intercelestial.com/article"))?.id,
    ).toBe("intercelestial");
  });

  it("resolves linegee.net to the linegee adapter", () => {
    expect(resolveAdapter(new URL("https://linegee.net/"))?.id).toBe("linegee");
    expect(resolveAdapter(new URL("https://www.linegee.net/article.html"))?.id).toBe("linegee");
  });

  it("resolves antiadblockcore.com to its own adapter", () => {
    expect(resolveAdapter(new URL("https://antiadblockcore.com/s/demo.js"))?.id).toBe("antiadblockcore");
    expect(antiadblockAdapter.forceOpenShadowRoots).toBe(true);
  });

  it("resolves other sites to the generic adapter", () => {
    expect(resolveAdapter(new URL("https://example.com/article"))?.id).toBe("generic");
    expect(resolveAdapter(new URL("http://example.com/article"))?.id).toBe("generic");
  });

  it("falls back to generic when a site adapter is disabled", () => {
    expect(resolveAdapter(new URL("https://intercelestial.com"), ["intercelestial"])?.id).toBe(
      "generic",
    );
    expect(
      resolveAdapter(new URL("https://intercelestial.com"), ["intercelestial", "generic"]),
    ).toBeNull();
  });

  it("returns null for non-http(s) URLs", () => {
    expect(resolveAdapter(new URL("file:///tmp/page.html"))).toBeNull();
    expect(resolveAdapter(new URL("about:blank"))).toBeNull();
    expect(resolveAdapter(new URL("data:text/html,hi"))).toBeNull();
  });

  it("registers adapters in site-first order", () => {
    expect(adapters.map((adapter) => adapter.id)).toEqual([
      "intercelestial",
      "linegee",
      "antiadblockcore",
      "generic",
    ]);
  });

  it("matches hostnames as specified", () => {
    expect(intercelestialAdapter.match(new URL("https://intercelestial.com/a"))).toBe(true);
    expect(intercelestialAdapter.match(new URL("https://sub.intercelestial.com/a"))).toBe(true);
    expect(intercelestialAdapter.match(new URL("https://notintercelestial.com/a"))).toBe(false);
    expect(intercelestialAdapter.match(new URL("https://example.com/a"))).toBe(false);
    expect(genericAdapter.match(new URL("https://example.com/a"))).toBe(true);
    expect(genericAdapter.match(new URL("file:///tmp/page.html"))).toBe(false);
  });

  it("declares RegExp fields", () => {
    for (const adapter of [genericAdapter, intercelestialAdapter]) {
      for (const pattern of adapter.overlayTextPatterns ?? []) {
        expect(pattern).toBeInstanceOf(RegExp);
      }
      for (const pattern of adapter.detectionUrls ?? []) {
        expect(pattern).toBeInstanceOf(RegExp);
      }
    }
  });

  it("matches the expected probe URLs", () => {
    for (const url of GENERIC_PROBES) {
      expect(
        (genericAdapter.detectionUrls ?? []).some((pattern) => pattern.test(url)),
        `generic probe not matched: ${url}`,
      ).toBe(true);
    }
    for (const url of INTERCELESTIAL_PROBES) {
      expect(
        (intercelestialAdapter.detectionUrls ?? []).some((pattern) => pattern.test(url)),
        `intercelestial probe not matched: ${url}`,
      ).toBe(true);
    }
    for (const url of LINEGEE_PROBES) {
      expect(
        (linegeeAdapter.detectionUrls ?? []).some((pattern) => pattern.test(url)),
        `linegee probe not matched: ${url}`,
      ).toBe(true);
    }
    expect(
      (genericAdapter.detectionUrls ?? []).some((pattern) => pattern.test("https://example.com/x")),
    ).toBe(false);
    // The first-party bundle must load so the site's own UI keeps working; the
    // stealth hooks neutralize its probes instead of faking the bundle itself.
    expect(
      (intercelestialAdapter.detectionUrls ?? []).some((pattern) =>
        pattern.test("https://intercelestial.com/h94a3020ca7b/js/vendor~d18b5d763427eaf4_26"),
      ),
    ).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { installNetworkHooks, isDefaultDetectionUrl } from "../../src/core/network";
import type { NetworkHookOptions } from "../../src/core/network";
import type { GuardEvent, Logger } from "../../src/core/types";

const log: Logger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

const report = vi.fn((_event: GuardEvent): void => undefined);

const baseOptions = (): NetworkHookOptions => ({
  isDetectionUrl: isDefaultDetectionUrl,
  log,
  report,
});

const tick = async (ms = 25): Promise<void> => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
};

const stubFetch = (impl: unknown): void => {
  Object.defineProperty(window, "fetch", {
    value: impl,
    writable: true,
    configurable: true,
    enumerable: true,
  });
};

let uninstall: (() => void) | null = null;

afterEach(() => {
  uninstall?.();
  uninstall = null;
});

describe("isDefaultDetectionUrl", () => {
  it("matches known ad and fingerprinting domains", () => {
    expect(isDefaultDetectionUrl("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js")).toBe(true);
    expect(isDefaultDetectionUrl("https://googleads.g.doubleclick.net/pagead/id")).toBe(true);
    expect(isDefaultDetectionUrl("https://cdn.taboola.com/libtrc/loader.js")).toBe(true);
    expect(isDefaultDetectionUrl("https://www.outbrain.com/nanoWidget")).toBe(true);
    expect(isDefaultDetectionUrl("https://api.fpjs.io/v3/get")).toBe(true);
    expect(isDefaultDetectionUrl("https://x.openfpcdn.io/fingerprintjs/v4/iife.min.js")).toBe(true);
  });

  it("matches detection path and query tokens", () => {
    expect(isDefaultDetectionUrl("https://example.com/static/adblock-detector.js")).toBe(true);
    expect(isDefaultDetectionUrl("https://example.com/api/ad-block/check")).toBe(true);
    expect(isDefaultDetectionUrl("https://example.com/pxf.gif?v=2")).toBe(true);
    expect(isDefaultDetectionUrl("https://example.com/popunder.gif")).toBe(true);
    expect(isDefaultDetectionUrl("https://example.com/honeypot/beacon")).toBe(true);
    expect(isDefaultDetectionUrl("https://example.com/page?detect=1")).toBe(true);
  });

  it("ignores normal pages and the userscript bundle", () => {
    expect(isDefaultDetectionUrl("https://example.com/articles/how-to-bake-bread")).toBe(false);
    expect(isDefaultDetectionUrl("https://example.com/")).toBe(false);
    expect(isDefaultDetectionUrl("https://cdn.example.com/adblock-killer.user.js")).toBe(false);
    expect(isDefaultDetectionUrl("")).toBe(false);
  });
});

describe("installNetworkHooks", () => {
  it("wraps fetch to answer rejected detection probes with a synthetic 200", async () => {
    const original = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) =>
        Promise.reject(new TypeError("Failed to fetch")),
    );
    stubFetch(original);
    uninstall = installNetworkHooks(baseOptions());

    const response = await window.fetch("https://pagead2.googlesyndication.com/pagead/probe");

    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.headers.get("content-type")).toBe("text/plain");
    expect(await response.text()).toBe("");
    expect(original).toHaveBeenCalledTimes(1);
  });

  it("passes non-detection fetches through untouched", async () => {
    const realResponse = new Response("payload", { status: 200 });
    const original = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(realResponse),
    );
    stubFetch(original);
    uninstall = installNetworkHooks(baseOptions());

    const response = await window.fetch("https://example.com/api/data");

    expect(response).toBe(realResponse);
    expect(original).toHaveBeenCalledWith("https://example.com/api/data", undefined);
  });

  it("rewrites a 404 detection response into a 200", async () => {
    const original = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(new Response("missing", { status: 404 })),
    );
    stubFetch(original);
    uninstall = installNetworkHooks(baseOptions());

    const response = await window.fetch("https://googleads.g.doubleclick.net/pagead/probe");

    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
  });

  it("lets non-detection fetch failures propagate", async () => {
    const original = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.reject(new TypeError("offline")),
    );
    stubFetch(original);
    uninstall = installNetworkHooks(baseOptions());

    await expect(window.fetch("https://example.com/api/data")).rejects.toThrow("offline");
  });

  it("fakes XHR success for detection urls without calling the native send", async () => {
    const sendSpy = vi.spyOn(XMLHttpRequest.prototype, "send");
    try {
      uninstall = installNetworkHooks(baseOptions());

      const xhr = new XMLHttpRequest();
      const loaded = vi.fn();
      xhr.onload = loaded;
      xhr.open("GET", "https://pagead2.googlesyndication.com/x");
      xhr.send();
      await tick();

      expect(xhr.readyState).toBe(4);
      expect(xhr.status).toBe(200);
      expect(xhr.statusText).toBe("OK");
      expect(xhr.responseText).toBe("");
      expect(xhr.response).toBe("");
      expect(loaded).toHaveBeenCalledTimes(1);
      expect(sendSpy).not.toHaveBeenCalled();
    } finally {
      sendSpy.mockRestore();
    }
  });

  it("delegates XHR sends for non-detection urls", () => {
    const sendSpy = vi
      .spyOn(XMLHttpRequest.prototype, "send")
      .mockImplementation(() => undefined);
    try {
      uninstall = installNetworkHooks(baseOptions());

      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://example.com/api/data");
      xhr.send();

      expect(sendSpy).toHaveBeenCalledTimes(1);
      expect(xhr.readyState).not.toBe(4);
    } finally {
      sendSpy.mockRestore();
    }
  });

  it("fakes sendBeacon for detection urls and delegates the rest", () => {
    const original = vi.fn((_url: string | URL, _data?: BodyInit | null) => true);
    Object.defineProperty(window.navigator, "sendBeacon", {
      value: original,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    try {
      uninstall = installNetworkHooks(baseOptions());

      const faked = window.navigator.sendBeacon("https://api.fpjs.io/v3/get");
      expect(faked).toBe(true);
      expect(original).not.toHaveBeenCalled();

      const delegated = window.navigator.sendBeacon("https://example.com/collect", "payload");
      expect(delegated).toBe(true);
      expect(original).toHaveBeenCalledTimes(1);
      expect(original).toHaveBeenCalledWith("https://example.com/collect", "payload");
    } finally {
      uninstall?.();
      uninstall = null;
      Reflect.deleteProperty(window.navigator, "sendBeacon");
    }
  });

  it("keeps script src working for normal urls and fakes load for detection urls", async () => {
    uninstall = installNetworkHooks(baseOptions());

    const probe = document.createElement("script");
    const probeLoaded = vi.fn();
    probe.addEventListener("load", probeLoaded);
    probe.src = "https://sfx.fingerprint.com/pxf.gif";
    expect(probe.getAttribute("src")).toBeNull();
    await tick();
    expect(probeLoaded).toHaveBeenCalledTimes(1);

    const normal = document.createElement("script");
    normal.src = "https://example.com/app.js";
    await tick();
    expect(normal.getAttribute("src")).toBe("https://example.com/app.js");
    expect(normal.src).toBe("https://example.com/app.js");
  });

  it("fakes image loads for detection urls without requesting them", async () => {
    uninstall = installNetworkHooks(baseOptions());

    const image = document.createElement("img");
    const loaded = vi.fn();
    image.addEventListener("load", loaded);
    image.src = "https://pagead2.googlesyndication.com/pxf.gif";

    expect(image.getAttribute("src")).toBeNull();
    await tick();
    expect(loaded).toHaveBeenCalledTimes(1);
  });

  it("reports one network-faked event per distinct url", async () => {
    const original = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) =>
        Promise.reject(new TypeError("blocked")),
    );
    stubFetch(original);
    uninstall = installNetworkHooks(baseOptions());

    await window.fetch("https://api.fpjs.io/v3/get");
    await window.fetch("https://api.fpjs.io/v3/get");

    const events = report.mock.calls.map(([event]) => event);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("network-faked");
    expect(events[0]?.detail).toBe("https://api.fpjs.io/v3/get");
    expect(typeof events[0]?.at).toBe("number");
  });

  it("uninstall restores the original window.fetch reference and is idempotent", () => {
    const original = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) => Promise.resolve(new Response("ok")),
    );
    stubFetch(original);
    const uninstallHooks = installNetworkHooks(baseOptions());
    uninstall = uninstallHooks;
    expect(window.fetch).not.toBe(original);

    uninstallHooks();
    uninstall = null;
    uninstallHooks();

    expect(window.fetch).toBe(original);
  });
});

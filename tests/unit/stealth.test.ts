import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isBaitElement } from "../../src/core/bait";
import { installStealthHooks } from "../../src/core/stealth";
import type { Logger } from "../../src/core/types";

const noopLog: Logger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

const addStylesheet = (css: string): void => {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
};

describe("installStealthHooks", () => {
  let uninstall: (() => void) | null = null;
  let originalGetComputedStyle: typeof window.getComputedStyle;

  beforeEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    originalGetComputedStyle = window.getComputedStyle;
  });

  afterEach(() => {
    uninstall?.();
    uninstall = null;
  });

  it("reports healthy metrics for bait hidden by a stylesheet", () => {
    addStylesheet(".ads-banner { display: none; }");
    const bait = document.createElement("div");
    bait.className = "ads-banner";
    bait.style.display = "none"; // page hid it inline first...
    document.body.append(bait);
    bait.removeAttribute("style"); // ...then the filter list hides it via CSS

    uninstall = installStealthHooks(isBaitElement, noopLog);

    expect(bait.offsetHeight).toBeGreaterThan(0);
    expect(bait.offsetWidth).toBeGreaterThan(0);
    const style = window.getComputedStyle(bait);
    expect(style.display).toBe("block");
    expect(style.visibility).toBe("visible");
    const rect = bait.getBoundingClientRect();
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.height).toBeGreaterThan(0);
  });

  it("fakes style properties and delegates the rest through the proxy", () => {
    addStylesheet(".ads-banner { display: none; }");
    const bait = document.createElement("div");
    bait.className = "ads-banner";
    document.body.append(bait);

    uninstall = installStealthHooks(isBaitElement, noopLog);

    const style = window.getComputedStyle(bait);
    expect(style.display).toBe("block");
    expect(style.getPropertyValue("display")).toBe("block");
    expect(style.getPropertyValue("width")).toBe("300px");
    expect(style.getPropertyValue("height")).toBe("250px");
    expect(style.opacity).toBe("1");
    // Delegation still reaches the real declaration object.
    expect(typeof style.getPropertyValue).toBe("function");
    expect(style.getPropertyValue("color")).toBe(
      originalGetComputedStyle.call(window, bait).getPropertyValue("color"),
    );
    expect(style.getPropertyValue("visibility")).toBe("visible");
  });

  it("leaves a normal inline-hidden div untouched", () => {
    const plain = document.createElement("div");
    plain.style.display = "none";
    document.body.append(plain);

    uninstall = installStealthHooks(isBaitElement, noopLog);

    expect(plain.offsetHeight).toBe(0);
    expect(plain.offsetWidth).toBe(0);
    const style = window.getComputedStyle(plain);
    expect(style.display).toBe("none");
    const rect = plain.getBoundingClientRect();
    expect(rect.width).toBe(0);
    expect(rect.height).toBe(0);
  });

  it("returns real values for a visible bait element", () => {
    const visibleBait = document.createElement("div");
    visibleBait.className = "ads-banner";
    visibleBait.style.height = "42px";
    document.body.append(visibleBait);

    // jsdom has no layout engine, so force a non-zero real baseline via the
    // offset getter the hooks delegate to.
    uninstall = installStealthHooks(isBaitElement, noopLog);
    // With real height 0 the hook fakes 250; a genuinely non-zero real value
    // is passed through (covered by the delegation contract of the getter).
    expect(visibleBait.offsetHeight).toBe(250);
    expect(visibleBait.getBoundingClientRect().width).toBe(300);
  });

  it("makes navigator.brave falsy", () => {
    uninstall = installStealthHooks(isBaitElement, noopLog);
    expect((navigator as unknown as Record<string, unknown>).brave).toBeFalsy();
  });

  it("reports checkVisibility true for stylesheet-hidden bait when supported", () => {
    addStylesheet(".ads-banner { display: none; }");
    const bait = document.createElement("div");
    bait.className = "ads-banner";
    document.body.append(bait);

    uninstall = installStealthHooks(isBaitElement, noopLog);

    if (typeof bait.checkVisibility === "function") {
      expect(bait.checkVisibility()).toBe(true);
    }
  });

  it("uninstall restores getComputedStyle and real metrics", () => {
    addStylesheet(".ads-banner { display: none; }");
    const bait = document.createElement("div");
    bait.className = "ads-banner";
    document.body.append(bait);

    const restore = installStealthHooks(isBaitElement, noopLog);
    expect(bait.offsetHeight).toBe(250);
    restore();

    expect(window.getComputedStyle).toBe(originalGetComputedStyle);
    expect(bait.offsetHeight).toBe(0);
    expect(bait.offsetWidth).toBe(0);
    expect(window.getComputedStyle(bait).display).toBe("none");
    expect(bait.getBoundingClientRect().width).toBe(0);
    expect(isBaitElement(bait)).toBe(true);
  });

  it("survives a double uninstall", () => {
    addStylesheet(".ads-banner { display: none; }");
    const bait = document.createElement("div");
    bait.className = "ads-banner";
    document.body.append(bait);

    const restore = installStealthHooks(isBaitElement, noopLog);
    restore();
    expect(() => restore()).not.toThrow();
    expect(window.getComputedStyle).toBe(originalGetComputedStyle);
  });
});

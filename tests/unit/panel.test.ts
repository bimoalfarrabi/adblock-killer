import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GuardEvent, Logger, Settings } from "../../src/core/types";
import { installPanel } from "../../src/ui/panel";

const events: GuardEvent[] = [
  { type: "adapter-matched", detail: "intercelestial", at: Date.parse("2026-01-01T00:00:01Z") },
  { type: "overlay-removed", detail: "div.adblock-wall", at: Date.parse("2026-01-01T00:00:02Z") },
  {
    type: "network-faked",
    detail: "portalfluently.com/probe",
    at: Date.parse("2026-01-01T00:00:03Z"),
  },
  { type: "bait-neutralized", detail: ".ads-banner", at: Date.parse("2026-01-01T00:00:04Z") },
  { type: "style-restored", detail: "overflow", at: Date.parse("2026-01-01T00:00:05Z") },
];

const settings: Settings = { enabled: true, debug: false, aggressive: false, disabledAdapters: [] };
const log: Logger = { debug() {}, info() {}, warn() {}, error() {} };
const options = { getEvents: () => events, settings, log };

const hostSelector = "div[data-adblock-killer='debug-panel']";

function press(code: string, init: Partial<KeyboardEventInit> = {}): void {
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true, ...init }),
  );
}

function currentHost(): HTMLDivElement {
  const host = document.querySelector<HTMLDivElement>(hostSelector);
  if (!host) throw new Error("panel host not found");
  return host;
}

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  press("Escape");
});

describe("debug panel", () => {
  it("installs hidden with a shadow root", () => {
    installPanel(options);
    const host = currentHost();
    expect(host.hidden).toBe(true);
    expect(host.shadowRoot).not.toBeNull();
  });

  it("opens on Alt+Shift+A and renders title, state, counts and events", () => {
    installPanel(options);
    const host = currentHost();
    press("KeyA", { altKey: true, shiftKey: true });
    expect(host.hidden).toBe(false);
    const text = host.shadowRoot?.textContent ?? "";
    expect(text).toContain("AdBlock Killer");
    expect(text).toContain("enabled: on");
    expect(text).toContain("overlay-removed: 1");
    expect(text).toContain("network-faked: 1");
    expect(text).toContain("bait-neutralized: 1");
    expect(text).toContain("style-restored: 1");
    expect(text).toContain("portalfluently.com/probe");
  });

  it("hides on Escape", () => {
    installPanel(options);
    const host = currentHost();
    press("KeyA", { altKey: true, shiftKey: true });
    expect(host.hidden).toBe(false);
    press("Escape");
    expect(host.hidden).toBe(true);
  });

  it("does not throw when installed twice and keeps a single host", () => {
    expect(() => {
      installPanel(options);
      installPanel(options);
    }).not.toThrow();
    expect(document.querySelectorAll(hostSelector)).toHaveLength(1);
  });
});

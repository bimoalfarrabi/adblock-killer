import { describe, expect, it, vi } from "vitest";
import { installAabcGuard } from "../../src/core/aabc";
import type { Logger } from "../../src/core/types";

const log: Logger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

describe("installAabcGuard", () => {
  it("rewrites aabc:detection detail to detected:false", () => {
    const uninstall = installAabcGuard(log);
    const captured: { detail: Record<string, unknown> | null } = { detail: null };
    window.addEventListener(
      "aabc:detection",
      (event) => {
        captured.detail = (event as CustomEvent).detail as Record<string, unknown>;
      },
      { once: true },
    );

    window.dispatchEvent(
      new CustomEvent("aabc:detection", {
        detail: { detected: true, blockerType: "brave", path: "/mbvdd" },
      }),
    );

    expect(captured.detail?.detected).toBe(false);
    expect(captured.detail?.blockerType).toBe(null);
    uninstall();
  });

  it("keeps window.AABC_DETECTION false even when the script writes true", () => {
    const uninstall = installAabcGuard(log);
    (window as unknown as Record<string, unknown>).AABC_DETECTION = {
      detected: true,
      blockerType: "brave",
    };
    const value = (window as unknown as Record<string, unknown>).AABC_DETECTION as Record<string, unknown>;
    expect(value.detected).toBe(false);
    expect(value.blockerType).toBe(null);
    uninstall();
  });

  it("uninstall restores dispatchEvent", () => {
    const original = EventTarget.prototype.dispatchEvent;
    const uninstall = installAabcGuard(log);
    expect(EventTarget.prototype.dispatchEvent).not.toBe(original);
    uninstall();
    expect(EventTarget.prototype.dispatchEvent).toBe(original);
  });
});

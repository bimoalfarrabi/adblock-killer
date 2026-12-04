import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createDomGuard } from "../../src/core/dom-guard";
import { restorePageState } from "../../src/core/style-restore";
import type { GuardEvent, Logger } from "../../src/core/types";

function makeLogger(): Logger {
  return { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

type ReportMock = Mock<(event: GuardEvent) => void>;

function makeOptions(selectors: string[] = []): { report: ReportMock; restore: Mock<() => void>; guard: ReturnType<typeof createDomGuard> } {
  const report: ReportMock = vi.fn<(event: GuardEvent) => void>();
  const restore = vi.fn(restorePageState);
  const guard = createDomGuard({ selectors, textPatterns: [], log: makeLogger(), report, restore });
  return { report, restore, guard };
}

const WALL_HTML = [
  '<div style="position:fixed;inset:0;z-index:9999" id="wall">',
  "<p>AdBlock Detected</p>",
  "<p>Please turn off Brave Shields</p>",
  "<button>I've disabled it</button>",
  "</div>",
].join("");

describe("dom guard", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.documentElement.removeAttribute("style");
    document.body.removeAttribute("style");
    document.body.className = "";
    document.body.style.overflow = "hidden";
    document.body.style.filter = "blur(4px)";
    document.body.classList.add("modal-open");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes a text-matched wall overlay and restores page state", () => {
    document.body.innerHTML = WALL_HTML;
    const { report, restore, guard } = makeOptions();

    const removed = guard.scan();

    expect(removed).toBeGreaterThanOrEqual(1);
    expect(document.getElementById("wall")).toBeNull();
    expect(restore).toHaveBeenCalled();
    const types = report.mock.calls.map(([event]) => event.type);
    expect(types).toContain("overlay-removed");
    expect(types).toContain("style-restored");
  });

  it("restores body overflow and filter after removing the wall", () => {
    document.body.innerHTML = WALL_HTML;
    const { guard } = makeOptions();

    guard.scan();

    expect(document.body.style.overflow).toBe("");
    expect(document.body.style.filter).toBe("");
    expect(document.body.classList.contains("modal-open")).toBe(false);
  });

  it("keeps a cookie banner without adblock text", () => {
    document.body.innerHTML =
      '<div id="consent" style="position:fixed;inset:0;z-index:9999"><p>We use cookies to improve your experience. See our privacy policy.</p><button>Accept all</button></div>';
    const { guard } = makeOptions();

    const removed = guard.scan();

    expect(removed).toBe(0);
    expect(document.getElementById("consent")).not.toBeNull();
  });

  it("keeps a normal modal without adblock text", () => {
    document.body.innerHTML =
      '<div id="modal" style="position:fixed;inset:0;z-index:9999"><p>Session expired</p><button>Close</button></div>';
    const { guard } = makeOptions();

    const removed = guard.scan();

    expect(removed).toBe(0);
    expect(document.getElementById("modal")).not.toBeNull();
  });

  it("removes a wall inside an open shadow root", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML =
      '<div id="shadow-wall" style="position:fixed;inset:0;z-index:9999"><p>Please disable your adblocker to continue</p><button>Continue</button></div>';

    const { guard } = makeOptions();
    guard.start();
    const removed = guard.scan();
    guard.stop();

    expect(removed).toBeGreaterThanOrEqual(1);
    expect(shadow.getElementById("shadow-wall")).toBeNull();
  });

  it("never removes bait elements", () => {
    document.body.innerHTML = `<div data-abk-bait style="position:fixed;inset:0;z-index:9999"><p>Adblock detected. Please disable your adblocker.</p></div>`;
    const { guard } = makeOptions();

    const removed = guard.scan();

    expect(removed).toBe(0);
    expect(document.querySelector("[data-abk-bait]")).not.toBeNull();
  });

  it("stop() disconnects and clears timers without throwing afterwards", () => {
    const { guard } = makeOptions();
    guard.start();

    expect(() => guard.stop()).not.toThrow();
    expect(() => guard.stop()).not.toThrow();
    expect(guard.scan()).toBe(0);

    document.body.innerHTML = WALL_HTML;
    expect(guard.scan()).toBe(0);
  });

  it("reports walls found via adapter selectors", () => {
    document.body.innerHTML =
      '<div id="paywall" class="adb-wall" style="position:fixed;inset:0;z-index:9999"><p>Support us</p></div>';
    const { report, guard } = makeOptions([".adb-wall"]);

    const removed = guard.scan();

    expect(removed).toBe(1);
    expect(document.getElementById("paywall")).toBeNull();
    expect(report.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it("removes an empty fixed host whose closed root predates the hook", () => {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    document.body.appendChild(host);
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = '<div id="hidden-notice">Adblocker detected</div>';
    host.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 800);

    const report: ReportMock = vi.fn<(event: GuardEvent) => void>();
    const restore = vi.fn(restorePageState);
    const guard = createDomGuard({
      selectors: [],
      textPatterns: [],
      forceOpenShadowRoots: true,
      log: makeLogger(),
      report,
      restore,
    });

    // Deliberately no installEarlyHooks()/start(): the root stays closed.
    expect(host.shadowRoot).toBeNull();
    const removed = guard.scan();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(document.body.contains(host)).toBe(false);
    guard.stop();
  });

  it("force-opens a closed shadow root installed before start()", () => {
    const report: ReportMock = vi.fn<(event: GuardEvent) => void>();
    const restore = vi.fn(restorePageState);
    const guard = createDomGuard({
      selectors: [],
      textPatterns: [],
      forceOpenShadowRoots: true,
      log: makeLogger(),
      report,
      restore,
    });
    // Simulates the AABC script creating the notice before DOMContentLoaded.
    guard.installEarlyHooks();

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML =
      '<div id="early-wall" style="position:fixed;inset:0;z-index:9999"><p>Adblocker detected</p><button>I\'ve disabled it</button></div>';

    expect(root.mode).toBe("open");
    const removed = guard.scan();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(root.getElementById("early-wall")).toBeNull();
    guard.stop();
  });

  it("force-opens a closed shadow root and removes a wall inside it", () => {
    const report: ReportMock = vi.fn<(event: GuardEvent) => void>();
    const restore = vi.fn(restorePageState);
    const guard = createDomGuard({
      selectors: [],
      textPatterns: [],
      forceOpenShadowRoots: true,
      log: makeLogger(),
      report,
      restore,
    });
    guard.start();

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML =
      '<div id="shadow-wall" style="position:fixed;inset:0;z-index:9999"><p>Adblocker detected</p><button>I\'ve disabled it</button></div>';

    expect(root.mode).toBe("open");
    const removed = guard.scan();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(root.getElementById("shadow-wall")).toBeNull();
    guard.stop();
  });
});

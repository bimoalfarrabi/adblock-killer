import { resolveAdapter } from "./adapters";
import { installAabcGuard } from "./core/aabc";
import { createBaitMatcher } from "./core/bait";
import { createDomGuard } from "./core/dom-guard";
import { createLogger } from "./core/log";
import { installNetworkHooks, isDefaultDetectionUrl } from "./core/network";
import { loadSettings } from "./core/settings";
import { installStealthHooks } from "./core/stealth";
import { restorePageState } from "./core/style-restore";
import type { GuardEvent, SiteAdapter } from "./core/types";
import { installPanel } from "./ui/panel";

(function bootstrap(): void {
  "use strict";

  const globalWindow = window as unknown as Record<string, unknown>;
  if (globalWindow.__adblockKiller) return;

  const settings = loadSettings();
  if (!settings.enabled) return;

  const log = createLogger(() => settings.debug);
  const events: GuardEvent[] = [];

  const report = (event: GuardEvent): void => {
    events.push(event);
    if (events.length > 100) events.shift();
    log.debug(event.type, event.detail);
  };

  let adapter: SiteAdapter | null = null;
  try {
    adapter = resolveAdapter(new URL(location.href), settings.disabledAdapters);
  } catch (error) {
    log.debug("adapter resolution failed", error);
  }

  if (adapter) {
    report({ type: "adapter-matched", detail: adapter.id, at: Date.now() });
    log.debug("active adapter", adapter.id);
  }

  // Stealth hooks must be installed before any page script executes. The
  // userscript runs at document-start with @grant none, so this is page context.
  const isBait = createBaitMatcher(adapter?.baitSelectors ?? []);
  installAabcGuard(log);
  installStealthHooks(isBait, log);

  const adapterProbeUrls = adapter?.detectionUrls ?? [];
  installNetworkHooks({
    isDetectionUrl: (url) =>
      isDefaultDetectionUrl(url) || adapterProbeUrls.some((pattern) => pattern.test(url)),
    log,
    report,
  });

  const guard = createDomGuard({
    selectors: adapter?.overlaySelectors ?? [],
    textPatterns: adapter?.overlayTextPatterns ?? [],
    aggressive: settings.aggressive,
    forceOpenShadowRoots:
      adapter?.forceOpenShadowRoots ?? /(?:^|\.)aabc\.|antiadblock/i.test(location.hostname),
    log,
    report,
    restore: restorePageState,
  });

  guard.installEarlyHooks();

  const startGuard = (): void => {
    guard.start();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startGuard, { once: true });
  } else {
    startGuard();
  }

  adapter?.init?.({
    adapter,
    log,
    report,
    isBait,
    restorePageState,
  });

  installPanel({ getEvents: () => events, settings, log });

  try {
    globalWindow.__adblockKiller = {
      version: typeof __ABK_VERSION__ === "string" ? __ABK_VERSION__ : "dev",
      adapter: adapter?.id ?? null,
      events,
    };
  } catch {
    // Some pages freeze or proxy window; debugging is best-effort.
  }
})();

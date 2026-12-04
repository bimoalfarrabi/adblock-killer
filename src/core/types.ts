export type GuardEventType =
  | "adapter-matched"
  | "overlay-removed"
  | "style-restored"
  | "bait-neutralized"
  | "network-faked"
  | "error";

export interface GuardEvent {
  type: GuardEventType;
  detail: string;
  at: number;
}

export interface Logger {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

/**
 * Per-site configuration. Adapters are intentionally data-first so a new site
 * can be supported without touching the core hooks.
 */
export interface SiteAdapter {
  id: string;
  label: string;
  match: (url: URL) => boolean;
  /** Selectors that identify an adblock wall container on this site. */
  overlaySelectors?: string[];
  /** Text patterns that identify an adblock wall on this site. */
  overlayTextPatterns?: RegExp[];
  /** URLs used by the site as adblock probes. Responses are synthesized. */
  detectionUrls?: RegExp[];
  /** Additional bait element selectors used by this site's detector. */
  baitSelectors?: string[];
  /**
   * Force closed shadow roots to open so the DOM guard can inspect and remove
   * a wall that hides inside one.
   */
  forceOpenShadowRoots?: boolean;
  /** Runs once after the core hooks are installed. */
  init?: (ctx: AdapterContext) => void;
}

export interface AdapterContext {
  adapter: SiteAdapter;
  log: Logger;
  report: (event: GuardEvent) => void;
  isBait: (element: Element) => boolean;
  restorePageState: () => void;
}

export interface Settings {
  enabled: boolean;
  debug: boolean;
  aggressive: boolean;
  disabledAdapters: string[];
}

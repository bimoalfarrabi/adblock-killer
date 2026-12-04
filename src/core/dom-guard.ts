import type { GuardEvent, Logger } from "./types";

export interface DomGuardOptions {
  selectors: string[];
  textPatterns: RegExp[];
  aggressive?: boolean;
  forceOpenShadowRoots?: boolean;
  log: Logger;
  report: (event: GuardEvent) => void;
  restore: () => void;
}

export interface DomGuard {
  /** Install the attachShadow hook immediately (document-start). */
  installEarlyHooks(): void;
  start(): void;
  stop(): void;
  scan(): number;
}

const MAX_TEXT_LENGTH = 2000;
const MIN_OVERLAY_Z_INDEX = 100;
const MIN_OVERLAY_COVERAGE = 0.15;
const MAX_SHADOW_NODES = 500;
const FAST_RESCAN_INTERVAL = 1000;
const FAST_RESCAN_DURATION = 20_000;
const SLOW_RESCAN_INTERVAL = 5000;
const FALLBACK_THROTTLE_MS = 50;
const TOPMOST_SIZE_TOLERANCE = 1.25;
const BACKDROP_COVERAGE = 0.9;
/**
 * A full document walk (every div/section plus every shadow root) is the
 * expensive part of a scan. Attribute mutations fire constantly on large sites,
 * so cap how often the broad walk runs.
 */
const FULL_SCAN_MIN_GAP_MS = 750;

const WALL_PATTERNS: RegExp[] = [
  /adblock(?:er)?\s*(?:detected|found|enabled|is\s*on|active)/i,
  /ad\s*-?\s*block(?:er)?\s*(?:detected|found|enabled|is\s*on|active)/i,
  /(?:detected|found|noticed).{0,40}(?:ad\s*-?\s*block(?:er)?|brave\s*shields?)/i,
  /brave\s*shields?/i,
  /disable.{0,40}(?:ad\s*-?\s*block(?:er)?|blocker|shields?)/i,
  /turn\s*off.{0,40}(?:ad\s*-?\s*block(?:er)?|blocker|shields?)/i,
  /how\s*to\s*disable\s*your\s*adblocker/i,
  /disable\s*your\s*adblocker/i,
  /powered\s*by\s*antiadblock/i,
  /whitelist.{0,30}(?:us|site)/i,
  /support\s+us.{0,40}(?:disable|whitelist)/i,
];

const ACTION_PATTERN = /disable|disabled|continue|refresh|reload|whitelist/i;
const AGGRESSIVE_PATTERN = /disable|turn\s*off|whitelist/i;
const CONSENT_PATTERN = /cookie|consent|gdpr|privacy policy/i;
const CONSENT_EXEMPTION = /adblock|ad-block|brave shields|antiadblock/i;
const CONTENT_HINT_SELECTOR = "p, span, h1, h2, h3, button, a, img";
const WALL_TAG_SELECTOR =
  'div, section, aside, dialog, [role="dialog"], [aria-modal="true"]';

function matchesAny(text: string, patterns: RegExp[]): boolean {
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) return true;
  }
  return false;
}

function nodeText(node: Node): string {
  try {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    return ((node as Element).textContent ?? "").slice(0, MAX_TEXT_LENGTH);
  } catch {
    return "";
  }
}

function computedStyle(element: Element): CSSStyleDeclaration | null {
  try {
    const view = element.ownerDocument?.defaultView;
    if (!view) return null;
    return view.getComputedStyle(element);
  } catch {
    return null;
  }
}

function rectArea(rect: DOMRect): number {
  return Math.max(0, rect.width) * Math.max(0, rect.height);
}

/**
 * Geometry that bypasses the stealth layer's faked metrics. The stealth hooks
 * touch getBoundingClientRect, not getClientRects, so a wall that also matches a
 * bait class still measures at its real size here.
 */
function realRect(element: Element): DOMRect {
  try {
    const rects = element.getClientRects();
    if (rects.length > 0) return rects[0] as DOMRect;
  } catch {
    // fall through to the normal rect
  }
  try {
    return element.getBoundingClientRect();
  } catch {
    return new DOMRect(0, 0, 0, 0);
  }
}

function viewportArea(view: Window): number {
  const visual = view.visualViewport;
  if (visual) return rectArea(new DOMRect(visual.pageLeft, visual.pageTop, visual.width, visual.height));
  return rectArea(new DOMRect(0, 0, view.innerWidth, view.innerHeight));
}

function isBait(element: Element): boolean {
  try {
    return element.hasAttribute("data-abk-bait");
  } catch {
    return false;
  }
}

function isOverlayLike(element: Element): boolean {
  if (isBait(element)) return false;
  const style = computedStyle(element);
  if (style) {
    const position = style.position;
    const zIndex = Number.parseInt(style.zIndex, 10);
    if ((position === "fixed" || position === "absolute") && Number.isFinite(zIndex) && zIndex >= MIN_OVERLAY_Z_INDEX) {
      return true;
    }
  }
  const view = element.ownerDocument?.defaultView;
  if (view) {
    const total = viewportArea(view);
    if (total > 0 && rectArea(realRect(element)) / total >= MIN_OVERLAY_COVERAGE) {
      return true;
    }
  }
  try {
    for (const action of element.querySelectorAll("button, a, [role='button'], input[type='button'], input[type='submit']")) {
      if (ACTION_PATTERN.test(nodeText(action))) return true;
    }
  } catch {
    // action matching is best-effort
  }
  return false;
}

function isConsentOnly(text: string): boolean {
  return CONSENT_PATTERN.test(text) && !CONSENT_EXEMPTION.test(text);
}

function hasWallText(element: Element, textPatterns: RegExp[]): boolean {
  const text = nodeText(element);
  if (!text) return false;
  if (isConsentOnly(text)) return false;
  return matchesAny(text, WALL_PATTERNS) || matchesAny(text, textPatterns);
}

function isWall(
  element: Element,
  wallSelectors: string[],
  textPatterns: RegExp[],
  aggressive: boolean,
): boolean {
  if (isBait(element)) return false;
  if (wallSelectors.length > 0) {
    try {
      if (element.matches(wallSelectors.join(","))) {
        // A selector match alone is not enough: it must also look like an
        // overlay or carry wall copy. This keeps a broad adapter selector from
        // deleting legitimate UI.
        if (hasWallText(element, textPatterns) || isOverlayLike(element)) return true;
      }
    } catch {
      // invalid adapter selector: fall through to text detection
    }
  }
  if (hasWallText(element, textPatterns) && isOverlayLike(element)) return true;
  if (aggressive) {
    const text = nodeText(element);
    if (
      text.length > 0 &&
      text.length < 800 &&
      !isConsentOnly(text) &&
      AGGRESSIVE_PATTERN.test(text) &&
      isOverlayLike(element)
    ) {
      return true;
    }
  }
  return false;
}

/** Walk up to the top-most fixed/absolute ancestor of similar size. */
function topMostOverlay(element: Element): Element {
  let current = element;
  let area = rectArea(realRect(current));
  const view = element.ownerDocument?.defaultView;
  const viewport = view ? viewportArea(view) : 0;
  let parent: Element | null = current.parentElement;
  while (parent && parent !== document.documentElement) {
    if (isBait(parent)) break;
    const position = computedStyle(parent)?.position;
    if (position === "fixed" || position === "absolute") {
      const parentArea = rectArea(realRect(parent));
      const coversViewport = viewport > 0 && parentArea / viewport >= 0.5;
      if (coversViewport || (parentArea > 0 && area > 0 && parentArea / area <= TOPMOST_SIZE_TOLERANCE)) {
        current = parent;
        area = parentArea;
        parent = parent.parentElement;
        continue;
      }
    }
    break;
  }
  return current;
}

function removeBackdropSiblings(wall: Element): number {
  const parent = wall.parentElement;
  if (!parent) return 0;
  const wallZ = Number.parseInt(computedStyle(wall)?.zIndex ?? "", 10);
  if (!Number.isFinite(wallZ)) return 0;
  const view = wall.ownerDocument?.defaultView;
  const total = view ? viewportArea(view) : 0;
  if (total <= 0) return 0;
  let removed = 0;
  for (const sibling of Array.from(parent.children)) {
    if (!(sibling instanceof Element) || sibling === wall || isBait(sibling)) continue;
    if (sibling.querySelector(CONTENT_HINT_SELECTOR)) continue;
    const style = computedStyle(sibling);
    if (style?.position !== "fixed") continue;
    const siblingZ = Number.parseInt(style.zIndex, 10);
    if (!Number.isFinite(siblingZ) || siblingZ < wallZ) continue;
    if (rectArea(realRect(sibling)) < total * BACKDROP_COVERAGE) continue;
    sibling.remove();
    removed += 1;
  }
  return removed;
}

export function createDomGuard(options: DomGuardOptions): DomGuard {
  const { selectors, textPatterns, aggressive = false, forceOpenShadowRoots = false, log, report, restore } = options;

  const shadowObservers = new Set<MutationObserver>();
  const pendingNodes = new Set<Element>();
  let observer: MutationObserver | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frameHandle: number | ReturnType<typeof setTimeout> | null = null;
  let fullScanPending = false;
  let stopped = false;
  let startedAt = 0;
  let lastBroadWalk = 0;
  let reportedStyleRestore = false;
  let restoreAttachShadow: (() => void) | null = null;
  let earlyHooksInstalled = false;

  const safeReport = (event: GuardEvent): void => {
    try {
      report(event);
    } catch (error) {
      log.debug("report callback failed", error);
    }
  };

  function scheduleRestore(): void {
    try {
      restore();
      if (!reportedStyleRestore) {
        reportedStyleRestore = true;
        safeReport({ type: "style-restored", detail: "page state restored after wall removal", at: Date.now() });
      }
    } catch (error) {
      log.debug("restore failed", error);
    }
  }

  function removeWall(candidate: Element, source: string): number {
    if (!candidate.isConnected || isBait(candidate)) return 0;
    const target = topMostOverlay(candidate);
    if (isBait(target)) return 0;
    const backdrops = removeBackdropSiblings(target);
    const detail = `wall removed (${source}${backdrops > 0 ? ` + ${backdrops} backdrop(s)` : ""})`;
    target.remove();
    safeReport({ type: "overlay-removed", detail, at: Date.now() });
    scheduleRestore();
    return 1;
  }

  function collectCandidates(root: ParentNode, viaSelector: boolean): Element[] {
    const found: Element[] = [];
    if (root instanceof Element) found.push(root);
    try {
      if (viaSelector && selectors.length > 0) {
        found.push(...root.querySelectorAll(selectors.join(",")));
      } else {
        found.push(...root.querySelectorAll(WALL_TAG_SELECTOR));
      }
    } catch {
      // invalid selector or detached root: best-effort
    }
    return found;
  }

  function scanRoot(root: ParentNode, viaSelector: boolean): number {
    let removed = 0;
    for (const candidate of collectCandidates(root, viaSelector)) {
      if (!candidate.isConnected) continue;
      if (!isWall(candidate, selectors, textPatterns, aggressive)) continue;
      removed += removeWall(candidate, viaSelector ? "selector match" : "text match");
    }
    return removed;
  }

  function scanShadowRoots(): number {
    let removed = 0;
    try {
      let inspected = 0;
      for (const host of document.querySelectorAll("*")) {
        if (inspected >= MAX_SHADOW_NODES) break;
        inspected += 1;
        const root = (host as Element).shadowRoot;
        if (!root) continue;
        let wallSeen = false;
        for (const candidate of Array.from(root.querySelectorAll("*"))) {
          if (!candidate.isConnected || !isWall(candidate, selectors, textPatterns, aggressive)) continue;
          removed += removeWall(candidate, "shadow dom");
          wallSeen = true;
          break;
        }
        if (!wallSeen && root.childElementCount > 0 && isWall(root.children[0] as Element, selectors, textPatterns, aggressive)) {
          removed += removeWall(root.children[0] as Element, "shadow dom");
        }
      }
    } catch (error) {
      log.debug("shadow root walk failed", error);
    }
    return removed;
  }

  function scanAabcHosts(): number {
    let removed = 0;
    try {
      for (const element of document.querySelectorAll("*")) {
        const tag = element.tagName.toLowerCase();
        if (!tag.includes("aabc") && !tag.includes("antiadblock")) continue;
        if (!isOverlayLike(element)) continue;
        removed += removeWall(element, "aabc host");
      }
    } catch (error) {
      log.debug("aabc host scan failed", error);
    }
    return removed;
  }

  /**
   * A notice can be created before the attachShadow hook (or with a declarative
   * shadow root), so its closed root stays inaccessible. Its host is still a
   * fixed, high-z, full-screen, empty div. Remove that host as a last resort.
   */
  function scanClosedShadowHosts(): number {
    if (!forceOpenShadowRoots) return 0;
    let removed = 0;
    try {
      const view = document.defaultView;
      const vw = view?.innerWidth ?? 0;
      const vh = view?.innerHeight ?? 0;
      if (vw <= 0 || vh <= 0) return 0;
      const viewport = vw * vh;
      for (const element of document.querySelectorAll("div, section")) {
        try {
          if (element.shadowRoot) continue;
          if (element.childElementCount > 0) continue;
          if ((element.textContent ?? "").trim().length > 0) continue;
          const style = computedStyle(element);
          if (!style) continue;
          if (style.position !== "fixed" && style.position !== "absolute") continue;
          const z = Number.parseInt(style.zIndex, 10);
          if (!Number.isFinite(z) || z < 1000) continue;
          const rect = realRect(element);
          if (rect.width * rect.height < viewport * 0.4) continue;
          element.remove();
          removed += 1;
          safeReport({ type: "overlay-removed", detail: "closed shadow host", at: Date.now() });
          scheduleRestore();
        } catch {
          // best-effort
        }
      }
    } catch (error) {
      log.debug("closed shadow host scan failed", error);
    }
    return removed;
  }

  function scanDocument(): number {
    let removed = 0;
    try {
      removed += scanRoot(document, selectors.length > 0);
      if (Date.now() - lastBroadWalk >= FULL_SCAN_MIN_GAP_MS) {
        lastBroadWalk = Date.now();
        if (removed === 0) removed += scanRoot(document, false);
        removed += scanAabcHosts();
        removed += scanClosedShadowHosts();
        removed += scanShadowRoots();
      }
    } catch (error) {
      log.debug("document scan failed", error);
    }
    return removed;
  }

  function runPendingScan(): void {
    for (const node of pendingNodes) {
      try {
        scanRoot(node, false);
      } catch (error) {
        log.debug("pending node scan failed", error);
      }
    }
    pendingNodes.clear();
  }

  function runScan(): void {
    if (stopped) return;
    try {
      if (fullScanPending) {
        fullScanPending = false;
        pendingNodes.clear();
        scanDocument();
      } else {
        runPendingScan();
      }
    } catch (error) {
      log.debug("scan failed", error);
    }
  }

  function scheduleThrottledScan(full: boolean): void {
    if (stopped) return;
    if (full) fullScanPending = true;
    if (frameHandle !== null) return;
    try {
      if (typeof requestAnimationFrame === "function") {
        frameHandle = requestAnimationFrame(() => {
          frameHandle = null;
          runScan();
        });
      } else {
        frameHandle = setTimeout(() => {
          frameHandle = null;
          runScan();
        }, FALLBACK_THROTTLE_MS);
      }
    } catch (error) {
      log.debug("scan scheduling failed", error);
      frameHandle = null;
    }
  }

  function watchShadowRoot(root: ShadowRoot): void {
    try {
      const shadowObserver = new MutationObserver(() => {
        if (!stopped) scheduleThrottledScan(true);
      });
      shadowObserver.observe(root, { childList: true, subtree: true });
      shadowObservers.add(shadowObserver);
    } catch (error) {
      log.debug("shadow observation failed", error);
    }
  }

  function hookAttachShadow(): void {
    if (restoreAttachShadow) return;
    try {
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, "attachShadow");
      if (!descriptor || typeof descriptor.value !== "function") return;
      const original = descriptor.value;
      const patched: typeof original = function (this: Element, init: ShadowRootInit) {
        const requested = init && init.mode === "closed" && forceOpenShadowRoots
          ? { ...init, mode: "open" as const }
          : init;
        const root = original.call(this, requested);
        if (root && root.mode === "open") watchShadowRoot(root);
        return root;
      };
      Object.defineProperty(Element.prototype, "attachShadow", { ...descriptor, value: patched });
      restoreAttachShadow = () => {
        try {
          Object.defineProperty(Element.prototype, "attachShadow", descriptor);
        } catch {
          // restore is best-effort
        }
      };
    } catch (error) {
      log.debug("attachShadow hook failed", error);
    }
  }

  function handleMutations(mutations: MutationRecord[]): void {
    let hasPending = false;
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            pendingNodes.add(node as Element);
            hasPending = true;
          } else if (node.parentElement) {
            pendingNodes.add(node.parentElement);
            hasPending = true;
          }
        });
      } else if (mutation.type === "attributes") {
        scheduleThrottledScan(true);
      }
    }
    if (hasPending) scheduleThrottledScan(false);
  }

  function tick(): void {
    if (stopped) return;
    try {
      scanDocument();
    } catch (error) {
      log.debug("periodic scan failed", error);
    }
    if (stopped) return;
    const interval = Date.now() - startedAt < FAST_RESCAN_DURATION ? FAST_RESCAN_INTERVAL : SLOW_RESCAN_INTERVAL;
    timer = setTimeout(tick, interval);
  }

  const onPagehide = (): void => {
    stop();
  };

  /**
   * Must run at document-start. The AntiAdBlock Core notice creates a closed
   * shadow root before DOMContentLoaded, so waiting for start() would miss it.
   */
  function installEarlyHooks(): void {
    if (earlyHooksInstalled) return;
    earlyHooksInstalled = true;
    hookAttachShadow();
    try {
      let inspected = 0;
      for (const host of document.querySelectorAll("*")) {
        if (inspected >= MAX_SHADOW_NODES) break;
        inspected += 1;
        const root = (host as Element).shadowRoot;
        if (root && root.mode === "open") watchShadowRoot(root);
      }
    } catch (error) {
      log.debug("initial shadow walk failed", error);
    }
  }

  function start(): void {
    if (stopped) return;
    startedAt = Date.now();
    installEarlyHooks();
    try {
      observer = new MutationObserver((mutations) => {
        if (stopped) return;
        try {
          handleMutations(mutations);
        } catch (error) {
          log.debug("mutation handling failed", error);
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class"],
      });
    } catch (error) {
      log.debug("observer install failed", error);
      observer = null;
    }
    try {
      timer = setTimeout(tick, FAST_RESCAN_INTERVAL);
    } catch (error) {
      log.debug("periodic schedule failed", error);
    }
    try {
      document.addEventListener("pagehide", onPagehide, { once: true });
    } catch {
      // pagehide is optional
    }
    scheduleThrottledScan(true);
  }

  function stop(): void {
    if (stopped) return;
    stopped = true;
    try {
      observer?.disconnect();
    } catch {
      // best-effort
    }
    observer = null;
    for (const shadowObserver of shadowObservers) {
      try {
        shadowObserver.disconnect();
      } catch {
        // best-effort
      }
    }
    shadowObservers.clear();
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (frameHandle !== null) {
      if (typeof frameHandle === "number" && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frameHandle);
      } else {
        clearTimeout(frameHandle as ReturnType<typeof setTimeout>);
      }
      frameHandle = null;
    }
    pendingNodes.clear();
    fullScanPending = false;
    if (restoreAttachShadow) {
      restoreAttachShadow();
      restoreAttachShadow = null;
    }
    try {
      document.removeEventListener("pagehide", onPagehide);
    } catch {
      // best-effort
    }
  }

  return {
    installEarlyHooks,
    start,
    stop,
    scan(): number {
      if (stopped) return 0;
      try {
        pendingNodes.clear();
        fullScanPending = false;
        return scanDocument();
      } catch (error) {
        log.debug("scan() failed", error);
        return 0;
      }
    },
  };
}

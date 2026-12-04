// ==UserScript==
// @name         AdBlock Killer
// @namespace    https://github.com/bimoalfarrabi/adblock-killer
// @version      0.1.5
// @description  Tampermonkey userscript that neutralizes anti-adblock detection and removes adblock walls.
// @author       bimoalfarrabi
// @match        *://*/*
// @run-at       document-start
// @grant        none
// @webRequest  [{"selector":"*://antiadblockcore.com/*","action":"cancel"},{"selector":"*://*.antiadblockcore.com/*","action":"cancel"}]
// @homepageURL  https://github.com/bimoalfarrabi/adblock-killer
// @supportURL   https://github.com/bimoalfarrabi/adblock-killer/issues
// @updateURL    https://github.com/bimoalfarrabi/adblock-killer/raw/main/dist/adblock-killer.user.js
// @downloadURL  https://github.com/bimoalfarrabi/adblock-killer/raw/main/dist/adblock-killer.user.js
// ==/UserScript==

"use strict";
(() => {
  // src/adapters/antiadblock.ts
  var antiadblockAdapter = {
    id: "antiadblockcore",
    label: "AntiAdBlock Core",
    match: (url) => url.hostname === "antiadblockcore.com" || url.hostname.endsWith(".antiadblockcore.com"),
    overlayTextPatterns: [
      /adblocker\s*detected/i,
      /how\s*to\s*disable\s*your\s*adblocker/i,
      /powered\s*by\s*antiadblock/i
    ],
    overlaySelectors: [
      '[class*="aabc"]',
      '[id*="aabc"]',
      '[class*="antiadblock"]',
      '[id*="antiadblock"]'
    ],
    detectionUrls: [/antiadblockcore\.com/i],
    forceOpenShadowRoots: true
  };

  // src/adapters/generic.ts
  var genericAdapter = {
    id: "generic",
    label: "Generic",
    match: (url) => url.protocol === "http:" || url.protocol === "https:",
    overlayTextPatterns: [
      /adblock(?:er)?\s*(?:detected|found|enabled|is\s*on|active)/i,
      /ad\s*-?\s*block(?:er)?\s*(?:detected|found|enabled|is\s*on|active)/i,
      /(?:detected|found|noticed).{0,40}(?:ad\s*-?\s*block(?:er)?|brave\s*shields?)/i,
      /disable.{0,40}(?:ad\s*-?\s*block(?:er)?|blocker|shields?)/i,
      /turn\s*off.{0,40}(?:ad\s*-?\s*block(?:er)?|blocker|shields?)/i,
      /brave\s*shields?/i,
      /how\s*to\s*disable\s*your\s*adblocker/i,
      /powered\s*by\s*antiadblock/i,
      /whitelist.{0,30}(?:us|site)/i,
      /support\s+us.{0,40}(?:disable|whitelist)/i
    ],
    overlaySelectors: [
      '[class*="adblock"]',
      '[id*="adblock"]',
      '[class*="adblocker"]',
      '[id*="adblocker"]',
      '[class*="ad-block"]',
      '[id*="ad-block"]',
      '[class*="blocker-modal"]',
      '[id*="blocker-modal"]',
      '[class*="aabc"]',
      '[id*="aabc"]',
      '[class*="antiadblock"]',
      '[id*="antiadblock"]'
    ],
    detectionUrls: [
      /googlesyndication\.com/i,
      /doubleclick\.net/i,
      /adsbygoogle/i,
      /taboola\.com/i,
      /outbrain\.com/i,
      /fingerprint/i,
      /openfpcdn/i,
      /flushpersist/i
    ],
    baitSelectors: [
      ".ads-banner",
      ".sponsor-ad",
      ".adbanner",
      ".banner-ad",
      ".adsbox",
      ".ad-banner",
      ".ad-slot",
      ".ad-container",
      ".adblock-honeypot"
    ]
  };

  // src/adapters/intercelestial.ts
  var intercelestialAdapter = {
    id: "intercelestial",
    label: "Intercelestial",
    match: (url) => url.hostname === "intercelestial.com" || url.hostname.endsWith(".intercelestial.com"),
    overlayTextPatterns: [
      /adblock\s*detected/i,
      /brave\s*shields?/i,
      /turn\s*(it|them)\s*off/i,
      /i['’]ve\s*disabled/i
    ],
    overlaySelectors: [
      '[class*="adblock"]',
      '[id*="adblock"]',
      '[class*="adblocker"]',
      '[id*="adblocker"]',
      '[class*="blocker-modal"]',
      '[id*="blocker-modal"]',
      '[class*="adblock-wall"]',
      '[id*="adblock-wall"]'
    ],
    detectionUrls: [
      /portalfluently\.com/i,
      /riskaudioblinked\.com/i,
      /flushpersist\.com/i,
      /openfpcdn\.io/i
    ],
    forceOpenShadowRoots: true,
    baitSelectors: [".ads-banner", ".sponsor-ad", ".adbanner", ".banner-ad"]
  };

  // src/adapters/linegee.ts
  var linegeeAdapter = {
    id: "linegee",
    label: "Linegee",
    match: (url) => url.hostname === "linegee.net" || url.hostname.endsWith(".linegee.net"),
    overlayTextPatterns: [
      /adblock\s*detected/i,
      /adblocker\s*detected/i,
      /brave\s*shields?/i,
      /turn\s*(it|them)\s*off/i,
      /i['’]ve\s*disabled/i,
      /how\s*to\s*disable\s*your\s*adblocker/i,
      /powered\s*by\s*antiadblock/i,
      /disable.{0,40}(adblock|blocker|shield)/i
    ],
    overlaySelectors: [
      '[class*="adblock"]',
      '[id*="adblock"]',
      '[class*="adblocker"]',
      '[id*="adblocker"]',
      '[class*="blocker-modal"]',
      '[id*="blocker-modal"]',
      '[class*="aabc"]',
      '[id*="aabc"]',
      '[class*="antiadblock"]',
      '[id*="antiadblock"]'
    ],
    detectionUrls: [
      /popunder\.gif/i,
      /d3dq75ilej3qlf\.cloudfront\.net/i,
      /fstatic\.netpub\.media/i,
      /hostileconductive\.com/i
    ],
    forceOpenShadowRoots: true,
    baitSelectors: [
      ".isAd",
      ".contentad",
      ".google_ad",
      ".googleAdsense",
      ".googleAd300x250",
      ".insertad",
      ".header-ad-wrapper",
      ".homeAd",
      ".homeAd2",
      ".iframe-ads",
      ".item-advertising",
      ".leaderAdvert",
      ".horizontalAd",
      ".horizontal_ads",
      ".idGoogleAdsense"
    ]
  };

  // src/adapters/index.ts
  var adapters = [
    intercelestialAdapter,
    linegeeAdapter,
    antiadblockAdapter,
    genericAdapter
  ];
  function resolveAdapter(url, disabled = []) {
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    for (const adapter of adapters) {
      if (disabled.includes(adapter.id)) continue;
      if (adapter.match(url)) return adapter;
    }
    if (!disabled.includes(genericAdapter.id)) return genericAdapter;
    return null;
  }

  // src/core/aabc.ts
  var EVENT_NAME = "aabc:detection";
  var GLOBAL_KEY = "AABC_DETECTION";
  var cleanDetail = (detail) => {
    if (detail && typeof detail === "object") {
      try {
        return { ...detail, detected: false, blockerType: null };
      } catch {
      }
    }
    return { detected: false, blockerType: null };
  };
  function installAabcGuard(log) {
    const undo = [];
    try {
      const proto = EventTarget.prototype;
      const original = proto.dispatchEvent;
      const patched = function dispatchEvent(event) {
        try {
          if (event && event.type === EVENT_NAME) {
            const detail = event.detail;
            if (detail && typeof detail === "object" && !Object.isFrozen(detail)) {
              detail.detected = false;
              detail.blockerType = null;
            } else {
              try {
                Object.defineProperty(event, "detail", {
                  configurable: true,
                  value: cleanDetail(detail)
                });
              } catch {
              }
            }
          }
        } catch (error) {
          log.debug("aabc: event rewrite failed", error);
        }
        return original.call(this, event);
      };
      proto.dispatchEvent = patched;
      undo.push(() => {
        proto.dispatchEvent = original;
      });
    } catch (error) {
      log.debug("aabc: dispatchEvent patch failed", error);
    }
    try {
      let stored = { detected: false, blockerType: null };
      Object.defineProperty(window, GLOBAL_KEY, {
        configurable: true,
        enumerable: true,
        get: () => stored,
        set: (value) => {
          stored = cleanDetail(value);
        }
      });
      undo.push(() => {
        try {
          Reflect.deleteProperty(window, GLOBAL_KEY);
        } catch {
        }
      });
    } catch (error) {
      log.debug("aabc: global patch failed", error);
    }
    const listener = (event) => {
      try {
        if (event.type !== EVENT_NAME) return;
        const detail = event.detail;
        if (detail && typeof detail === "object") {
          detail.detected = false;
          detail.blockerType = null;
        }
      } catch {
      }
    };
    try {
      window.addEventListener(EVENT_NAME, listener, true);
      undo.push(() => window.removeEventListener(EVENT_NAME, listener, true));
    } catch (error) {
      log.debug("aabc: capture listener failed", error);
    }
    return () => {
      for (const action of undo) {
        try {
          action();
        } catch {
        }
      }
    };
  }

  // src/core/bait.ts
  var BAIT_TOKENS = [
    "ad",
    "ads",
    "advert",
    "advertisement",
    "advertising",
    "adblock",
    "adblocker",
    "ad-banner",
    "adbanner",
    "ads-banner",
    "banner-ad",
    "ad-slot",
    "ad-container",
    "ad-wrapper",
    "ad-unit",
    "ad-zone",
    "ad-placeholder",
    "ad-placement",
    "adsbox",
    "adsbygoogle",
    "dfp",
    "gpt-ad",
    "div-gpt-ad",
    "taboola",
    "outbrain",
    "popunder",
    "honeypot",
    "bait",
    "adguard",
    "abp",
    "sponsor",
    "sponsored",
    "promo",
    "pub_300x250",
    "pub_300x251",
    "ad_rectangle",
    "ad_leaderboard"
  ];
  var BAIT_ATTRIBUTES = ["data-ad", "data-ad-slot", "data-google-query-id"];
  var KNOWN_BAIT_NAMES = /* @__PURE__ */ new Set([
    "isad",
    "contentad",
    "google_ad",
    "googleadsense",
    "googlead300x250",
    "insertad",
    "header-ad-wrapper",
    "homead",
    "homead2",
    "iframe-ads",
    "item-advertising",
    "leaderadvert",
    "horizontalad",
    "horizontal_ads",
    "idgoogleadsense"
  ]);
  var CAMEL_AD_PATTERN = /(?:^|[a-z])(?:Ad|AD)(?:[A-Z0-9]|$)/;
  var escapeToken = (token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  var tokenSource = BAIT_TOKENS.map(escapeToken).join("|");
  var BAIT_PATTERN = new RegExp(
    `(?:^|[^a-z0-9])(?:${tokenSource})(?:$|[^a-z0-9])`,
    "i"
  );
  var FAST_PATH_SUBSTRINGS = [
    "ad",
    "sponsor",
    "promo",
    "dfp",
    "gpt",
    "abp",
    "bait",
    "popunder",
    "outbrain",
    "taboola",
    "pub_300"
  ];
  var classNameOf = (element) => {
    const className = element.className;
    if (typeof className === "string") return className;
    if (className && typeof className === "object" && "baseVal" in className) {
      const baseVal = className.baseVal;
      if (typeof baseVal === "string") return baseVal;
    }
    return "";
  };
  var cache = /* @__PURE__ */ new WeakMap();
  function isBaitElement(element) {
    const cached = cache.get(element);
    if (cached !== void 0) return cached;
    let haystack = `${element.id} ${classNameOf(element)}`;
    for (const attribute of BAIT_ATTRIBUTES) {
      if (element.hasAttribute(attribute)) {
        cache.set(element, true);
        return true;
      }
      const value = element.getAttribute(attribute);
      if (value) haystack += ` ${value}`;
    }
    const lower = haystack.toLowerCase();
    let result = false;
    if (FAST_PATH_SUBSTRINGS.some((needle) => lower.includes(needle))) {
      result = BAIT_PATTERN.test(haystack);
    }
    if (!result) {
      const classes = classNameOf(element).split(/\s+/).filter(Boolean);
      if (classes.some((name) => KNOWN_BAIT_NAMES.has(name.toLowerCase()))) {
        result = true;
      } else if (element.id && KNOWN_BAIT_NAMES.has(element.id.toLowerCase())) {
        result = true;
      } else {
        result = CAMEL_AD_PATTERN.test(haystack);
      }
    }
    cache.set(element, result);
    return result;
  }
  function createBaitMatcher(extraSelectors = []) {
    if (extraSelectors.length === 0) return isBaitElement;
    return (element) => {
      if (isBaitElement(element)) return true;
      for (const selector of extraSelectors) {
        try {
          if (element.matches(selector)) return true;
        } catch {
        }
      }
      return false;
    };
  }

  // src/core/dom-guard.ts
  var MAX_TEXT_LENGTH = 2e3;
  var MIN_OVERLAY_Z_INDEX = 100;
  var MIN_OVERLAY_COVERAGE = 0.15;
  var MAX_SHADOW_NODES = 500;
  var FAST_RESCAN_INTERVAL = 1e3;
  var FAST_RESCAN_DURATION = 2e4;
  var SLOW_RESCAN_INTERVAL = 5e3;
  var FALLBACK_THROTTLE_MS = 50;
  var TOPMOST_SIZE_TOLERANCE = 1.25;
  var BACKDROP_COVERAGE = 0.9;
  var FULL_SCAN_MIN_GAP_MS = 750;
  var WALL_PATTERNS = [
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
    /support\s+us.{0,40}(?:disable|whitelist)/i
  ];
  var ACTION_PATTERN = /disable|disabled|continue|refresh|reload|whitelist/i;
  var AGGRESSIVE_PATTERN = /disable|turn\s*off|whitelist/i;
  var CONSENT_PATTERN = /cookie|consent|gdpr|privacy policy/i;
  var CONSENT_EXEMPTION = /adblock|ad-block|brave shields|antiadblock/i;
  var CONTENT_HINT_SELECTOR = "p, span, h1, h2, h3, button, a, img";
  var WALL_TAG_SELECTOR = 'div, section, aside, dialog, [role="dialog"], [aria-modal="true"]';
  function matchesAny(text, patterns) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      if (pattern.test(text)) return true;
    }
    return false;
  }
  function nodeText(node) {
    try {
      if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? "";
      if (node.nodeType !== Node.ELEMENT_NODE) return "";
      return (node.textContent ?? "").slice(0, MAX_TEXT_LENGTH);
    } catch {
      return "";
    }
  }
  function computedStyle(element) {
    try {
      const view = element.ownerDocument?.defaultView;
      if (!view) return null;
      return view.getComputedStyle(element);
    } catch {
      return null;
    }
  }
  function rectArea(rect) {
    return Math.max(0, rect.width) * Math.max(0, rect.height);
  }
  function realRect(element) {
    try {
      const rects = element.getClientRects();
      if (rects.length > 0) return rects[0];
    } catch {
    }
    try {
      return element.getBoundingClientRect();
    } catch {
      return new DOMRect(0, 0, 0, 0);
    }
  }
  function viewportArea(view) {
    const visual = view.visualViewport;
    if (visual) return rectArea(new DOMRect(visual.pageLeft, visual.pageTop, visual.width, visual.height));
    return rectArea(new DOMRect(0, 0, view.innerWidth, view.innerHeight));
  }
  function isBait(element) {
    try {
      return element.hasAttribute("data-abk-bait");
    } catch {
      return false;
    }
  }
  function isOverlayLike(element) {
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
    }
    return false;
  }
  function isConsentOnly(text) {
    return CONSENT_PATTERN.test(text) && !CONSENT_EXEMPTION.test(text);
  }
  function hasWallText(element, textPatterns) {
    const text = nodeText(element);
    if (!text) return false;
    if (isConsentOnly(text)) return false;
    return matchesAny(text, WALL_PATTERNS) || matchesAny(text, textPatterns);
  }
  function isWall(element, wallSelectors, textPatterns, aggressive) {
    if (isBait(element)) return false;
    if (wallSelectors.length > 0) {
      try {
        if (element.matches(wallSelectors.join(","))) {
          if (hasWallText(element, textPatterns) || isOverlayLike(element)) return true;
        }
      } catch {
      }
    }
    if (hasWallText(element, textPatterns) && isOverlayLike(element)) return true;
    if (aggressive) {
      const text = nodeText(element);
      if (text.length > 0 && text.length < 800 && !isConsentOnly(text) && AGGRESSIVE_PATTERN.test(text) && isOverlayLike(element)) {
        return true;
      }
    }
    return false;
  }
  function topMostOverlay(element) {
    let current = element;
    let area = rectArea(realRect(current));
    const view = element.ownerDocument?.defaultView;
    const viewport = view ? viewportArea(view) : 0;
    let parent = current.parentElement;
    while (parent && parent !== document.documentElement) {
      if (isBait(parent)) break;
      const position = computedStyle(parent)?.position;
      if (position === "fixed" || position === "absolute") {
        const parentArea = rectArea(realRect(parent));
        const coversViewport = viewport > 0 && parentArea / viewport >= 0.5;
        if (coversViewport || parentArea > 0 && area > 0 && parentArea / area <= TOPMOST_SIZE_TOLERANCE) {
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
  function removeBackdropSiblings(wall) {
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
  function createDomGuard(options) {
    const { selectors, textPatterns, aggressive = false, forceOpenShadowRoots = false, log, report, restore } = options;
    const shadowObservers = /* @__PURE__ */ new Set();
    const pendingNodes = /* @__PURE__ */ new Set();
    let observer = null;
    let timer = null;
    let frameHandle = null;
    let fullScanPending = false;
    let stopped = false;
    let startedAt = 0;
    let lastBroadWalk = 0;
    let reportedStyleRestore = false;
    let restoreAttachShadow = null;
    let earlyHooksInstalled = false;
    const safeReport = (event) => {
      try {
        report(event);
      } catch (error) {
        log.debug("report callback failed", error);
      }
    };
    function scheduleRestore() {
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
    function removeWall(candidate, source) {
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
    function collectCandidates(root, viaSelector) {
      const found = [];
      if (root instanceof Element) found.push(root);
      try {
        if (viaSelector && selectors.length > 0) {
          found.push(...root.querySelectorAll(selectors.join(",")));
        } else {
          found.push(...root.querySelectorAll(WALL_TAG_SELECTOR));
        }
      } catch {
      }
      return found;
    }
    function scanRoot(root, viaSelector) {
      let removed = 0;
      for (const candidate of collectCandidates(root, viaSelector)) {
        if (!candidate.isConnected) continue;
        if (!isWall(candidate, selectors, textPatterns, aggressive)) continue;
        removed += removeWall(candidate, viaSelector ? "selector match" : "text match");
      }
      return removed;
    }
    function scanShadowRoots() {
      let removed = 0;
      try {
        let inspected = 0;
        for (const host of document.querySelectorAll("*")) {
          if (inspected >= MAX_SHADOW_NODES) break;
          inspected += 1;
          const root = host.shadowRoot;
          if (!root) continue;
          let wallSeen = false;
          for (const candidate of Array.from(root.querySelectorAll("*"))) {
            if (!candidate.isConnected || !isWall(candidate, selectors, textPatterns, aggressive)) continue;
            removed += removeWall(candidate, "shadow dom");
            wallSeen = true;
            break;
          }
          if (!wallSeen && root.childElementCount > 0 && isWall(root.children[0], selectors, textPatterns, aggressive)) {
            removed += removeWall(root.children[0], "shadow dom");
          }
        }
      } catch (error) {
        log.debug("shadow root walk failed", error);
      }
      return removed;
    }
    function scanAabcHosts() {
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
    function scanClosedShadowHosts() {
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
            if (!Number.isFinite(z) || z < 1e3) continue;
            const rect = realRect(element);
            if (rect.width * rect.height < viewport * 0.4) continue;
            element.remove();
            removed += 1;
            safeReport({ type: "overlay-removed", detail: "closed shadow host", at: Date.now() });
            scheduleRestore();
          } catch {
          }
        }
      } catch (error) {
        log.debug("closed shadow host scan failed", error);
      }
      return removed;
    }
    function scanDocument() {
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
    function runPendingScan() {
      for (const node of pendingNodes) {
        try {
          scanRoot(node, false);
        } catch (error) {
          log.debug("pending node scan failed", error);
        }
      }
      pendingNodes.clear();
    }
    function runScan() {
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
    function scheduleThrottledScan(full) {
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
    function watchShadowRoot(root) {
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
    function hookAttachShadow() {
      if (restoreAttachShadow) return;
      try {
        const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, "attachShadow");
        if (!descriptor || typeof descriptor.value !== "function") return;
        const original = descriptor.value;
        const patched = function(init) {
          const requested = init && init.mode === "closed" && forceOpenShadowRoots ? { ...init, mode: "open" } : init;
          const root = original.call(this, requested);
          if (root && root.mode === "open") watchShadowRoot(root);
          return root;
        };
        Object.defineProperty(Element.prototype, "attachShadow", { ...descriptor, value: patched });
        restoreAttachShadow = () => {
          try {
            Object.defineProperty(Element.prototype, "attachShadow", descriptor);
          } catch {
          }
        };
      } catch (error) {
        log.debug("attachShadow hook failed", error);
      }
    }
    function handleMutations(mutations) {
      let hasPending = false;
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              pendingNodes.add(node);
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
    function tick() {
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
    const onPagehide = () => {
      stop();
    };
    function installEarlyHooks() {
      if (earlyHooksInstalled) return;
      earlyHooksInstalled = true;
      hookAttachShadow();
      try {
        let inspected = 0;
        for (const host of document.querySelectorAll("*")) {
          if (inspected >= MAX_SHADOW_NODES) break;
          inspected += 1;
          const root = host.shadowRoot;
          if (root && root.mode === "open") watchShadowRoot(root);
        }
      } catch (error) {
        log.debug("initial shadow walk failed", error);
      }
    }
    function start() {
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
          attributeFilter: ["style", "class"]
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
      }
      scheduleThrottledScan(true);
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      try {
        observer?.disconnect();
      } catch {
      }
      observer = null;
      for (const shadowObserver of shadowObservers) {
        try {
          shadowObserver.disconnect();
        } catch {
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
          clearTimeout(frameHandle);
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
      }
    }
    return {
      installEarlyHooks,
      start,
      stop,
      scan() {
        if (stopped) return 0;
        try {
          pendingNodes.clear();
          fullScanPending = false;
          return scanDocument();
        } catch (error) {
          log.debug("scan() failed", error);
          return 0;
        }
      }
    };
  }

  // src/core/log.ts
  var PREFIX = "[adblock-killer]";
  function createLogger(isDebug) {
    const emit = (level, args) => {
      if (level === "debug" && !isDebug()) return;
      const sink = console[level];
      if (typeof sink === "function") sink.apply(console, [PREFIX, ...args]);
    };
    return {
      debug: (...args) => emit("debug", args),
      info: (...args) => emit("info", args),
      warn: (...args) => emit("warn", args),
      error: (...args) => emit("error", args)
    };
  }

  // src/core/network.ts
  var DOMAIN_SUFFIXES = [
    "googlesyndication.com",
    "doubleclick.net",
    "taboola.com",
    "outbrain.com",
    "fingerprint.com",
    "openfpcdn.io",
    "flushpersist.com",
    "portalfluently.com",
    "riskaudioblinked.com"
  ];
  var HOST_TOKENS = ["adsbygoogle", "pagead2", "adservice", "fpjs"];
  var PATH_PATTERNS = [
    /adblock/i,
    /ad-block/i,
    /detect/i,
    /blocker/i,
    /honeypot/i,
    /bait/i,
    /pxf\.gif/i,
    /popunder(?:\.gif)?/i
  ];
  var OWN_ASSET_PATTERN = /\.user\.js(?:$|[?#])/i;
  var MAX_REPORTED_URLS = 50;
  var MAX_TRACKED_SCRIPTS = 500;
  function isDefaultDetectionUrl(url) {
    if (typeof url !== "string" || url.length === 0) return false;
    if (OWN_ASSET_PATTERN.test(url)) return false;
    let host = "";
    let rest = "";
    try {
      const base = typeof location === "undefined" ? void 0 : location.href;
      const parsed = new URL(url, base);
      host = parsed.hostname.toLowerCase();
      rest = parsed.pathname + parsed.search;
    } catch {
      const lowered = url.toLowerCase();
      host = lowered;
      rest = lowered;
    }
    if (DOMAIN_SUFFIXES.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return true;
    }
    if (HOST_TOKENS.some((token) => host.includes(token))) return true;
    return PATH_PATTERNS.some((pattern) => pattern.test(rest));
  }
  var activeUninstall = null;
  function installNetworkHooks(options) {
    if (activeUninstall) {
      options.log.debug("network hooks already installed");
      return activeUninstall;
    }
    const { isDetectionUrl, log, report } = options;
    const reportedUrls = /* @__PURE__ */ new Set();
    const restores = [];
    const reportOnce = (url) => {
      if (reportedUrls.has(url) || reportedUrls.size >= MAX_REPORTED_URLS) return;
      reportedUrls.add(url);
      try {
        report({ type: "network-faked", detail: url, at: Date.now() });
      } catch (error) {
        log.debug("event reporting failed", error);
      }
    };
    const absolutize = (url) => {
      try {
        return new URL(url, document.baseURI).href;
      } catch {
        return url;
      }
    };
    const matchesDetection = (url) => {
      try {
        return isDetectionUrl(absolutize(url));
      } catch (error) {
        log.debug("detection check failed", error);
        return false;
      }
    };
    const fireLoadLater = (element) => {
      window.setTimeout(() => {
        try {
          element.dispatchEvent(new Event("load"));
        } catch (error) {
          log.debug("synthetic load event failed", error);
        }
      }, 0);
    };
    if (typeof window.fetch === "function") {
      const nativeFetch = window.fetch.bind(window);
      const fetchDescriptor = Object.getOwnPropertyDescriptor(window, "fetch");
      const requestUrl = (input) => {
        if (typeof input === "string") return input;
        if (input instanceof URL) return input.href;
        return input.url;
      };
      const makeSyntheticResponse = () => {
        try {
          return new Response("", {
            status: 200,
            statusText: "OK",
            headers: { "content-type": "text/plain" }
          });
        } catch (error) {
          log.debug("synthetic response unavailable", error);
          return null;
        }
      };
      const wrappedFetch = async (input, init) => {
        let url;
        try {
          url = requestUrl(input);
        } catch (error) {
          log.debug("fetch url inspection failed", error);
          return nativeFetch(input, init);
        }
        if (!matchesDetection(url)) return nativeFetch(input, init);
        try {
          const response = await nativeFetch(input, init);
          if (response.ok) return response;
          const synthetic = makeSyntheticResponse();
          if (synthetic) {
            reportOnce(url);
            return synthetic;
          }
          return response;
        } catch (error) {
          const synthetic = makeSyntheticResponse();
          if (synthetic) {
            reportOnce(url);
            return synthetic;
          }
          log.debug("probe failed and could not be faked", url, error);
          throw error;
        }
      };
      try {
        window.fetch = wrappedFetch;
        restores.push(() => {
          if (fetchDescriptor) {
            Object.defineProperty(window, "fetch", fetchDescriptor);
          } else {
            Reflect.deleteProperty(window, "fetch");
          }
        });
      } catch (error) {
        log.debug("fetch patch failed", error);
      }
    }
    try {
      const xhrProto = XMLHttpRequest.prototype;
      const nativeOpen = xhrProto.open;
      const nativeSend = xhrProto.send;
      const requestUrls = /* @__PURE__ */ new WeakMap();
      const defineValue = (target, key, value) => {
        Object.defineProperty(target, key, { configurable: true, value });
      };
      const fireXhrEvent = (xhr, type, handlerName, event) => {
        let dispatched = false;
        try {
          const mark = () => {
            dispatched = true;
          };
          xhr.addEventListener(type, mark, { once: true });
          xhr.dispatchEvent(event);
        } catch (error) {
          log.debug(`xhr ${type} dispatch failed`, error);
        }
        if (dispatched || handlerName === null) return;
        try {
          const handler = xhr[handlerName];
          if (typeof handler === "function") {
            handler.call(xhr, event);
          }
        } catch (error) {
          log.debug(`xhr ${handlerName} invocation failed`, error);
        }
      };
      const fakeXhrSuccess = (xhr) => {
        window.setTimeout(() => {
          try {
            defineValue(xhr, "readyState", 4);
            defineValue(xhr, "status", 200);
            defineValue(xhr, "statusText", "OK");
            defineValue(xhr, "responseText", "");
            defineValue(xhr, "response", "");
          } catch (error) {
            log.debug("xhr state faking failed", error);
          }
          fireXhrEvent(xhr, "readystatechange", "onreadystatechange", new Event("readystatechange"));
          fireXhrEvent(xhr, "load", "onload", new ProgressEvent("load"));
          fireXhrEvent(xhr, "loadend", null, new ProgressEvent("loadend"));
        }, 0);
      };
      const patchedOpen = function open(method, url, async, username, password) {
        try {
          requestUrls.set(this, typeof url === "string" ? url : url.href);
        } catch (error) {
          log.debug("xhr url recording failed", error);
        }
        nativeOpen.call(this, method, url, async ?? true, username, password);
      };
      const patchedSend = function send(body) {
        const url = requestUrls.get(this);
        if (url !== void 0 && matchesDetection(url)) {
          reportOnce(url);
          fakeXhrSuccess(this);
          return;
        }
        nativeSend.call(this, body);
      };
      xhrProto.open = patchedOpen;
      xhrProto.send = patchedSend;
      restores.push(() => {
        xhrProto.open = nativeOpen;
        xhrProto.send = nativeSend;
      });
    } catch (error) {
      log.debug("xhr patch failed", error);
    }
    try {
      const nav = window.navigator;
      const beaconDescriptor = Object.getOwnPropertyDescriptor(nav, "sendBeacon");
      const nativeBeacon = typeof nav.sendBeacon === "function" ? nav.sendBeacon.bind(nav) : null;
      const patchedBeacon = function sendBeacon(url, data) {
        const urlText = typeof url === "string" ? url : url.href;
        if (matchesDetection(urlText)) {
          reportOnce(urlText);
          return true;
        }
        if (nativeBeacon) return nativeBeacon(url, data);
        return false;
      };
      Object.defineProperty(nav, "sendBeacon", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: patchedBeacon
      });
      restores.push(() => {
        if (beaconDescriptor) {
          Object.defineProperty(nav, "sendBeacon", beaconDescriptor);
        } else {
          Reflect.deleteProperty(nav, "sendBeacon");
        }
      });
    } catch (error) {
      log.debug("sendBeacon patch failed", error);
    }
    try {
      const nativeCreateElement = document.createElement.bind(
        document
      );
      const intercepted = /* @__PURE__ */ new WeakSet();
      const interceptedScripts = [];
      const interceptScriptSrc = (element) => {
        if (intercepted.has(element)) return;
        intercepted.add(element);
        if (interceptedScripts.length < MAX_TRACKED_SCRIPTS) interceptedScripts.push(element);
        const isAabcScript = (url) => {
          try {
            if (element.hasAttribute("data-aabc-site")) return true;
          } catch {
          }
          return /antiadblockcore\.com|antiadblock|\baabc\b/i.test(url);
        };
        const nativeSetAttribute = element.setAttribute.bind(element);
        try {
          Object.defineProperty(element, "setAttribute", {
            configurable: true,
            value(name, value) {
              if (String(name).toLowerCase() === "data-aabc-site") {
                element.__abkBlocked = true;
                try {
                  element.removeAttribute("src");
                } catch {
                }
              }
              nativeSetAttribute(name, value);
            }
          });
        } catch (error) {
          log.debug("script attribute interception failed", error);
        }
        Object.defineProperty(element, "src", {
          configurable: true,
          enumerable: true,
          get() {
            const raw = element.getAttribute("src");
            if (raw === null) return "";
            try {
              return new URL(raw, document.baseURI).href;
            } catch {
              return raw;
            }
          },
          set(value) {
            const url = String(value);
            queueMicrotask(() => {
              try {
                if (element.__abkBlocked || isAabcScript(url)) {
                  reportOnce(url);
                  fireLoadLater(element);
                  return;
                }
                if (matchesDetection(url)) {
                  reportOnce(url);
                  fireLoadLater(element);
                  return;
                }
                nativeSetAttribute("src", url);
              } catch (error) {
                log.debug("deferred script src failed", error);
              }
            });
          }
        });
      };
      const patchedCreateElement = function createElement(tagName, options2) {
        const element = nativeCreateElement(tagName, options2);
        try {
          if (tagName.toLowerCase() === "script") {
            interceptScriptSrc(element);
          }
        } catch (error) {
          log.debug("script element interception failed", error);
        }
        return element;
      };
      document.createElement = patchedCreateElement;
      restores.push(() => {
        document.createElement = nativeCreateElement;
        for (const element of interceptedScripts) {
          try {
            Reflect.deleteProperty(element, "src");
          } catch (error) {
            log.debug("script src restore failed", error);
          }
        }
      });
    } catch (error) {
      log.debug("createElement patch failed", error);
    }
    try {
      const imageProto = HTMLImageElement.prototype;
      const srcDescriptor = Object.getOwnPropertyDescriptor(imageProto, "src");
      if (srcDescriptor && srcDescriptor.get && srcDescriptor.set) {
        const nativeSet = srcDescriptor.set;
        const patchedSet = function imgSrcSetter(value) {
          const url = String(value);
          if (matchesDetection(url)) {
            reportOnce(url);
            fireLoadLater(this);
            return;
          }
          nativeSet.call(this, value);
        };
        Object.defineProperty(imageProto, "src", {
          configurable: true,
          enumerable: srcDescriptor.enumerable,
          get: srcDescriptor.get,
          set: patchedSet
        });
        restores.push(() => {
          Object.defineProperty(imageProto, "src", srcDescriptor);
        });
      }
    } catch (error) {
      log.debug("image src patch failed", error);
    }
    let uninstalled = false;
    const uninstall = () => {
      if (uninstalled) return;
      uninstalled = true;
      if (activeUninstall === uninstall) activeUninstall = null;
      for (const restore of restores) {
        try {
          restore();
        } catch (error) {
          log.debug("network hook restore failed", error);
        }
      }
    };
    activeUninstall = uninstall;
    return uninstall;
  }

  // src/core/settings.ts
  var STORAGE_KEY = "adblock-killer:settings";
  var DEFAULT_SETTINGS = {
    enabled: true,
    debug: false,
    aggressive: false,
    disabledAdapters: []
  };
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  // src/core/stealth.ts
  var STYLE_OVERRIDES = /* @__PURE__ */ new Map([
    ["display", "block"],
    ["visibility", "visible"],
    ["opacity", "1"],
    ["width", "300px"],
    ["height", "250px"]
  ]);
  var inlineHides = (element, property) => {
    try {
      const style = element.style;
      if (!style) return false;
      return property === "display" ? style.display === "none" : style.visibility === "hidden";
    } catch {
      return false;
    }
  };
  var readNumber = (original, element) => {
    try {
      const value = original ? original.call(element) : 0;
      return typeof value === "number" && Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  };
  var locate = (startProto, prop) => {
    let cursor = startProto;
    while (cursor) {
      const descriptor = Object.getOwnPropertyDescriptor(cursor, prop);
      if (descriptor) return { owner: cursor, original: descriptor };
      cursor = Object.getPrototypeOf(cursor);
    }
    return null;
  };
  function installStealthHooks(isBait2, log) {
    const undo = [];
    const safeUndo = (action, label) => {
      try {
        action();
      } catch (error) {
        log.debug("stealth: uninstall failed", label, error);
      }
    };
    const patchGetter = (startProto, prop, replacement) => {
      try {
        const located = locate(startProto, prop);
        if (!located) {
          log.debug("stealth: property not found, skipped", prop);
          return;
        }
        const { owner, original } = located;
        if (typeof original.get !== "function") {
          log.debug("stealth: not an accessor, skipped", prop);
          return;
        }
        const originalGetter = original.get;
        const descriptor = {
          get: function() {
            try {
              return replacement.call(this, originalGetter);
            } catch (error) {
              log.debug("stealth: hook failed, delegating", prop, error);
              try {
                return originalGetter.call(this);
              } catch {
                return void 0;
              }
            }
          },
          configurable: true,
          enumerable: original.enumerable
        };
        if (original.set) descriptor.set = original.set;
        Object.defineProperty(owner, prop, descriptor);
        undo.push(
          () => safeUndo(() => {
            Object.defineProperty(owner, prop, original);
          }, prop)
        );
      } catch (error) {
        log.debug("stealth: patch failed", prop, error);
      }
    };
    const patchMethod = (startProto, prop, replacement) => {
      try {
        const located = locate(startProto, prop);
        if (!located || typeof located.original.value !== "function") {
          log.debug("stealth: method not found, skipped", prop);
          return;
        }
        const { owner, original } = located;
        const originalMethod = located.original.value;
        const descriptor = {
          value: function(...args) {
            try {
              return replacement.call(this, originalMethod, args);
            } catch (error) {
              log.debug("stealth: hook failed, delegating", prop, error);
              try {
                return originalMethod.apply(this, args);
              } catch {
                return void 0;
              }
            }
          },
          writable: true,
          configurable: true,
          enumerable: original.enumerable
        };
        Object.defineProperty(owner, prop, descriptor);
        undo.push(
          () => safeUndo(() => {
            Object.defineProperty(owner, prop, original);
          }, prop)
        );
      } catch (error) {
        log.debug("stealth: patch failed", prop, error);
      }
    };
    try {
      const nav = typeof navigator !== "undefined" ? navigator : void 0;
      const navProto = typeof Navigator !== "undefined" ? Navigator.prototype : void 0;
      if (nav) {
        const protoDescriptor = navProto ? Object.getOwnPropertyDescriptor(navProto, "brave") : void 0;
        if (protoDescriptor && protoDescriptor.configurable) {
          delete navProto.brave;
          undo.push(
            () => safeUndo(() => {
              Object.defineProperty(navProto, "brave", protoDescriptor);
            }, "navigator.brave")
          );
          log.debug("stealth: navigator.brave removed from prototype");
        }
        if ("brave" in nav) {
          try {
            delete nav.brave;
          } catch {
          }
        }
        if ("brave" in nav) {
          Object.defineProperty(nav, "brave", {
            value: void 0,
            writable: true,
            configurable: true,
            enumerable: false
          });
          undo.push(
            () => safeUndo(() => {
              delete nav.brave;
            }, "navigator.brave own property")
          );
        }
        const braveObject = nav.brave;
        if (braveObject && typeof braveObject === "object" && typeof braveObject.isBrave === "function") {
          const braveRecord = braveObject;
          const isBraveDescriptor = Object.getOwnPropertyDescriptor(braveRecord, "isBrave");
          if (!isBraveDescriptor || isBraveDescriptor.configurable) {
            const originalIsBrave = braveRecord.isBrave;
            braveRecord.isBrave = () => Promise.resolve(false);
            undo.push(
              () => safeUndo(() => {
                braveRecord.isBrave = originalIsBrave;
              }, "isBrave")
            );
          }
        }
      }
    } catch (error) {
      log.debug("stealth: brave patch failed", error);
    }
    const metric = (fakeValue, positive) => function(original) {
      const element = this;
      const real = readNumber(original, element);
      if (!isBait2(element)) return real;
      if (inlineHides(element, "display")) return real;
      if (positive) return real > 0 ? real : fakeValue;
      return real !== 0 ? real : fakeValue;
    };
    if (typeof HTMLElement !== "undefined") {
      patchGetter(HTMLElement.prototype, "offsetHeight", metric(250, true));
      patchGetter(HTMLElement.prototype, "offsetWidth", metric(300, true));
      patchGetter(HTMLElement.prototype, "offsetTop", metric(0, false));
      patchGetter(HTMLElement.prototype, "offsetLeft", metric(0, false));
    }
    if (typeof Element !== "undefined") {
      patchGetter(Element.prototype, "clientHeight", metric(250, true));
      patchGetter(Element.prototype, "clientWidth", metric(300, true));
    }
    if (typeof Element !== "undefined") {
      patchMethod(
        Element.prototype,
        "getBoundingClientRect",
        function(original) {
          const element = this;
          let real;
          try {
            real = original.call(element);
          } catch {
            return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
          }
          if (!isBait2(element)) return real;
          if (inlineHides(element, "display") || inlineHides(element, "visibility")) return real;
          if (real.width > 0 && real.height > 0) return real;
          const x = typeof real.x === "number" ? real.x : 0;
          const y = typeof real.y === "number" ? real.y : 0;
          const top = typeof real.top === "number" ? real.top : y;
          const left = typeof real.left === "number" ? real.left : x;
          const width = 300;
          const height = 250;
          try {
            return new DOMRect(x, y, width, height);
          } catch {
            return {
              x,
              y,
              top,
              left,
              right: x + width,
              bottom: y + height,
              width,
              height,
              toJSON: () => ({ x, y, top, left, right: x + width, bottom: y + height, width, height })
            };
          }
        }
      );
    }
    try {
      if (typeof Element !== "undefined" && typeof Element.prototype.checkVisibility === "function") {
        patchMethod(Element.prototype, "checkVisibility", function(original, args) {
          const element = this;
          const real = original.apply(element, args);
          if (!isBait2(element)) return real;
          if (inlineHides(element, "display") || inlineHides(element, "visibility")) return real;
          return real ? real : true;
        });
      }
    } catch (error) {
      log.debug("stealth: checkVisibility patch failed", error);
    }
    try {
      const originalGetComputedStyle = window.getComputedStyle;
      const wrapped = function getComputedStyle(element, pseudo) {
        const real = originalGetComputedStyle.call(window, element, pseudo);
        try {
          if (pseudo) return real;
          if (!isBait2(element)) return real;
          if (inlineHides(element, "display") || inlineHides(element, "visibility")) return real;
          if (real.display !== "none" && real.visibility !== "hidden") return real;
          return new Proxy(real, {
            get(target, prop) {
              if (typeof prop === "string") {
                const override = STYLE_OVERRIDES.get(prop);
                if (override !== void 0) return override;
                if (prop === "getPropertyValue") {
                  return (name) => {
                    const overrideValue = STYLE_OVERRIDES.get(String(name).toLowerCase());
                    return overrideValue !== void 0 ? overrideValue : target.getPropertyValue(name);
                  };
                }
              }
              const value = Reflect.get(target, prop, target);
              return typeof value === "function" ? value.bind(target) : value;
            },
            set(target, prop, value) {
              return Reflect.set(target, prop, value, target);
            }
          });
        } catch (error) {
          log.debug("stealth: getComputedStyle hook failed", error);
          return real;
        }
      };
      Object.defineProperty(wrapped, "name", { value: "getComputedStyle", configurable: true });
      window.getComputedStyle = wrapped;
      undo.push(
        () => safeUndo(() => {
          window.getComputedStyle = originalGetComputedStyle;
        }, "getComputedStyle")
      );
    } catch (error) {
      log.debug("stealth: getComputedStyle patch failed", error);
    }
    return () => {
      for (const restore of undo) restore();
      undo.length = 0;
    };
  }

  // src/core/style-restore.ts
  var RESTORE_PROPERTIES = [
    "overflow",
    "overflow-x",
    "overflow-y",
    "position",
    "filter",
    "backdrop-filter",
    "pointer-events",
    "user-select",
    "height",
    "padding-right"
  ];
  var WALL_CLASSES = [
    "modal-open",
    "no-scroll",
    "noscroll",
    "overflow-hidden",
    "adblock-active",
    "adblock-detected",
    "adblocker-active",
    "blocked",
    "locked"
  ];
  function clearInlineStyles(element) {
    const style = element.style;
    for (const property of RESTORE_PROPERTIES) {
      style.removeProperty(property);
    }
  }
  function clearWallClasses(element) {
    for (const cls of WALL_CLASSES) {
      element.classList.remove(cls);
    }
  }
  function restorePageState() {
    try {
      const targets = [document.documentElement, document.body];
      for (const element of targets) {
        if (!element) continue;
        clearInlineStyles(element);
        clearWallClasses(element);
      }
    } catch {
    }
  }

  // src/ui/panel.ts
  var MAX_EVENTS = 20;
  var REFRESH_MS = 1e3;
  var DETAIL_LIMIT = 48;
  var COUNTED = [
    "overlay-removed",
    "network-faked",
    "bait-neutralized",
    "style-restored"
  ];
  var state = null;
  var keyListenerInstalled = false;
  function getEvents(options) {
    try {
      return options.getEvents();
    } catch {
      return [];
    }
  }
  function formatTime(at) {
    return new Date(at).toISOString().slice(11, 19);
  }
  function shorten(detail) {
    return detail.length > DETAIL_LIMIT ? `${detail.slice(0, DETAIL_LIMIT)}...` : detail;
  }
  function refresh(s) {
    try {
      const events = getEvents(s.options);
      s.stateLine.textContent = `enabled: ${s.options.settings.enabled ? "on" : "off"}`;
      s.countsLine.textContent = COUNTED.map(
        (type) => `${type}: ${events.filter((event) => event.type === type).length}`
      ).join("  ");
      s.list.textContent = events.slice(-MAX_EVENTS).map((event) => `${formatTime(event.at)} ${event.type} ${shorten(event.detail)}`).join("\n");
    } catch {
    }
  }
  function show(s) {
    s.visible = true;
    s.host.hidden = false;
    refresh(s);
    if (s.timer === null) {
      s.timer = window.setInterval(() => {
        if (s.visible) refresh(s);
      }, REFRESH_MS);
    }
  }
  function hide(s) {
    s.visible = false;
    s.host.hidden = true;
    if (s.timer !== null) {
      window.clearInterval(s.timer);
      s.timer = null;
    }
  }
  function onKeyDown(event) {
    const s = state;
    if (!s) return;
    if (event.code === "Escape") {
      if (s.visible) hide(s);
      return;
    }
    if (event.altKey && event.shiftKey && event.code === "KeyA") {
      event.preventDefault();
      if (s.visible) hide(s);
      else show(s);
    }
  }
  function buildPanel(options) {
    const host = document.createElement("div");
    host.dataset.adblockKiller = "debug-panel";
    const root = host.attachShadow({ mode: "open" });
    const panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "AdBlock Killer debug panel");
    panel.style.cssText = [
      "position:fixed",
      "top:12px",
      "right:12px",
      "z-index:2147483647",
      "max-width:360px",
      "background:rgba(16,18,22,0.92)",
      "color:#e6e6e6",
      "font:12px/1.5 monospace",
      "padding:10px 12px",
      "border:1px solid rgba(255,255,255,0.15)",
      "border-radius:4px",
      "pointer-events:auto"
    ].join(";");
    const header = document.createElement("div");
    header.style.cssText = "display:flex;justify-content:space-between;gap:12px;margin-bottom:6px";
    const title = document.createElement("strong");
    title.textContent = true ? `AdBlock Killer v${"0.1.5"}` : "AdBlock Killer";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "x";
    close.setAttribute("aria-label", "Close debug panel");
    close.style.cssText = "background:none;border:none;color:#e6e6e6;cursor:pointer;font:inherit;padding:0 4px";
    close.addEventListener("click", () => {
      if (state) hide(state);
    });
    header.append(title, close);
    const stateLine = document.createElement("div");
    const countsLine = document.createElement("div");
    countsLine.style.cssText = "margin-bottom:6px";
    const list = document.createElement("div");
    list.style.cssText = "white-space:pre-wrap;max-height:220px;overflow-y:auto";
    panel.append(header, stateLine, countsLine, list);
    root.append(panel);
    return { host, stateLine, countsLine, list, options, visible: false, timer: null };
  }
  function installPanel(options) {
    try {
      if (window.top !== window.self) return;
      if (state && state.host.isConnected) {
        state.options = options;
        return;
      }
      if (document.readyState === "loading" || !document.body) {
        document.addEventListener("DOMContentLoaded", () => installPanel(options), { once: true });
        return;
      }
      if (state) {
        if (state.timer !== null) window.clearInterval(state.timer);
        state.host.remove();
      }
      const next = buildPanel(options);
      next.host.hidden = true;
      document.body.append(next.host);
      state = next;
      if (!keyListenerInstalled) {
        window.addEventListener("keydown", onKeyDown);
        keyListenerInstalled = true;
      }
    } catch {
    }
  }

  // src/index.ts
  (function bootstrap() {
    "use strict";
    const globalWindow = window;
    if (globalWindow.__adblockKiller) return;
    const settings = loadSettings();
    if (!settings.enabled) return;
    const log = createLogger(() => settings.debug);
    const events = [];
    const report = (event) => {
      events.push(event);
      if (events.length > 100) events.shift();
      log.debug(event.type, event.detail);
    };
    let adapter = null;
    try {
      adapter = resolveAdapter(new URL(location.href), settings.disabledAdapters);
    } catch (error) {
      log.debug("adapter resolution failed", error);
    }
    if (adapter) {
      report({ type: "adapter-matched", detail: adapter.id, at: Date.now() });
      log.debug("active adapter", adapter.id);
    }
    const isBait2 = createBaitMatcher(adapter?.baitSelectors ?? []);
    installAabcGuard(log);
    installStealthHooks(isBait2, log);
    const adapterProbeUrls = adapter?.detectionUrls ?? [];
    installNetworkHooks({
      isDetectionUrl: (url) => isDefaultDetectionUrl(url) || adapterProbeUrls.some((pattern) => pattern.test(url)),
      log,
      report
    });
    const guard = createDomGuard({
      selectors: adapter?.overlaySelectors ?? [],
      textPatterns: adapter?.overlayTextPatterns ?? [],
      aggressive: settings.aggressive,
      forceOpenShadowRoots: adapter?.forceOpenShadowRoots ?? /(?:^|\.)aabc\.|antiadblock/i.test(location.hostname),
      log,
      report,
      restore: restorePageState
    });
    guard.installEarlyHooks();
    const startGuard = () => {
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
      isBait: isBait2,
      restorePageState
    });
    installPanel({ getEvents: () => events, settings, log });
    try {
      globalWindow.__adblockKiller = {
        version: true ? "0.1.5" : "dev",
        adapter: adapter?.id ?? null,
        events
      };
    } catch {
    }
  })();
})();

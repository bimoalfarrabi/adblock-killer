import type { GuardEvent, Logger } from "./types";

export interface NetworkHookOptions {
  isDetectionUrl: (url: string) => boolean;
  log: Logger;
  report: (event: GuardEvent) => void;
}

/** Registrable domains of ad delivery and device-fingerprinting infrastructure. */
const DOMAIN_SUFFIXES: readonly string[] = [
  "googlesyndication.com",
  "doubleclick.net",
  "taboola.com",
  "outbrain.com",
  "fingerprint.com",
  "openfpcdn.io",
  "flushpersist.com",
  "portalfluently.com",
  "riskaudioblinked.com",
];

/** Hostname fragments used by ad infrastructure on shared or rotating domains. */
const HOST_TOKENS: readonly string[] = ["adsbygoogle", "pagead2", "adservice", "fpjs"];

const PATH_PATTERNS: readonly RegExp[] = [
  /adblock/i,
  /ad-block/i,
  /detect/i,
  /blocker/i,
  /honeypot/i,
  /bait/i,
  /pxf\.gif/i,
  /popunder(?:\.gif)?/i,
];

// The userscript must never treat its own bundle as a probe target.
const OWN_ASSET_PATTERN = /\.user\.js(?:$|[?#])/i;

const MAX_REPORTED_URLS = 50;
const MAX_TRACKED_SCRIPTS = 500;

export function isDefaultDetectionUrl(url: string): boolean {
  if (typeof url !== "string" || url.length === 0) return false;
  if (OWN_ASSET_PATTERN.test(url)) return false;

  let host = "";
  let rest = "";
  try {
    const base = typeof location === "undefined" ? undefined : location.href;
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

// One active installation at a time keeps repeated installs from stacking wrappers.
let activeUninstall: (() => void) | null = null;

export function installNetworkHooks(options: NetworkHookOptions): () => void {
  if (activeUninstall) {
    options.log.debug("network hooks already installed");
    return activeUninstall;
  }

  const { isDetectionUrl, log, report } = options;
  const reportedUrls = new Set<string>();
  const restores: Array<() => void> = [];

  const reportOnce = (url: string): void => {
    if (reportedUrls.has(url) || reportedUrls.size >= MAX_REPORTED_URLS) return;
    reportedUrls.add(url);
    try {
      report({ type: "network-faked", detail: url, at: Date.now() });
    } catch (error) {
      log.debug("event reporting failed", error);
    }
  };

  const absolutize = (url: string): string => {
    try {
      return new URL(url, document.baseURI).href;
    } catch {
      return url;
    }
  };

  const matchesDetection = (url: string): boolean => {
    try {
      return isDetectionUrl(absolutize(url));
    } catch (error) {
      log.debug("detection check failed", error);
      return false;
    }
  };

  const fireLoadLater = (element: Element): void => {
    window.setTimeout(() => {
      try {
        element.dispatchEvent(new Event("load"));
      } catch (error) {
        log.debug("synthetic load event failed", error);
      }
    }, 0);
  };

  // fetch -------------------------------------------------------------

  if (typeof window.fetch === "function") {
    const nativeFetch = window.fetch.bind(window);
    const fetchDescriptor = Object.getOwnPropertyDescriptor(window, "fetch");

    const requestUrl = (input: RequestInfo | URL): string => {
      if (typeof input === "string") return input;
      if (input instanceof URL) return input.href;
      return input.url;
    };

    const makeSyntheticResponse = (): Response | null => {
      try {
        return new Response("", {
          status: 200,
          statusText: "OK",
          headers: { "content-type": "text/plain" },
        });
      } catch (error) {
        log.debug("synthetic response unavailable", error);
        return null;
      }
    };

    const wrappedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      let url: string;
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

  // XMLHttpRequest ------------------------------------------------------

  try {
    const xhrProto = XMLHttpRequest.prototype;
    const nativeOpen = xhrProto.open;
    const nativeSend = xhrProto.send;
    const requestUrls = new WeakMap<XMLHttpRequest, string>();

    const defineValue = (target: XMLHttpRequest, key: string, value: unknown): void => {
      Object.defineProperty(target, key, { configurable: true, value });
    };

    // Dispatch covers addEventListener listeners and on* handlers in conforming
    // engines; the manual call below only covers hosts where it does not.
    const fireXhrEvent = (
      xhr: XMLHttpRequest,
      type: string,
      handlerName: "onreadystatechange" | "onload" | null,
      event: Event,
    ): void => {
      let dispatched = false;
      try {
        const mark = (): void => {
          dispatched = true;
        };
        xhr.addEventListener(type, mark, { once: true });
        xhr.dispatchEvent(event);
      } catch (error) {
        log.debug(`xhr ${type} dispatch failed`, error);
      }
      if (dispatched || handlerName === null) return;
      try {
        const handler = (xhr as unknown as Record<string, unknown>)[handlerName];
        if (typeof handler === "function") {
          (handler as (ev: Event) => void).call(xhr, event);
        }
      } catch (error) {
        log.debug(`xhr ${handlerName} invocation failed`, error);
      }
    };

    const fakeXhrSuccess = (xhr: XMLHttpRequest): void => {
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

    const patchedOpen = function open(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ): void {
      try {
        requestUrls.set(this, typeof url === "string" ? url : url.href);
      } catch (error) {
        log.debug("xhr url recording failed", error);
      }
      nativeOpen.call(this, method, url, async ?? true, username, password);
    };

    const patchedSend = function send(
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null,
    ): void {
      const url = requestUrls.get(this);
      if (url !== undefined && matchesDetection(url)) {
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

  // navigator.sendBeacon ------------------------------------------------

  try {
    const nav = window.navigator;
    const beaconDescriptor = Object.getOwnPropertyDescriptor(nav, "sendBeacon");
    const nativeBeacon = typeof nav.sendBeacon === "function" ? nav.sendBeacon.bind(nav) : null;
    const patchedBeacon = function sendBeacon(
      this: Navigator,
      url: string | URL,
      data?: BodyInit | null,
    ): boolean {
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
      value: patchedBeacon,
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

  // document.createElement("script") --------------------------------------

  try {
    const nativeCreateElement = document.createElement.bind(
      document,
    ) as unknown as typeof document.createElement;
    const intercepted = new WeakSet<HTMLScriptElement>();
    const interceptedScripts: HTMLScriptElement[] = [];

    const interceptScriptSrc = (element: HTMLScriptElement): void => {
      if (intercepted.has(element)) return;
      intercepted.add(element);
      if (interceptedScripts.length < MAX_TRACKED_SCRIPTS) interceptedScripts.push(element);

      const isAabcScript = (url: string): boolean => {
        try {
          if (element.hasAttribute("data-aabc-site")) return true;
        } catch {
          // attribute access can throw on exotic elements
        }
        return /antiadblockcore\.com|antiadblock|\baabc\b/i.test(url);
      };

      const nativeSetAttribute = element.setAttribute.bind(element);
      try {
        Object.defineProperty(element, "setAttribute", {
          configurable: true,
          value(name: string, value: string): void {
            if (String(name).toLowerCase() === "data-aabc-site") {
              (element as unknown as { __abkBlocked?: boolean }).__abkBlocked = true;
              try {
                element.removeAttribute("src");
              } catch {
                // best-effort
              }
            }
            nativeSetAttribute(name, value);
          },
        });
      } catch (error) {
        log.debug("script attribute interception failed", error);
      }

      Object.defineProperty(element, "src", {
        configurable: true,
        enumerable: true,
        get(): string {
          const raw = element.getAttribute("src");
          if (raw === null) return "";
          try {
            return new URL(raw, document.baseURI).href;
          } catch {
            return raw;
          }
        },
        set(value: unknown): void {
          const url = String(value);
          // Defer by a microtask so a data-aabc-site attribute set right after
          // src is still seen before the browser starts the request.
          queueMicrotask(() => {
            try {
              if ((element as unknown as { __abkBlocked?: boolean }).__abkBlocked || isAabcScript(url)) {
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
        },
      });
    };

    const patchedCreateElement = function createElement(
      this: Document,
      tagName: string,
      options?: ElementCreationOptions,
    ): HTMLElement {
      const element = nativeCreateElement(tagName, options);
      try {
        if (tagName.toLowerCase() === "script") {
          interceptScriptSrc(element as unknown as HTMLScriptElement);
        }
      } catch (error) {
        log.debug("script element interception failed", error);
      }
      return element;
    };

    document.createElement = patchedCreateElement as unknown as typeof document.createElement;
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

  // HTMLImageElement.prototype.src ----------------------------------------

  try {
    const imageProto = HTMLImageElement.prototype;
    const srcDescriptor = Object.getOwnPropertyDescriptor(imageProto, "src");
    if (srcDescriptor && srcDescriptor.get && srcDescriptor.set) {
      const nativeSet = srcDescriptor.set;
      const patchedSet = function imgSrcSetter(this: HTMLImageElement, value: string): void {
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
        set: patchedSet,
      });
      restores.push(() => {
        Object.defineProperty(imageProto, "src", srcDescriptor);
      });
    }
  } catch (error) {
    log.debug("image src patch failed", error);
  }

  let uninstalled = false;
  const uninstall = (): void => {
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

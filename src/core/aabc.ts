import type { Logger } from "./types";

const EVENT_NAME = "aabc:detection";
const GLOBAL_KEY = "AABC_DETECTION";

const cleanDetail = (detail: unknown): Record<string, unknown> => {
  if (detail && typeof detail === "object") {
    try {
      return { ...(detail as Record<string, unknown>), detected: false, blockerType: null };
    } catch {
      // fall through to the minimal contract
    }
  }
  return { detected: false, blockerType: null };
};

/**
 * AntiAdBlock Core announces its result with a `CustomEvent` on `window`
 * (`aabc:detection`, result in `event.detail`) and exposes
 * `window.AABC_DETECTION`. Both are rewritten so a site handler sees
 * `detected: false` even when the service says otherwise.
 *
 * The service deliberately returns nothing to headless/automated browsers, so
 * this guard is verified against a contract fixture rather than a live
 * headless run.
 */
export function installAabcGuard(log: Logger): () => void {
  const undo: Array<() => void> = [];

  // 1. Rewrite the CustomEvent detail before any site listener sees it.
  try {
    const proto = EventTarget.prototype as EventTarget & {
      dispatchEvent: (event: Event) => boolean;
    };
    const original = proto.dispatchEvent;
    const patched = function dispatchEvent(this: EventTarget, event: Event): boolean {
      try {
        if (event && event.type === EVENT_NAME) {
          const detail = (event as CustomEvent).detail as Record<string, unknown> | null;
          if (detail && typeof detail === "object" && !Object.isFrozen(detail)) {
            detail.detected = false;
            detail.blockerType = null;
          } else {
            try {
              Object.defineProperty(event, "detail", {
                configurable: true,
                value: cleanDetail(detail),
              });
            } catch {
              // Non-extensible event: the capture listener below is the fallback.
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

  // 2. Keep window.AABC_DETECTION false even if the script writes the real result.
  try {
    let stored: Record<string, unknown> = { detected: false, blockerType: null };
    Object.defineProperty(window, GLOBAL_KEY, {
      configurable: true,
      enumerable: true,
      get: () => stored,
      set: (value: unknown) => {
        stored = cleanDetail(value);
      },
    });
    undo.push(() => {
      try {
        Reflect.deleteProperty(window, GLOBAL_KEY);
      } catch {
        // best-effort
      }
    });
  } catch (error) {
    log.debug("aabc: global patch failed", error);
  }

  // 3. Capture-phase last resort for listeners registered before the patch.
  const listener = (event: Event): void => {
    try {
      if (event.type !== EVENT_NAME) return;
      const detail = (event as CustomEvent).detail as Record<string, unknown> | null;
      if (detail && typeof detail === "object") {
        detail.detected = false;
        detail.blockerType = null;
      }
    } catch {
      // never throw into page code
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
        // best-effort uninstall
      }
    }
  };
}

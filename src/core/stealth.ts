import type { Logger } from "./types";

type AnyGetter = (this: unknown) => unknown;
type AnyMethod = (this: unknown, ...args: unknown[]) => unknown;

const STYLE_OVERRIDES = new Map<string, string>([
  ["display", "block"],
  ["visibility", "visible"],
  ["opacity", "1"],
  ["width", "300px"],
  ["height", "250px"],
]);

const inlineHides = (element: Element, property: "display" | "visibility"): boolean => {
  try {
    const style = (element as HTMLElement).style;
    if (!style) return false;
    return property === "display" ? style.display === "none" : style.visibility === "hidden";
  } catch {
    return false;
  }
};

const readNumber = (original: AnyGetter | undefined, element: Element): number => {
  try {
    const value = original ? original.call(element) : 0;
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
};

interface Located {
  owner: object;
  original: PropertyDescriptor;
}

const locate = (startProto: object, prop: string): Located | null => {
  let cursor: object | null = startProto;
  while (cursor) {
    const descriptor = Object.getOwnPropertyDescriptor(cursor, prop);
    if (descriptor) return { owner: cursor, original: descriptor };
    cursor = Object.getPrototypeOf(cursor) as object | null;
  }
  return null;
};

export function installStealthHooks(
  isBait: (element: Element) => boolean,
  log: Logger,
): () => void {
  const undo: Array<() => void> = [];

  const safeUndo = (action: () => void, label: string): void => {
    try {
      action();
    } catch (error) {
      log.debug("stealth: uninstall failed", label, error);
    }
  };

  /** Replace an accessor property wherever it is defined on the chain. */
  const patchGetter = (
    startProto: object,
    prop: string,
    replacement: (this: unknown, original: AnyGetter | undefined) => unknown,
  ): void => {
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
      const originalGetter = original.get as unknown as AnyGetter;

      const descriptor: PropertyDescriptor = {
        get: function (this: unknown) {
          try {
            return replacement.call(this, originalGetter);
          } catch (error) {
            log.debug("stealth: hook failed, delegating", prop, error);
            try {
              return originalGetter.call(this);
            } catch {
              return undefined;
            }
          }
        },
        configurable: true,
        enumerable: original.enumerable,
      };
      if (original.set) descriptor.set = original.set;

      Object.defineProperty(owner, prop, descriptor);
      undo.push(() =>
        safeUndo(() => {
          Object.defineProperty(owner, prop, original);
        }, prop),
      );
    } catch (error) {
      log.debug("stealth: patch failed", prop, error);
    }
  };

  /** Replace a prototype method (data property holding a function). */
  const patchMethod = (
    startProto: object,
    prop: string,
    replacement: (this: unknown, original: AnyMethod, args: unknown[]) => unknown,
  ): void => {
    try {
      const located = locate(startProto, prop);
      if (!located || typeof located.original.value !== "function") {
        log.debug("stealth: method not found, skipped", prop);
        return;
      }
      const { owner, original } = located;
      const originalMethod = located.original.value as AnyMethod;

      const descriptor: PropertyDescriptor = {
        value: function (this: unknown, ...args: unknown[]) {
          try {
            return replacement.call(this, originalMethod, args);
          } catch (error) {
            log.debug("stealth: hook failed, delegating", prop, error);
            try {
              return originalMethod.apply(this, args);
            } catch {
              return undefined;
            }
          }
        },
        writable: true,
        configurable: true,
        enumerable: original.enumerable,
      };

      Object.defineProperty(owner, prop, descriptor);
      undo.push(() =>
        safeUndo(() => {
          Object.defineProperty(owner, prop, original);
        }, prop),
      );
    } catch (error) {
      log.debug("stealth: patch failed", prop, error);
    }
  };

  // --- 1. navigator.brave ------------------------------------------------
  try {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    const navProto: object | undefined =
      typeof Navigator !== "undefined" ? Navigator.prototype : undefined;
    if (nav) {
      const protoDescriptor: PropertyDescriptor | undefined = navProto
        ? Object.getOwnPropertyDescriptor(navProto, "brave")
        : undefined;

      if (protoDescriptor && protoDescriptor.configurable) {
        delete (navProto as Record<string, unknown>).brave;
        undo.push(() =>
          safeUndo(() => {
            Object.defineProperty(navProto, "brave", protoDescriptor);
          }, "navigator.brave"),
        );
        log.debug("stealth: navigator.brave removed from prototype");
      }

      if ("brave" in nav) {
        // Try an own delete first: in the simulator the property is configurable.
        try {
          delete (nav as unknown as Record<string, unknown>).brave;
        } catch {
          // non-configurable own property: shadow it below
        }
      }

      if ("brave" in nav) {
        // Could not remove it from the prototype: shadow it with an own
        // undefined property so `navigator.brave` is at least falsy.
        Object.defineProperty(nav, "brave", {
          value: undefined,
          writable: true,
          configurable: true,
          enumerable: false,
        });
        undo.push(() =>
          safeUndo(() => {
            delete (nav as unknown as Record<string, unknown>).brave;
          }, "navigator.brave own property"),
        );
      }

      // Fallback for real Brave: neutralize isBrave on the exposed object.
      const braveObject = (nav as unknown as Record<string, unknown>).brave as
        | { isBrave?: unknown }
        | undefined;
      if (braveObject && typeof braveObject === "object" && typeof braveObject.isBrave === "function") {
        const braveRecord = braveObject as Record<string, unknown>;
        const isBraveDescriptor = Object.getOwnPropertyDescriptor(braveRecord, "isBrave");
        if (!isBraveDescriptor || isBraveDescriptor.configurable) {
          const originalIsBrave = braveRecord.isBrave;
          braveRecord.isBrave = () => Promise.resolve(false);
          undo.push(() =>
            safeUndo(() => {
              braveRecord.isBrave = originalIsBrave;
            }, "isBrave"),
          );
        }
      }
    }
  } catch (error) {
    log.debug("stealth: brave patch failed", error);
  }

  // --- 2. HTMLElement offset metrics -------------------------------------
  const metric = (fakeValue: number, positive: boolean) =>
    function (this: unknown, original: AnyGetter | undefined): number {
      const element = this as Element;
      const real = readNumber(original, element);
      if (!isBait(element)) return real;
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

  // --- 3. Element client metrics -----------------------------------------
  if (typeof Element !== "undefined") {
    patchGetter(Element.prototype, "clientHeight", metric(250, true));
    patchGetter(Element.prototype, "clientWidth", metric(300, true));
  }

  // --- 4. getBoundingClientRect ------------------------------------------
  if (typeof Element !== "undefined") {
    patchMethod(
      Element.prototype,
      "getBoundingClientRect",
      function (this: unknown, original: AnyMethod): unknown {
        const element = this as Element;
        let real: DOMRect;
        try {
          real = original.call(element) as DOMRect;
        } catch {
          return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
        }
        if (!isBait(element)) return real;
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
            toJSON: () => ({ x, y, top, left, right: x + width, bottom: y + height, width, height }),
          };
        }
      },
    );
  }

  // --- 5. checkVisibility -------------------------------------------------
  try {
    if (typeof Element !== "undefined" && typeof Element.prototype.checkVisibility === "function") {
      patchMethod(Element.prototype, "checkVisibility", function (this: unknown, original: AnyMethod, args: unknown[]): boolean {
        const element = this as Element;
        const real = original.apply(element, args) as boolean;
        if (!isBait(element)) return real;
        if (inlineHides(element, "display") || inlineHides(element, "visibility")) return real;
        return real ? real : true;
      });
    }
  } catch (error) {
    log.debug("stealth: checkVisibility patch failed", error);
  }

  // --- 6. window.getComputedStyle ----------------------------------------
  try {
    const originalGetComputedStyle = window.getComputedStyle;
    const wrapped = function getComputedStyle(
      this: unknown,
      element: Element,
      pseudo?: string | null,
    ): CSSStyleDeclaration {
      const real = originalGetComputedStyle.call(window, element, pseudo) as CSSStyleDeclaration;
      try {
        if (pseudo) return real;
        if (!isBait(element)) return real;
        if (inlineHides(element, "display") || inlineHides(element, "visibility")) return real;
        if (real.display !== "none" && real.visibility !== "hidden") return real;
        return new Proxy(real, {
          get(target, prop) {
            if (typeof prop === "string") {
              const override = STYLE_OVERRIDES.get(prop);
              if (override !== undefined) return override;
              if (prop === "getPropertyValue") {
                return (name: string): string => {
                  const overrideValue = STYLE_OVERRIDES.get(String(name).toLowerCase());
                  return overrideValue !== undefined
                    ? overrideValue
                    : target.getPropertyValue(name);
                };
              }
            }
            const value = Reflect.get(target, prop, target);
            return typeof value === "function" ? value.bind(target) : value;
          },
          set(target, prop, value) {
            return Reflect.set(target, prop, value, target);
          },
        });
      } catch (error) {
        log.debug("stealth: getComputedStyle hook failed", error);
        return real;
      }
    };
    Object.defineProperty(wrapped, "name", { value: "getComputedStyle", configurable: true });
    (window as unknown as Record<string, unknown>).getComputedStyle = wrapped;
    undo.push(() =>
      safeUndo(() => {
        (window as unknown as Record<string, unknown>).getComputedStyle = originalGetComputedStyle;
      }, "getComputedStyle"),
    );
  } catch (error) {
    log.debug("stealth: getComputedStyle patch failed", error);
  }

  return () => {
    for (const restore of undo) restore();
    undo.length = 0;
  };
}

const RESTORE_PROPERTIES = [
  "overflow",
  "overflow-x",
  "overflow-y",
  "position",
  "filter",
  "backdrop-filter",
  "pointer-events",
  "user-select",
  "height",
  "padding-right",
] as const;

const WALL_CLASSES = [
  "modal-open",
  "no-scroll",
  "noscroll",
  "overflow-hidden",
  "adblock-active",
  "adblock-detected",
  "adblocker-active",
  "blocked",
  "locked",
] as const;

function clearInlineStyles(element: HTMLElement): void {
  const style = element.style;
  for (const property of RESTORE_PROPERTIES) {
    style.removeProperty(property);
  }
}

function clearWallClasses(element: HTMLElement): void {
  for (const cls of WALL_CLASSES) {
    element.classList.remove(cls);
  }
}

/**
 * Clear scroll locks and visual filters applied by adblock walls. Idempotent
 * and fail-open: never touches the rest of the style attribute or unrelated
 * classes.
 */
export function restorePageState(): void {
  try {
    const targets = [document.documentElement, document.body];
    for (const element of targets) {
      if (!element) continue;
      clearInlineStyles(element);
      clearWallClasses(element);
    }
  } catch {
    // Fail open: page must keep working even if style access throws.
  }
}

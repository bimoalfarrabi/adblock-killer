import type { Settings } from "./types";

const STORAGE_KEY = "adblock-killer:settings";

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  debug: false,
  aggressive: false,
  disabledAdapters: [],
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode and sandboxed frames can reject storage access.
  }
}

import type { GuardEvent, GuardEventType, Logger, Settings } from "../core/types";

export interface PanelOptions {
  getEvents: () => GuardEvent[];
  settings: Settings;
  log: Logger;
}

const MAX_EVENTS = 20;
const REFRESH_MS = 1000;
const DETAIL_LIMIT = 48;

const COUNTED: readonly GuardEventType[] = [
  "overlay-removed",
  "network-faked",
  "bait-neutralized",
  "style-restored",
];

interface PanelState {
  host: HTMLDivElement;
  stateLine: HTMLDivElement;
  countsLine: HTMLDivElement;
  list: HTMLDivElement;
  options: PanelOptions;
  visible: boolean;
  timer: number | null;
}

let state: PanelState | null = null;
let keyListenerInstalled = false;

function getEvents(options: PanelOptions): GuardEvent[] {
  try {
    return options.getEvents();
  } catch {
    return [];
  }
}

function formatTime(at: number): string {
  return new Date(at).toISOString().slice(11, 19);
}

function shorten(detail: string): string {
  return detail.length > DETAIL_LIMIT ? `${detail.slice(0, DETAIL_LIMIT)}...` : detail;
}

function refresh(s: PanelState): void {
  try {
    const events = getEvents(s.options);
    s.stateLine.textContent = `enabled: ${s.options.settings.enabled ? "on" : "off"}`;
    s.countsLine.textContent = COUNTED.map(
      (type) => `${type}: ${events.filter((event) => event.type === type).length}`,
    ).join("  ");
    s.list.textContent = events
      .slice(-MAX_EVENTS)
      .map((event) => `${formatTime(event.at)} ${event.type} ${shorten(event.detail)}`)
      .join("\n");
  } catch {
    // Diagnostics only: never let a render error surface.
  }
}

function show(s: PanelState): void {
  s.visible = true;
  s.host.hidden = false;
  refresh(s);
  if (s.timer === null) {
    s.timer = window.setInterval(() => {
      if (s.visible) refresh(s);
    }, REFRESH_MS);
  }
}

function hide(s: PanelState): void {
  s.visible = false;
  s.host.hidden = true;
  if (s.timer !== null) {
    window.clearInterval(s.timer);
    s.timer = null;
  }
}

function onKeyDown(event: KeyboardEvent): void {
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

function buildPanel(options: PanelOptions): PanelState {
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
    "pointer-events:auto",
  ].join(";");

  const header = document.createElement("div");
  header.style.cssText = "display:flex;justify-content:space-between;gap:12px;margin-bottom:6px";
  const title = document.createElement("strong");
  title.textContent =
    typeof __ABK_VERSION__ === "string" ? `AdBlock Killer v${__ABK_VERSION__}` : "AdBlock Killer";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "x";
  close.setAttribute("aria-label", "Close debug panel");
  close.style.cssText =
    "background:none;border:none;color:#e6e6e6;cursor:pointer;font:inherit;padding:0 4px";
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

export function installPanel(options: PanelOptions): void {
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
    // Fail open: the panel is diagnostics only.
  }
}

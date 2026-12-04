import type { Logger } from "./types";

const PREFIX = "[adblock-killer]";

export function createLogger(isDebug: () => boolean): Logger {
  const emit = (level: "debug" | "info" | "warn" | "error", args: unknown[]): void => {
    if (level === "debug" && !isDebug()) return;
    const sink = console[level];
    if (typeof sink === "function") sink.apply(console, [PREFIX, ...args]);
  };

  return {
    debug: (...args) => emit("debug", args),
    info: (...args) => emit("info", args),
    warn: (...args) => emit("warn", args),
    error: (...args) => emit("error", args),
  };
}

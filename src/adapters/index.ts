import type { SiteAdapter } from "../core/types";
import { antiadblockAdapter } from "./antiadblock";
import { genericAdapter } from "./generic";
import { intercelestialAdapter } from "./intercelestial";
import { linegeeAdapter } from "./linegee";

export const adapters: SiteAdapter[] = [
  intercelestialAdapter,
  linegeeAdapter,
  antiadblockAdapter,
  genericAdapter,
];

export function resolveAdapter(url: URL, disabled: string[] = []): SiteAdapter | null {
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  for (const adapter of adapters) {
    if (disabled.includes(adapter.id)) continue;
    if (adapter.match(url)) return adapter;
  }
  if (!disabled.includes(genericAdapter.id)) return genericAdapter;
  return null;
}

import { encodeState } from "@/lib/sky/urlstate";
import { useSkyStore } from "./sky";

/** Query string describing the current view, location, time and selection. */
export function currentQuery(): string {
  const s = useSkyStore.getState();
  return encodeState({
    location: s.location,
    simMs: s.clock.live ? null : s.clock.simMs,
    view: s.view,
    selected: s.selected,
  });
}

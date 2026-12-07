import { create } from "zustand";
import { DEFAULT_VIEW, normalizeView, type View } from "@/lib/sky/camera";
import { goLive, liveClock, tick, type Clock } from "@/lib/sky/clock";
import type { Star } from "@/lib/sky/catalog";
import type { Messier } from "@/lib/sky/messier";
import type { ObjectRef } from "@/lib/sky/describe";

import type { LayerKey, Layers } from "@/lib/persist";
import { GREENWICH, LOCATION_RANK, type Location, type LocationSource } from "@/lib/geo/location";

interface SkyState {
  view: View;
  clock: Clock;
  location: Location;
  showConstellations: boolean;
  showMessier: boolean;
  showGround: boolean;
  showPlanets: boolean;
  showMilkyWay: boolean;
  showDaylight: boolean;
  toggleLayer: (k: LayerKey) => void;
  setLayers: (l: Partial<Layers>) => void;
  selected: ObjectRef | null;
  /** Set by search. The engine points the camera at it, then clears it. */
  centerRequest: ObjectRef | null;
  requestCenter: (o: ObjectRef | null) => void;
  stars: Map<number, Star>;
  messier: Map<string, Messier>;
  setView: (v: View) => void;
  setClock: (fn: (c: Clock) => Clock) => void;
  advance: (dtMs: number) => void;
  goLive: () => void;
  locationSource: LocationSource;
  /** Set a location. Automatic sources never override a higher-ranked one. */
  setLocation: (l: Location, source?: LocationSource) => void;
  toggleConstellations: () => void;
  setSelected: (o: ObjectRef | null) => void;
  setStars: (s: Map<number, Star>) => void;
  setMessier: (m: Map<string, Messier>) => void;
  toggleMessier: () => void;
  toggleGround: () => void;
}

export const useSkyStore = create<SkyState>((set) => ({
  view: DEFAULT_VIEW,
  clock: liveClock(Date.now()),
  location: GREENWICH,
  locationSource: "default",
  showConstellations: true,
  showMessier: true,
  showGround: true,
  showPlanets: true,
  showMilkyWay: true,
  showDaylight: true,
  toggleLayer: (k) => set((s) => ({ [k]: !s[k] })),
  setLayers: (l) => set(l),
  selected: null,
  centerRequest: null,
  requestCenter: (centerRequest) => set({ centerRequest }),
  stars: new Map(),
  messier: new Map(),
  setView: (v) => set({ view: normalizeView(v) }),
  setClock: (fn) => set((s) => ({ clock: fn(s.clock) })),
  advance: (dtMs) => set((s) => ({ clock: tick(s.clock, dtMs, Date.now()) })),
  goLive: () => set({ clock: goLive(Date.now()) }),
  setLocation: (location, source = "manual") =>
    set((s) =>
      LOCATION_RANK[source] >= LOCATION_RANK[s.locationSource] ? { location, locationSource: source } : {},
    ),
  toggleConstellations: () => set((s) => ({ showConstellations: !s.showConstellations })),
  setSelected: (selected) => set({ selected }),
  setStars: (stars) => set({ stars }),
  setMessier: (messier) => set({ messier }),
  toggleGround: () => set((s) => ({ showGround: !s.showGround })),
  toggleMessier: () => set((s) => ({ showMessier: !s.showMessier })),
}));

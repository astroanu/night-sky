import { create } from "zustand";
import { DEFAULT_VIEW, normalizeView, type View } from "@/lib/sky/camera";
import { goLive, liveClock, tick, type Clock } from "@/lib/sky/clock";
import type { Star } from "@/lib/sky/catalog";
import type { Messier } from "@/lib/sky/messier";
import type { ObjectRef } from "@/lib/sky/describe";

export interface Location {
  lat: number;
  lon: number;
  label: string;
}

export const GREENWICH: Location = { lat: 51.4769, lon: 0, label: "Greenwich" };

interface SkyState {
  view: View;
  clock: Clock;
  location: Location;
  showConstellations: boolean;
  showMessier: boolean;
  selected: ObjectRef | null;
  stars: Map<number, Star>;
  messier: Map<string, Messier>;
  setView: (v: View) => void;
  setClock: (fn: (c: Clock) => Clock) => void;
  advance: (dtMs: number) => void;
  goLive: () => void;
  setLocation: (l: Location) => void;
  toggleConstellations: () => void;
  setSelected: (o: ObjectRef | null) => void;
  setStars: (s: Map<number, Star>) => void;
  setMessier: (m: Map<string, Messier>) => void;
  toggleMessier: () => void;
}

export const useSkyStore = create<SkyState>((set) => ({
  view: DEFAULT_VIEW,
  clock: liveClock(Date.now()),
  location: GREENWICH,
  showConstellations: true,
  showMessier: true,
  selected: null,
  stars: new Map(),
  messier: new Map(),
  setView: (v) => set({ view: normalizeView(v) }),
  setClock: (fn) => set((s) => ({ clock: fn(s.clock) })),
  advance: (dtMs) => set((s) => ({ clock: tick(s.clock, dtMs, Date.now()) })),
  goLive: () => set({ clock: goLive(Date.now()) }),
  setLocation: (location) => set({ location }),
  toggleConstellations: () => set((s) => ({ showConstellations: !s.showConstellations })),
  setSelected: (selected) => set({ selected }),
  setStars: (stars) => set({ stars }),
  setMessier: (messier) => set({ messier }),
  toggleMessier: () => set((s) => ({ showMessier: !s.showMessier })),
}));

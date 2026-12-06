import { create } from "zustand";
import { DEFAULT_VIEW, normalizeView, type View } from "@/lib/sky/camera";
import { goLive, liveClock, tick, type Clock } from "@/lib/sky/clock";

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
  setView: (v: View) => void;
  setClock: (fn: (c: Clock) => Clock) => void;
  advance: (dtMs: number) => void;
  goLive: () => void;
  setLocation: (l: Location) => void;
  toggleConstellations: () => void;
}

export const useSkyStore = create<SkyState>((set) => ({
  view: DEFAULT_VIEW,
  clock: liveClock(Date.now()),
  location: GREENWICH,
  showConstellations: true,
  setView: (v) => set({ view: normalizeView(v) }),
  setClock: (fn) => set((s) => ({ clock: fn(s.clock) })),
  advance: (dtMs) => set((s) => ({ clock: tick(s.clock, dtMs, Date.now()) })),
  goLive: () => set({ clock: goLive(Date.now()) }),
  setLocation: (location) => set({ location }),
  toggleConstellations: () => set((s) => ({ showConstellations: !s.showConstellations })),
}));

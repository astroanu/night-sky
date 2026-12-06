import { lonLatToEqj, type Vec3 } from "../astro/coords";

export interface RawMessier {
  id: string;
  name: string;
  desig: string;
  type: string;
  mag: number;
  dim: string;
  lon: number;
  lat: number;
}

export interface Messier {
  id: string;
  eqj: Vec3;
  desig: string;
  type: string;
  mag: number;
  /** Apparent size in arcminutes as "major" or "majorxminor". */
  dim: string;
  commonName: string;
}

const COMMON_NAMES: Record<string, string> = {
  M1: "Crab Nebula",
  M8: "Lagoon Nebula",
  M11: "Wild Duck Cluster",
  M13: "Hercules Globular Cluster",
  M16: "Eagle Nebula",
  M17: "Omega Nebula",
  M20: "Trifid Nebula",
  M27: "Dumbbell Nebula",
  M31: "Andromeda Galaxy",
  M33: "Triangulum Galaxy",
  M42: "Orion Nebula",
  M43: "De Mairan's Nebula",
  M44: "Beehive Cluster",
  M45: "Pleiades",
  M51: "Whirlpool Galaxy",
  M57: "Ring Nebula",
  M63: "Sunflower Galaxy",
  M64: "Black Eye Galaxy",
  M81: "Bode's Galaxy",
  M82: "Cigar Galaxy",
  M97: "Owl Nebula",
  M101: "Pinwheel Galaxy",
  M104: "Sombrero Galaxy",
};

const TYPE_NAMES: Record<string, string> = {
  s: "Spiral galaxy",
  e: "Elliptical galaxy",
  i: "Irregular galaxy",
  gc: "Globular cluster",
  oc: "Open cluster",
  pn: "Planetary nebula",
  snr: "Supernova remnant",
  sfr: "Star-forming nebula",
  rn: "Reflection nebula",
  pos: "Star cloud or asterism",
};

export const messierTypeName = (type: string) => TYPE_NAMES[type] ?? "Deep sky object";

export function parseMessier(raw: RawMessier[]): Messier[] {
  return raw.map((r) => ({
    id: r.id,
    eqj: lonLatToEqj(r.lon, r.lat),
    desig: r.desig,
    type: r.type,
    mag: r.mag,
    dim: r.dim,
    commonName: COMMON_NAMES[r.id] ?? "",
  }));
}

/** RGB color for a deep sky object's marker, by type. */
export function messierColor(type: string): [number, number, number] {
  if (type === "s" || type === "e" || type === "i") return [1.0, 0.7, 0.55];
  if (type === "gc" || type === "oc" || type === "pos") return [1.0, 0.92, 0.6];
  return [0.55, 1.0, 0.8]; // nebulae
}

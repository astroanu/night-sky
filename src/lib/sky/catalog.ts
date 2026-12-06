import { lonLatToEqj, type Vec3 } from "../astro/coords";

export interface Star {
  id: number;
  eqj: Vec3;
  mag: number;
  bv: number;
  name: string;
  desig: string;
  con: string;
}

export interface RawStars {
  columns: string[];
  rows: Array<[number, number, number, number, number, string, string, string]>;
}

export function parseStars(raw: RawStars): Star[] {
  return raw.rows.map(([id, lon, lat, mag, bv, name, desig, con]) => ({
    id,
    eqj: lonLatToEqj(lon, lat),
    mag,
    bv,
    name,
    desig,
    con,
  }));
}

export interface RawConstellation {
  id: string;
  lines: Array<Array<[number, number]>>;
}

/** Flatten polylines into segment endpoint pairs: [a0, a1, b0, b1, ...] as EQJ vectors. */
export function constellationSegments(raw: RawConstellation[]): Vec3[] {
  const out: Vec3[] = [];
  for (const c of raw) {
    for (const line of c.lines) {
      for (let i = 0; i < line.length - 1; i++) {
        out.push(lonLatToEqj(line[i][0], line[i][1]), lonLatToEqj(line[i + 1][0], line[i + 1][1]));
      }
    }
  }
  return out;
}

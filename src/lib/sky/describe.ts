import * as Astronomy from "astronomy-engine";
import { applyMat3, eqjToSceneMatrix, sceneToAltAz } from "../astro/coords";
import { computeBody, type BodyId } from "../astro/bodies";
import { nextRiseSet } from "../astro/risetset";
import { bvToClass } from "./color";
import { formatDateTime } from "./format";
import type { Star } from "./catalog";
import { messierTypeName, type Messier } from "./messier";

export type ObjectRef =
  | { kind: "star"; id: number }
  | { kind: "body"; id: BodyId }
  | { kind: "dso"; id: string };

export interface Row {
  label: string;
  value: string;
}

export interface Description {
  title: string;
  subtitle: string;
  rows: Row[];
}

export interface Observation {
  date: Date;
  lat: number;
  lon: number;
  /** Zone offset in minutes east of UTC, used for rise and set times. */
  offsetMin: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatRa(hours: number): string {
  const total = Math.round(((hours % 24) + 24) % 24 * 3600) % 86400;
  return `${Math.floor(total / 3600)}h ${pad(Math.floor((total % 3600) / 60))}m ${pad(total % 60)}s`;
}

export function formatDec(deg: number): string {
  const sign = deg < 0 ? "-" : "+";
  const total = Math.round(Math.abs(deg) * 3600);
  return `${sign}${Math.floor(total / 3600)}° ${pad(Math.floor((total % 3600) / 60))}′ ${pad(total % 60)}″`;
}

export function formatAltAz(altitude: number, azimuth: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dir = dirs[Math.round(azimuth / 45) % 8];
  return `${altitude.toFixed(1)}° alt, ${azimuth.toFixed(1)}° az (${dir})`;
}

export function moonPhaseName(phaseDeg: number): string {
  const p = ((phaseDeg % 360) + 360) % 360;
  const names = [
    "New Moon",
    "Waxing Crescent",
    "First Quarter",
    "Waxing Gibbous",
    "Full Moon",
    "Waning Gibbous",
    "Last Quarter",
    "Waning Crescent",
  ];
  return names[Math.round(p / 45) % 8];
}

export function formatMagnitude(mag: number): string {
  return mag.toFixed(2);
}

const riseSetRows = (rise: Date | null, set: Date | null, offsetMin: number): Row[] => [
  { label: "Rises", value: rise ? formatDateTime(rise.getTime(), offsetMin) : "none in next 24 h" },
  { label: "Sets", value: set ? formatDateTime(set.getTime(), offsetMin) : "none in next 24 h" },
];

export function describeStar(star: Star, obs: Observation): Description {
  const raHours = (Math.atan2(star.eqj[1], star.eqj[0]) * 12) / Math.PI;
  const decDeg = (Math.asin(star.eqj[2]) * 180) / Math.PI;
  const aa = sceneToAltAz(applyMat3(eqjToSceneMatrix(obs.date, obs.lat, obs.lon), star.eqj));
  const rs = nextRiseSet({ kind: "fixed", raHours: (raHours + 24) % 24, decDeg }, obs.date, obs.lat, obs.lon);
  return {
    title: star.name || star.desig || `HIP ${star.id}`,
    subtitle: star.name && star.desig ? star.desig : "Star",
    rows: [
      { label: "Type", value: "Star" },
      { label: "Magnitude", value: formatMagnitude(star.mag) },
      { label: "Color", value: bvToClass(star.bv) },
      { label: "RA (J2000)", value: formatRa(raHours) },
      { label: "Dec (J2000)", value: formatDec(decDeg) },
      { label: "Now", value: formatAltAz(aa.altitude, aa.azimuth) },
      ...riseSetRows(rs.rise, rs.set, obs.offsetMin),
    ],
  };
}

export function describeBody(id: BodyId, obs: Observation): Description {
  const b = computeBody(id, obs.date, obs.lat, obs.lon);
  const raHours = (Math.atan2(b.eqj[1], b.eqj[0]) * 12) / Math.PI;
  const decDeg = (Math.asin(b.eqj[2]) * 180) / Math.PI;
  const aa = sceneToAltAz(applyMat3(eqjToSceneMatrix(obs.date, obs.lat, obs.lon), b.eqj));
  const rs = nextRiseSet({ kind: "body", id }, obs.date, obs.lat, obs.lon);
  const rows: Row[] = [
    { label: "Type", value: id === "Sun" ? "Star (our Sun)" : id === "Moon" ? "Natural satellite" : "Planet" },
    { label: "Magnitude", value: formatMagnitude(b.mag) },
  ];
  if (id === "Moon") {
    rows.push(
      { label: "Phase", value: moonPhaseName(Astronomy.MoonPhase(obs.date)) },
      { label: "Illuminated", value: `${Math.round(b.illumination * 100)}%` },
      { label: "Distance", value: `${Math.round(b.distanceAu * Astronomy.KM_PER_AU).toLocaleString("en-US")} km` },
    );
  } else {
    rows.push({ label: "Distance", value: `${b.distanceAu.toFixed(3)} AU` });
    if (id !== "Sun") rows.push({ label: "Illuminated", value: `${Math.round(b.illumination * 100)}%` });
  }
  rows.push(
    { label: "RA (J2000)", value: formatRa(raHours) },
    { label: "Dec (J2000)", value: formatDec(decDeg) },
    { label: "Now", value: formatAltAz(aa.altitude, aa.azimuth) },
    ...riseSetRows(rs.rise, rs.set, obs.offsetMin),
  );
  return { title: id, subtitle: id === "Sun" || id === "Moon" ? "" : "Planet", rows };
}

export function formatSize(dim: string): string {
  const parts = dim.split("x").map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (parts.length === 0) return "unknown";
  return parts.map((n) => `${n}′`).join(" × ");
}

export function describeDso(m: Messier, obs: Observation): Description {
  const raHours = (Math.atan2(m.eqj[1], m.eqj[0]) * 12) / Math.PI;
  const decDeg = (Math.asin(m.eqj[2]) * 180) / Math.PI;
  const aa = sceneToAltAz(applyMat3(eqjToSceneMatrix(obs.date, obs.lat, obs.lon), m.eqj));
  const rs = nextRiseSet({ kind: "fixed", raHours: (raHours + 24) % 24, decDeg }, obs.date, obs.lat, obs.lon);
  return {
    title: m.commonName ? `${m.id} ${m.commonName}` : m.id,
    subtitle: m.desig,
    rows: [
      { label: "Type", value: messierTypeName(m.type) },
      { label: "Magnitude", value: formatMagnitude(m.mag) },
      { label: "Size", value: formatSize(m.dim) },
      { label: "RA (J2000)", value: formatRa(raHours) },
      { label: "Dec (J2000)", value: formatDec(decDeg) },
      { label: "Now", value: formatAltAz(aa.altitude, aa.azimuth) },
      ...riseSetRows(rs.rise, rs.set, obs.offsetMin),
    ],
  };
}

export interface Catalogs {
  stars: Map<number, Star>;
  messier: Map<string, Messier>;
}

export function describeObject(ref: ObjectRef, cat: Catalogs, obs: Observation): Description | null {
  if (ref.kind === "body") return describeBody(ref.id, obs);
  if (ref.kind === "dso") {
    const m = cat.messier.get(ref.id);
    return m ? describeDso(m, obs) : null;
  }
  const star = cat.stars.get(ref.id);
  return star ? describeStar(star, obs) : null;
}

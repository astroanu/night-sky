import { BODY_IDS, type BodyId } from "../astro/bodies";
import type { Location } from "../geo/location";
import { normalizeView, type View } from "./camera";
import type { ObjectRef } from "./describe";

export interface ShareState {
  location: Location;
  /** Simulated time in ms, or null when following the wall clock. */
  simMs: number | null;
  view: View;
  selected: ObjectRef | null;
}

export interface DecodedState {
  location?: Location;
  simMs?: number;
  view?: Partial<View>;
  selected?: ObjectRef;
}

const num = (v: string | null): number | null => {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function encodeRef(ref: ObjectRef): string {
  return `${ref.kind}-${ref.id}`;
}

export function decodeRef(s: string | null): ObjectRef | null {
  if (!s) return null;
  const i = s.indexOf("-");
  if (i < 0) return null;
  const kind = s.slice(0, i);
  const id = s.slice(i + 1);
  if (kind === "star") {
    const n = Number(id);
    return Number.isInteger(n) && n > 0 ? { kind: "star", id: n } : null;
  }
  if (kind === "body") return BODY_IDS.includes(id as BodyId) ? { kind: "body", id: id as BodyId } : null;
  if (kind === "dso") return /^M\d{1,3}$/.test(id) ? { kind: "dso", id } : null;
  return null;
}

const validZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export function encodeState(s: ShareState): string {
  const p = new URLSearchParams();
  p.set("lat", s.location.lat.toFixed(4));
  p.set("lon", s.location.lon.toFixed(4));
  p.set("tz", s.location.tz);
  p.set("loc", s.location.label);
  if (s.simMs !== null) p.set("t", new Date(Math.round(s.simMs / 60000) * 60000).toISOString().slice(0, 16) + "Z");
  p.set("az", s.view.yaw.toFixed(1));
  p.set("alt", s.view.pitch.toFixed(1));
  p.set("fov", s.view.fov.toFixed(s.view.fov < 10 ? 2 : 1));
  if (s.selected) p.set("o", encodeRef(s.selected));
  return p.toString();
}

/** Parse a query string. Invalid or missing fields are simply omitted. */
export function decodeState(search: string): DecodedState {
  const p = new URLSearchParams(search);
  const out: DecodedState = {};

  const lat = num(p.get("lat"));
  const lon = num(p.get("lon"));
  if (lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    const tz = p.get("tz");
    out.location = {
      lat,
      lon,
      label: (p.get("loc") ?? "").slice(0, 80) || "Shared location",
      tz: tz && validZone(tz) ? tz : "UTC",
    };
  }

  const t = p.get("t");
  if (t && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) {
    const ms = Date.parse(t.endsWith("Z") ? t : `${t}Z`);
    if (Number.isFinite(ms)) out.simMs = ms;
  }

  const yaw = num(p.get("az"));
  const pitch = num(p.get("alt"));
  const fov = num(p.get("fov"));
  if (yaw !== null || pitch !== null || fov !== null) {
    const full = normalizeView({ yaw: yaw ?? 180, pitch: pitch ?? 30, fov: fov ?? 60 });
    out.view = {
      ...(yaw !== null && { yaw: full.yaw }),
      ...(pitch !== null && { pitch: full.pitch }),
      ...(fov !== null && { fov: full.fov }),
    };
  }

  const ref = decodeRef(p.get("o"));
  if (ref) out.selected = ref;
  return out;
}

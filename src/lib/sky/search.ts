import { BODY_IDS } from "../astro/bodies";
import type { Star } from "./catalog";
import type { ObjectRef } from "./describe";
import type { Messier } from "./messier";

export interface SearchEntry {
  ref: ObjectRef;
  label: string;
  detail: string;
  /** Lowercase text matched against the query. */
  keys: string[];
  /** Lower ranks first among equal matches. */
  rank: number;
}

export function buildIndex(stars: Iterable<Star>, messier: Iterable<Messier>): SearchEntry[] {
  const out: SearchEntry[] = BODY_IDS.map((id) => ({
    ref: { kind: "body", id },
    label: id,
    detail: id === "Sun" || id === "Moon" ? "" : "Planet",
    keys: [id.toLowerCase()],
    rank: -30,
  }));
  for (const m of messier) {
    out.push({
      ref: { kind: "dso", id: m.id },
      label: m.commonName ? `${m.id} ${m.commonName}` : m.id,
      detail: "Deep sky",
      keys: [m.id.toLowerCase(), m.commonName.toLowerCase(), m.desig.toLowerCase()].filter(Boolean),
      rank: m.mag,
    });
  }
  for (const s of stars) {
    if (!s.name) continue; // unnamed stars are not searchable by name
    out.push({
      ref: { kind: "star", id: s.id },
      label: s.name,
      detail: s.desig ? `Star, ${s.desig}` : "Star",
      keys: [s.name.toLowerCase(), s.desig.toLowerCase()].filter(Boolean),
      rank: s.mag,
    });
  }
  return out;
}

/** Prefix matches first, then substring matches, each ordered by brightness. */
export function searchIndex(index: SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: Array<{ e: SearchEntry; score: number }> = [];
  for (const e of index) {
    let score = -1;
    for (const k of e.keys) {
      if (k === q) score = Math.max(score, 3);
      else if (k.startsWith(q)) score = Math.max(score, 2);
      else if (k.includes(q)) score = Math.max(score, 1);
    }
    if (score > 0) scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score || a.e.rank - b.e.rank);
  return scored.slice(0, limit).map((x) => x.e);
}

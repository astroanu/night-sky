export interface Place {
  name: string;
  admin1: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
}

interface OpenMeteoResult {
  name?: unknown;
  admin1?: unknown;
  country?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  timezone?: unknown;
}

/** Normalize an Open-Meteo geocoding response. Drops entries without valid coordinates. */
export function normalizeGeocode(json: unknown): Place[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: Place[] = [];
  for (const r of results as OpenMeteoResult[]) {
    const lat = Number(r.latitude);
    const lon = Number(r.longitude);
    if (typeof r.name !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    out.push({
      name: r.name,
      admin1: typeof r.admin1 === "string" ? r.admin1 : "",
      country: typeof r.country === "string" ? r.country : "",
      lat,
      lon,
      timezone: typeof r.timezone === "string" ? r.timezone : "UTC",
    });
  }
  return out;
}

export function placeLabel(p: Pick<Place, "name" | "admin1" | "country">): string {
  return [p.name, p.admin1, p.country].filter(Boolean).join(", ");
}

/** Validate and trim a search query. Returns null when unusable. */
export function cleanQuery(q: string | null): string | null {
  const t = (q ?? "").trim();
  if (t.length < 2 || t.length > 80) return null;
  return t;
}

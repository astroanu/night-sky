export interface Location {
  lat: number;
  lon: number;
  label: string;
  /** IANA time zone, used to display local time. */
  tz: string;
}

export const GREENWICH: Location = { lat: 51.4769, lon: 0, label: "Greenwich", tz: "Europe/London" };

export const SAVED_LOCATION_KEY = "night-sky:location";

/** Parse a location from storage. Returns null for anything malformed. */
export function parseLocation(json: string | null): Location | null {
  if (!json) return null;
  try {
    const o = JSON.parse(json) as Partial<Location>;
    if (
      typeof o.lat !== "number" || typeof o.lon !== "number" ||
      !Number.isFinite(o.lat) || !Number.isFinite(o.lon) ||
      Math.abs(o.lat) > 90 || Math.abs(o.lon) > 180
    ) return null;
    return { lat: o.lat, lon: o.lon, label: typeof o.label === "string" ? o.label : "Saved location", tz: typeof o.tz === "string" ? o.tz : "UTC" };
  } catch {
    return null;
  }
}

export type LocationSource = "default" | "ip" | "geolocation" | "saved" | "url" | "manual";

/** Higher rank wins. A manual choice is never replaced by automatic detection. */
export const LOCATION_RANK: Record<LocationSource, number> = {
  default: 0,
  ip: 1,
  geolocation: 2,
  saved: 3,
  url: 4,
  manual: 5,
};

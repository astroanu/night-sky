export interface IpLocation {
  lat: number;
  lon: number;
  city: string;
  timezone: string;
}

type HeaderGetter = { get(name: string): string | null };

/** Approximate location from Vercel's IP geolocation headers, or null if absent or invalid. */
export function locationFromHeaders(h: HeaderGetter): IpLocation | null {
  const lat = parseFloat(h.get("x-vercel-ip-latitude") ?? "");
  const lon = parseFloat(h.get("x-vercel-ip-longitude") ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  let city = h.get("x-vercel-ip-city") ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep the raw value
  }
  return { lat, lon, city, timezone: h.get("x-vercel-ip-timezone") || "UTC" };
}

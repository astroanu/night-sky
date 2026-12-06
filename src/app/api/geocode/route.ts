import { cleanQuery, normalizeGeocode } from "@/lib/geo/geocode";

const UPSTREAM = "https://geocoding-api.open-meteo.com/v1/search";

/** City search. Proxies Open-Meteo so the provider can change without touching the client. */
export async function GET(request: Request) {
  const q = cleanQuery(new URL(request.url).searchParams.get("q"));
  if (!q) return Response.json({ places: [] }, { status: 400 });

  const url = `${UPSTREAM}?${new URLSearchParams({ name: q, count: "8", language: "en", format: "json" })}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return Response.json({ places: [], error: "upstream" }, { status: 502 });
    return Response.json(
      { places: normalizeGeocode(await res.json()) },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return Response.json({ places: [], error: "upstream" }, { status: 502 });
  }
}

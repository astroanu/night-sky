import { isValidTitle, normalizeSummary } from "@/lib/wiki";

const UPSTREAM = "https://en.wikipedia.org/api/rest_v1/page/summary/";

/**
 * Looks up a Wikipedia summary (thumbnail and page link) for the first matching title.
 * Proxied so responses can be cached at the edge and the client never calls Wikipedia directly.
 */
export async function GET(request: Request) {
  const titles = new URL(request.url).searchParams.getAll("t").slice(0, 3);
  if (titles.length === 0 || !titles.every(isValidTitle)) return Response.json({ page: null }, { status: 400 });

  for (const title of titles) {
    try {
      const res = await fetch(`${UPSTREAM}${encodeURIComponent(title.replaceAll(" ", "_"))}`, {
        headers: { "User-Agent": "night-sky-app/1.0", Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      });
      if (res.status === 404) continue;
      if (!res.ok) return Response.json({ page: null, error: "upstream" }, { status: 502 });
      const page = normalizeSummary(await res.json());
      if (page) {
        return Response.json({ page }, { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" } });
      }
    } catch {
      return Response.json({ page: null, error: "upstream" }, { status: 502 });
    }
  }
  return Response.json({ page: null }, { headers: { "Cache-Control": "public, s-maxage=86400" } });
}

import { locationFromHeaders } from "@/lib/geo/ip";

/** Approximate location from the host's IP geolocation headers. No prompt, may be wrong behind a VPN. */
export async function GET(request: Request) {
  return Response.json(
    { location: locationFromHeaders(request.headers) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

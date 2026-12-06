import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as geocode } from "./geocode/route";
import { GET as locate } from "./locate/route";

afterEach(() => vi.unstubAllGlobals());

describe("/api/geocode", () => {
  it("rejects short queries without calling upstream", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const res = await geocode(new Request("http://x/api/geocode?q=a"));
    expect(res.status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it("returns normalized places and caches", async () => {
    const f = vi.fn(async () =>
      Response.json({ results: [{ name: "Amsterdam", country: "Netherlands", latitude: 52.37, longitude: 4.89, timezone: "Europe/Amsterdam" }] }),
    );
    vi.stubGlobal("fetch", f);
    const res = await geocode(new Request("http://x/api/geocode?q=Amsterdam"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage");
    const body = await res.json();
    expect(body.places).toHaveLength(1);
    expect(body.places[0].timezone).toBe("Europe/Amsterdam");
    const called = String((f.mock.calls[0] as unknown[])[0]);
    expect(called).toContain("name=Amsterdam");
    expect(called).toContain("count=8");
  });

  it("returns 502 when upstream fails or throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    expect((await geocode(new Request("http://x/api/geocode?q=Paris"))).status).toBe(502);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect((await geocode(new Request("http://x/api/geocode?q=Paris"))).status).toBe(502);
  });
});

describe("/api/locate", () => {
  it("reads Vercel headers", async () => {
    const res = await locate(
      new Request("http://x/api/locate", {
        headers: { "x-vercel-ip-latitude": "35.68", "x-vercel-ip-longitude": "139.69", "x-vercel-ip-city": "Tokyo", "x-vercel-ip-timezone": "Asia/Tokyo" },
      }),
    );
    expect((await res.json()).location).toEqual({ lat: 35.68, lon: 139.69, city: "Tokyo", timezone: "Asia/Tokyo" });
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
  it("returns null without headers", async () => {
    expect((await (await locate(new Request("http://x/api/locate"))).json()).location).toBeNull();
  });
});

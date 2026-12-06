import { describe, expect, it } from "vitest";
import { cleanQuery, normalizeGeocode, placeLabel } from "./geocode";
import { locationFromHeaders } from "./ip";
import { tzOffsetMinutes } from "./timezone";

const winter = Date.UTC(2026, 11, 6, 12, 0, 0);
const summer = Date.UTC(2026, 6, 6, 12, 0, 0);

describe("tzOffsetMinutes", () => {
  it("handles DST in Amsterdam", () => {
    expect(tzOffsetMinutes(winter, "Europe/Amsterdam")).toBe(60);
    expect(tzOffsetMinutes(summer, "Europe/Amsterdam")).toBe(120);
  });
  it("handles half-hour zones and negative zones", () => {
    expect(tzOffsetMinutes(winter, "Asia/Kolkata")).toBe(330);
    expect(tzOffsetMinutes(winter, "America/New_York")).toBe(-300);
    expect(tzOffsetMinutes(summer, "America/New_York")).toBe(-240);
  });
  it("is 0 for UTC and unknown zones", () => {
    expect(tzOffsetMinutes(winter, "UTC")).toBe(0);
    expect(tzOffsetMinutes(winter, "Not/AZone")).toBe(0);
  });
  it("ignores sub-second parts of the instant", () => {
    expect(tzOffsetMinutes(winter + 999, "Asia/Kolkata")).toBe(330);
  });
});

describe("normalizeGeocode", () => {
  it("normalizes results and drops invalid ones", () => {
    const out = normalizeGeocode({
      results: [
        { name: "Amsterdam", admin1: "North Holland", country: "Netherlands", latitude: 52.37, longitude: 4.89, timezone: "Europe/Amsterdam" },
        { name: "Bad", latitude: 200, longitude: 0 },
        { name: "NoCoords" },
        { latitude: 1, longitude: 1 },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Amsterdam", lat: 52.37, lon: 4.89, timezone: "Europe/Amsterdam" });
  });
  it("defaults missing optional fields", () => {
    const [p] = normalizeGeocode({ results: [{ name: "X", latitude: 1, longitude: 2 }] });
    expect(p).toMatchObject({ admin1: "", country: "", timezone: "UTC" });
  });
  it("returns [] for junk", () => {
    expect(normalizeGeocode(null)).toEqual([]);
    expect(normalizeGeocode({})).toEqual([]);
    expect(normalizeGeocode({ results: "x" })).toEqual([]);
  });
});

describe("placeLabel and cleanQuery", () => {
  it("joins non-empty parts", () => {
    expect(placeLabel({ name: "Paris", admin1: "", country: "France" })).toBe("Paris, France");
  });
  it("validates queries", () => {
    expect(cleanQuery("  Am ")).toBe("Am");
    expect(cleanQuery("a")).toBeNull();
    expect(cleanQuery(null)).toBeNull();
    expect(cleanQuery("x".repeat(81))).toBeNull();
  });
});

describe("locationFromHeaders", () => {
  const h = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("reads Vercel headers and decodes the city", () => {
    const l = locationFromHeaders(
      h({
        "x-vercel-ip-latitude": "52.3676",
        "x-vercel-ip-longitude": "4.9041",
        "x-vercel-ip-city": "S%C3%A3o%20Paulo",
        "x-vercel-ip-timezone": "Europe/Amsterdam",
      }),
    );
    expect(l).toEqual({ lat: 52.3676, lon: 4.9041, city: "São Paulo", timezone: "Europe/Amsterdam" });
  });
  it("returns null when headers are missing or invalid", () => {
    expect(locationFromHeaders(h({}))).toBeNull();
    expect(locationFromHeaders(h({ "x-vercel-ip-latitude": "999", "x-vercel-ip-longitude": "0" }))).toBeNull();
  });
});

import { GREENWICH, parseLocation } from "./location";

describe("parseLocation", () => {
  it("round trips a valid location", () => {
    expect(parseLocation(JSON.stringify(GREENWICH))).toEqual(GREENWICH);
  });
  it("fills defaults for missing label and tz", () => {
    expect(parseLocation('{"lat":1,"lon":2}')).toEqual({ lat: 1, lon: 2, label: "Saved location", tz: "UTC" });
  });
  it("rejects bad input", () => {
    expect(parseLocation(null)).toBeNull();
    expect(parseLocation("nope")).toBeNull();
    expect(parseLocation('{"lat":"1","lon":2}')).toBeNull();
    expect(parseLocation('{"lat":95,"lon":2}')).toBeNull();
  });
});

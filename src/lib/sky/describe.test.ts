import { describe, expect, it } from "vitest";
import { parseStars } from "./catalog";
import { parseMessier } from "./messier";
import {
  describeBody,
  describeDso,
  formatSize,
  describeObject,
  describeStar,
  formatAltAz,
  formatDec,
  formatRa,
  moonPhaseName,
  type Observation,
} from "./describe";

const obs: Observation = { date: new Date("2026-12-06T21:00:00Z"), lat: 52.37, lon: 4.89, offsetMin: 60 };
const sirius = parseStars({
  columns: [],
  rows: [[32349, 101.2872, -16.7161, -1.44, 0.009, "Sirius", "α CMa", "CMa"]],
})[0];
const row = (d: { rows: { label: string; value: string }[] }, label: string) => d.rows.find((r) => r.label === label)?.value;

describe("formatters", () => {
  it("formats RA", () => {
    expect(formatRa(6.7525)).toBe("6h 45m 09s");
    expect(formatRa(24)).toBe("0h 00m 00s");
    expect(formatRa(-0.5)).toBe("23h 30m 00s");
  });
  it("formats Dec with sign", () => {
    expect(formatDec(-16.7161)).toBe("-16° 42′ 58″");
    expect(formatDec(5.5)).toBe("+5° 30′ 00″");
  });
  it("formats alt/az with a compass point", () => {
    expect(formatAltAz(12.34, 181)).toBe("12.3° alt, 181.0° az (S)");
    expect(formatAltAz(0, 359)).toContain("(N)");
  });
  it("names Moon phases", () => {
    expect(moonPhaseName(0)).toBe("New Moon");
    expect(moonPhaseName(90)).toBe("First Quarter");
    expect(moonPhaseName(180)).toBe("Full Moon");
    expect(moonPhaseName(270)).toBe("Last Quarter");
    expect(moonPhaseName(359)).toBe("New Moon");
  });
});

describe("describeStar", () => {
  it("describes Sirius", () => {
    const d = describeStar(sirius, obs);
    expect(d.title).toBe("Sirius");
    expect(d.subtitle).toBe("α CMa");
    expect(row(d, "Magnitude")).toBe("-1.44");
    expect(row(d, "Color")).toBe("blue-white");
    expect(row(d, "RA (J2000)")).toBe("6h 45m 09s");
    expect(row(d, "Now")).toMatch(/alt.*az/);
    expect(row(d, "Rises")).toMatch(/Dec 2026|none/);
  });
  it("falls back to HIP number for unnamed stars", () => {
    const d = describeStar({ ...sirius, name: "", desig: "" }, obs);
    expect(d.title).toBe("HIP 32349");
  });
});

describe("describeBody", () => {
  it("describes the Moon with phase and distance in km", () => {
    const d = describeBody("Moon", obs);
    expect(d.title).toBe("Moon");
    expect(row(d, "Phase")).toBeTruthy();
    expect(row(d, "Illuminated")).toMatch(/^\d+%$/);
    expect(row(d, "Distance")).toMatch(/km$/);
  });
  it("describes a planet with AU distance", () => {
    const d = describeBody("Jupiter", obs);
    expect(d.subtitle).toBe("Planet");
    expect(row(d, "Distance")).toMatch(/AU$/);
  });
  it("omits illumination for the Sun", () => {
    expect(row(describeBody("Sun", obs), "Illuminated")).toBeUndefined();
  });
});

const m31 = parseMessier([
  { id: "M31", name: "M31", desig: "NGC 224", type: "s", mag: 3.4, dim: "190x60", lon: 10.6751, lat: 41.2667 },
])[0];

describe("formatSize", () => {
  it("formats arcminutes", () => {
    expect(formatSize("190x60")).toBe("190′ × 60′");
    expect(formatSize("13")).toBe("13′");
    expect(formatSize("")).toBe("unknown");
  });
});

describe("describeDso", () => {
  it("describes M31 with its common name and type", () => {
    const d = describeDso(m31, obs);
    expect(d.title).toBe("M31 Andromeda Galaxy");
    expect(d.subtitle).toBe("NGC 224");
    expect(row(d, "Type")).toBe("Spiral galaxy");
    expect(row(d, "Size")).toBe("190′ × 60′");
    expect(row(d, "Now")).toMatch(/alt.*az/);
  });
});

describe("describeObject", () => {
  it("dispatches by kind and returns null for unknown ids", () => {
    const cat = { stars: new Map([[sirius.id, sirius]]), messier: new Map([[m31.id, m31]]) };
    expect(describeObject({ kind: "star", id: sirius.id }, cat, obs)?.title).toBe("Sirius");
    expect(describeObject({ kind: "star", id: 1 }, cat, obs)).toBeNull();
    expect(describeObject({ kind: "body", id: "Mars" }, cat, obs)?.title).toBe("Mars");
    expect(describeObject({ kind: "dso", id: "M31" }, cat, obs)?.title).toContain("Andromeda");
    expect(describeObject({ kind: "dso", id: "M999" }, cat, obs)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { messierColor, messierTypeName, parseMessier, type RawMessier } from "./messier";

const raw = JSON.parse(readFileSync("public/data/messier.json", "utf8")) as RawMessier[];

describe("parseMessier", () => {
  const all = parseMessier(raw);
  it("parses all 110 objects with unit vectors", () => {
    expect(all).toHaveLength(110);
    all.forEach((m) => expect(Math.hypot(...m.eqj)).toBeCloseTo(1));
  });
  it("adds common names for famous objects", () => {
    expect(all.find((m) => m.id === "M31")?.commonName).toBe("Andromeda Galaxy");
    expect(all.find((m) => m.id === "M42")?.commonName).toBe("Orion Nebula");
    expect(all.find((m) => m.id === "M32")?.commonName).toBe("");
  });
  it("places M31 near RA 0h 43m, Dec +41", () => {
    const m = all.find((x) => x.id === "M31")!;
    const ra = ((Math.atan2(m.eqj[1], m.eqj[0]) * 12) / Math.PI + 24) % 24;
    const dec = (Math.asin(m.eqj[2]) * 180) / Math.PI;
    expect(ra).toBeGreaterThan(0.68);
    expect(ra).toBeLessThan(0.75);
    expect(dec).toBeCloseTo(41.27, 1);
  });
  it("every type in the data has a readable name", () => {
    for (const m of all) expect(messierTypeName(m.type)).not.toBe("Deep sky object");
  });
});

describe("messierColor", () => {
  it("differs by class", () => {
    expect(messierColor("s")).not.toEqual(messierColor("pn"));
    expect(messierColor("gc")).not.toEqual(messierColor("s"));
  });
});

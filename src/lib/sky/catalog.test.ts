import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { constellationSegments, parseStars, type RawConstellation, type RawStars } from "./catalog";

describe("parseStars", () => {
  it("converts rows to stars with unit EQJ vectors", () => {
    const stars = parseStars({
      columns: [],
      rows: [[32349, 101.2872, -16.7161, -1.44, 0.009, "Sirius", "α CMa", "CMa"]],
    });
    expect(stars[0].name).toBe("Sirius");
    expect(Math.hypot(...stars[0].eqj)).toBeCloseTo(1);
  });
});

describe("constellationSegments", () => {
  it("turns a polyline of n points into n-1 segments", () => {
    const raw: RawConstellation[] = [
      { id: "X", lines: [[[0, 0], [10, 0], [20, 0]], [[0, 10], [0, 20]]] },
    ];
    expect(constellationSegments(raw)).toHaveLength((2 + 1) * 2);
  });
});

describe("bundled data", () => {
  const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, "utf8"));
  it("stars load, are sorted brightest first and below the mag limit", () => {
    const raw = read("stars.json") as RawStars & { maxMag: number };
    const stars = parseStars(raw);
    expect(stars.length).toBeGreaterThan(1000);
    expect(stars[0].name).toBe("Sirius");
    expect(stars.every((s) => s.mag < raw.maxMag)).toBe(true);
    for (let i = 1; i < stars.length; i++) expect(stars[i].mag).toBeGreaterThanOrEqual(stars[i - 1].mag);
  });
  it("constellations and messier have the expected size", () => {
    expect(read("constellations.json").length).toBeGreaterThanOrEqual(88);
    expect(read("messier.json")).toHaveLength(110);
  });
});

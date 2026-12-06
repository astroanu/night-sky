import { describe, expect, it } from "vitest";
import * as Astronomy from "astronomy-engine";
import { applyMat3, eqjToSceneMatrix, sceneToAltAz } from "./coords";
import { BODY_IDS, computeBodies, computeBody } from "./bodies";

const altOf = (id: Parameters<typeof computeBody>[0], date: Date, lat: number, lon: number) => {
  const b = computeBody(id, date, lat, lon);
  return sceneToAltAz(applyMat3(eqjToSceneMatrix(date, lat, lon), b.eqj));
};

describe("computeBody", () => {
  it("returns unit vectors for every body", () => {
    for (const b of computeBodies(new Date("2026-12-06T21:00:00Z"), 52.37, 4.89)) {
      expect(Math.hypot(...b.eqj)).toBeCloseTo(1);
    }
    expect(computeBodies(new Date(), 0, 0)).toHaveLength(BODY_IDS.length);
  });

  it("puts the Sun high at local noon and low at local midnight (equator, equinox)", () => {
    const noon = altOf("Sun", new Date("2026-03-20T12:00:00Z"), 0, 0);
    const midnight = altOf("Sun", new Date("2026-03-20T00:00:00Z"), 0, 0);
    expect(noon.altitude).toBeGreaterThan(80);
    expect(midnight.altitude).toBeLessThan(-80);
  });

  it("has the Sun in the south at noon from the northern hemisphere", () => {
    const { azimuth, altitude } = altOf("Sun", new Date("2026-12-21T12:00:00Z"), 52, 0);
    expect(azimuth).toBeGreaterThan(170);
    expect(azimuth).toBeLessThan(190);
    expect(altitude).toBeGreaterThan(10);
    expect(altitude).toBeLessThan(20);
  });

  it("knows the Moon phase: full and new moon found by astronomy-engine", () => {
    const start = new Date("2026-12-01T00:00:00Z");
    const full = Astronomy.SearchMoonPhase(180, start, 40)!.date;
    const nw = Astronomy.SearchMoonPhase(0, start, 40)!.date;
    expect(computeBody("Moon", full, 0, 0).illumination).toBeGreaterThan(0.98);
    expect(computeBody("Moon", nw, 0, 0).illumination).toBeLessThan(0.02);
    expect(computeBody("Moon", full, 0, 0).phaseAngle).toBeLessThan(10);
  });

  it("gives plausible magnitudes", () => {
    const d = new Date("2026-12-06T21:00:00Z");
    expect(computeBody("Sun", d, 0, 0).mag).toBeLessThan(-26);
    expect(computeBody("Venus", d, 0, 0).mag).toBeLessThan(-3);
    expect(computeBody("Neptune", d, 0, 0).mag).toBeGreaterThan(7);
  });

  it("gives discs to the Sun and Moon only", () => {
    const d = new Date("2026-12-06T21:00:00Z");
    expect(computeBody("Sun", d, 0, 0).angularRadius).toBeGreaterThan(0.2);
    expect(computeBody("Moon", d, 0, 0).angularRadius).toBeGreaterThan(0.2);
    expect(computeBody("Mars", d, 0, 0).angularRadius).toBe(0);
  });
});

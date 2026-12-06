import { describe, expect, it } from "vitest";
import { nextRiseSet } from "./risetset";

const minutes = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60000;

describe("nextRiseSet", () => {
  it("finds the Sun's rise and set at Greenwich on the June solstice", () => {
    const { rise, set } = nextRiseSet({ kind: "body", id: "Sun" }, new Date("2026-06-21T00:00:00Z"), 51.4769, 0);
    expect(minutes(rise!, new Date("2026-06-21T03:43:00Z"))).toBeLessThan(8);
    expect(minutes(set!, new Date("2026-06-21T20:21:00Z"))).toBeLessThan(8);
  });

  it("finds a rise and set for Sirius from mid-latitudes", () => {
    const from = new Date("2026-12-06T00:00:00Z");
    const { rise, set } = nextRiseSet({ kind: "fixed", raHours: 6.7525, decDeg: -16.7161 }, from, 52, 5);
    expect(rise).not.toBeNull();
    expect(set).not.toBeNull();
    expect(rise!.getTime()).toBeGreaterThan(from.getTime());
  });

  it("reports no set for a circumpolar star", () => {
    const { rise, set } = nextRiseSet({ kind: "fixed", raHours: 2.53, decDeg: 89.26 }, new Date("2026-12-06T00:00:00Z"), 52, 5);
    expect(set).toBeNull();
    expect(rise).toBeNull();
  });

  it("works for the Moon", () => {
    const r = nextRiseSet({ kind: "body", id: "Moon" }, new Date("2026-12-06T00:00:00Z"), 52, 5);
    expect(r.rise ?? r.set).not.toBeNull();
  });
});

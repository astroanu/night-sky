import { describe, expect, it } from "vitest";
import { galacticAxes } from "./milkyway";

describe("galacticAxes", () => {
  it("returns perpendicular unit vectors", () => {
    const { pole, center } = galacticAxes();
    const dot = pole[0] * center[0] + pole[1] * center[1] + pole[2] * center[2];
    expect(Math.hypot(...pole)).toBeCloseTo(1, 9);
    expect(Math.hypot(...center)).toBeCloseTo(1, 9);
    expect(dot).toBeCloseTo(0, 3);
  });
});

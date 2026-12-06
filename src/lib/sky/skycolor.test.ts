import { describe, expect, it } from "vitest";
import { skyColor, starVisibility } from "./skycolor";

describe("skyColor", () => {
  it("is darkest at night and brightest by day", () => {
    const night = skyColor(-30);
    const day = skyColor(40);
    expect(day[2]).toBeGreaterThan(night[2] * 5);
  });
  it("is continuous across stops", () => {
    const a = skyColor(-6.01);
    const b = skyColor(-5.99);
    a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(0.01));
  });
});

describe("starVisibility", () => {
  it("is 0 in daylight, 1 at night, between in twilight", () => {
    expect(starVisibility(10)).toBe(0);
    expect(starVisibility(-2)).toBe(0);
    expect(starVisibility(-30)).toBe(1);
    const tw = starVisibility(-8);
    expect(tw).toBeGreaterThan(0);
    expect(tw).toBeLessThan(1);
  });
});

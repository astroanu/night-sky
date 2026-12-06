import { describe, expect, it } from "vitest";
import { bvToClass, bvToRgb, magToSize } from "./color";

describe("bvToRgb", () => {
  it("is bluer for hot stars and redder for cool stars", () => {
    const hot = bvToRgb(-0.2);
    const cool = bvToRgb(1.5);
    expect(hot[2]).toBeGreaterThan(hot[0]);
    expect(cool[0]).toBeGreaterThan(cool[2]);
  });
  it("clamps outside the table", () => {
    expect(bvToRgb(-5)).toEqual(bvToRgb(-0.3));
    expect(bvToRgb(9)).toEqual(bvToRgb(1.8));
  });
  it("interpolates between stops", () => {
    const mid = bvToRgb(0.3);
    expect(mid[2]).toBeLessThan(1);
    expect(mid[2]).toBeGreaterThan(0.86);
  });
  it("keeps components in 0..1", () => {
    for (let bv = -0.5; bv < 2.2; bv += 0.1) bvToRgb(bv).forEach((c) => expect(c >= 0 && c <= 1).toBe(true));
  });
});

describe("bvToClass", () => {
  it("labels ranges", () => {
    expect(bvToClass(-0.2)).toBe("blue");
    expect(bvToClass(0.0)).toBe("blue-white");
    expect(bvToClass(0.4)).toBe("white");
    expect(bvToClass(0.65)).toBe("yellow-white");
    expect(bvToClass(1.0)).toBe("orange");
    expect(bvToClass(1.6)).toBe("red-orange");
  });
});

describe("magToSize", () => {
  it("brighter is bigger, with a floor", () => {
    expect(magToSize(-1.4)).toBeGreaterThan(magToSize(2));
    expect(magToSize(2)).toBeGreaterThan(magToSize(4.9));
    expect(magToSize(20)).toBe(2);
  });
});

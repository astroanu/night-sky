import { describe, expect, it } from "vitest";
import { parsePrefs, serializePrefs } from "./persist";

const layers = {
  showConstellations: true, showMessier: false, showPlanets: true,
  showMilkyWay: false, showGround: true, showDaylight: false,
};

describe("prefs", () => {
  it("round-trips view and layers", () => {
    const p = parsePrefs(serializePrefs({ yaw: 123.456, pitch: 20, fov: 30 }, layers));
    expect(p.view?.yaw).toBeCloseTo(123.46, 6);
    expect(p.view?.pitch).toBe(20);
    expect(p.view?.fov).toBe(30);
    expect(p.layers).toEqual(layers);
  });
  it("drops malformed data", () => {
    expect(parsePrefs(null)).toEqual({ layers: {} });
    expect(parsePrefs("{nope")).toEqual({ layers: {} });
    expect(parsePrefs('{"view":{"yaw":"x"},"layers":{"showGround":1}}')).toEqual({ layers: {} });
  });
  it("clamps an out of range view", () => {
    expect(parsePrefs('{"view":{"yaw":-10,"pitch":200,"fov":500}}').view).toEqual({ yaw: 350, pitch: 90, fov: 100 });
  });
});

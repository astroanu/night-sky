import { describe, expect, it } from "vitest";
import { altAzToScene } from "../astro/coords";
import { labelMagLimit, selectLabels, type LabelCandidate } from "./labels";

const view = { yaw: 0, pitch: 30, fov: 60 };
const W = 800;
const H = 600;
const c = (key: string, alt: number, az: number, mag: number, always = false): LabelCandidate => ({
  key,
  text: key,
  dir: altAzToScene(alt, az),
  mag,
  always,
});

describe("labelMagLimit", () => {
  it("is looser when zoomed in and clamped", () => {
    expect(labelMagLimit(60)).toBe(2);
    expect(labelMagLimit(30)).toBe(4.5);
    expect(labelMagLimit(15)).toBe(6);
    expect(labelMagLimit(100)).toBe(1.2);
  });
});

describe("selectLabels", () => {
  it("keeps bright objects and drops faint ones", () => {
    const out = selectLabels([c("Bright", 30, 0, 0.5), c("Faint", 32, 5, 4.5)], view, W, H);
    expect(out.map((l) => l.key)).toEqual(["Bright"]);
  });

  it("shows faint objects once zoomed in", () => {
    const zoomed = { ...view, fov: 10 };
    const out = selectLabels([c("Faint", 30, 0, 4.5)], zoomed, W, H);
    expect(out).toHaveLength(1);
  });

  it("always shows flagged objects", () => {
    const out = selectLabels([c("Neptune", 30, 0, 7.8, true)], view, W, H);
    expect(out).toHaveLength(1);
  });

  it("skips objects below the horizon, behind the camera and off screen", () => {
    const out = selectLabels(
      [c("Below", -10, 0, 0, true), c("Behind", 30, 180, 0, true), c("OffScreen", 30, 80, 0, true)],
      view,
      W,
      H,
    );
    expect(out).toEqual([]);
  });

  it("drops the fainter of two overlapping labels", () => {
    const out = selectLabels([c("Dimmer", 30, 0.2, 1.8), c("Brighter", 30, 0, 0.1)], view, W, H);
    expect(out.map((l) => l.key)).toEqual(["Brighter"]);
  });

  it("lets always-flagged labels win over brighter unflagged ones", () => {
    const out = selectLabels([c("Star", 30, 0, -1), c("Moon", 30, 0.1, 5, true)], view, W, H);
    expect(out.map((l) => l.key)).toEqual(["Moon"]);
  });

  it("caps the number of labels", () => {
    const many = Array.from({ length: 30 }, (_, i) => c(`S${i}`, 5 + i * 2, -20 + i, 0.5));
    expect(selectLabels(many, view, W, H, 5).length).toBeLessThanOrEqual(5);
  });

  it("places the label right of the object", () => {
    const [l] = selectLabels([c("Sirius", 30, 0, 0)], view, W, H);
    expect(l.x).toBeGreaterThan(W / 2);
  });
});

import { describe, expect, it } from "vitest";
import { altAzToScene } from "../astro/coords";
import { pickObject, type Pickable } from "./pick";
import { projectToScreen } from "./camera";

const view = { yaw: 0, pitch: 30, fov: 60 };
const W = 800;
const H = 600;
const at = (alt: number, az: number, mag: number, ref: string, extraRadius?: number): Pickable<string> => ({
  ref,
  dir: altAzToScene(alt, az),
  mag,
  extraRadius,
});

describe("pickObject", () => {
  it("picks the object under the tap", () => {
    const items = [at(30, 0, 3, "center"), at(30, 20, 3, "right")];
    const c = projectToScreen(items[0].dir, view, W, H)!;
    expect(pickObject(items, view, W, H, c.x + 2, c.y, 20)).toBe("center");
    const r = projectToScreen(items[1].dir, view, W, H)!;
    expect(pickObject(items, view, W, H, r.x, r.y, 20)).toBe("right");
  });

  it("returns null when nothing is in range", () => {
    expect(pickObject([at(30, 0, 3, "a")], view, W, H, 5, 5, 20)).toBeNull();
  });

  it("returns null for objects behind the camera", () => {
    expect(pickObject([at(30, 180, 1, "behind")], view, W, H, 400, 300, 5000)).toBeNull();
  });

  it("prefers the brighter object when two are about equally close", () => {
    const dim = at(30, 0.0, 4.9, "dim");
    const bright = at(30.3, 0.0, 0.5, "bright");
    const c = projectToScreen(dim.dir, view, W, H)!;
    expect(pickObject([dim, bright], view, W, H, c.x, c.y, 20)).toBe("bright");
  });

  it("still picks a clearly closer dim star over a distant bright one", () => {
    const dim = at(30, 0, 4.9, "dim");
    const bright = at(30, 3, -1, "bright");
    const c = projectToScreen(dim.dir, view, W, H)!;
    expect(pickObject([dim, bright], view, W, H, c.x, c.y, 60)).toBe("dim");
  });

  it("extends reach for large discs", () => {
    const moon = at(30, 0, -12, "moon", 15);
    const c = projectToScreen(moon.dir, view, W, H)!;
    expect(pickObject([moon], view, W, H, c.x + 30, c.y, 20)).toBe("moon");
    expect(pickObject([{ ...moon, extraRadius: 0 }], view, W, H, c.x + 30, c.y, 20)).toBeNull();
  });
});

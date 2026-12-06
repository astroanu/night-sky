import { describe, expect, it } from "vitest";
import { altAzToScene } from "../astro/coords";
import { cameraBasis, centerView, dragView, normalizeView, projectToScreen, zoomView } from "./camera";

const view = { yaw: 0, pitch: 0, fov: 60 };

describe("normalizeView", () => {
  it("wraps yaw and clamps pitch and fov", () => {
    expect(normalizeView({ yaw: -10, pitch: 120, fov: 500 })).toEqual({ yaw: 350, pitch: 90, fov: 100 });
    expect(normalizeView({ yaw: 365, pitch: -120, fov: 0.1 })).toEqual({ yaw: 5, pitch: -90, fov: 1 });
  });
});

describe("dragView", () => {
  it("dragging right turns the view west so the sky follows the pointer", () => {
    const v = dragView(view, 100, 0, 600);
    expect(v.yaw).toBeCloseTo(360 - 10);
  });
  it("dragging down looks up", () => {
    expect(dragView(view, 0, 60, 600).pitch).toBeCloseTo(6);
  });
  it("drag speed scales with fov", () => {
    const narrow = dragView({ ...view, fov: 6 }, 100, 0, 600);
    expect(narrow.yaw).toBeCloseTo(360 - 1);
  });
  it("clamps pitch at the poles", () => {
    expect(dragView({ ...view, pitch: 89 }, 0, 10000, 600).pitch).toBe(90);
  });
});

describe("zoomView", () => {
  it("zooms in and clamps", () => {
    expect(zoomView(view, 2).fov).toBe(30);
    expect(zoomView(view, 1000).fov).toBe(1);
    expect(zoomView(view, 0.001).fov).toBe(100);
  });
});

describe("cameraBasis", () => {
  it("is orthonormal", () => {
    const { forward, right, up } = cameraBasis({ yaw: 123, pitch: 37 });
    const d = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    expect(d(forward, right)).toBeCloseTo(0);
    expect(d(forward, up)).toBeCloseTo(0);
    expect(d(right, up)).toBeCloseTo(0);
    expect(d(up, up)).toBeCloseTo(1);
  });
  it("looks north at yaw 0", () => {
    expect(cameraBasis({ yaw: 0, pitch: 0 }).forward[2]).toBeCloseTo(-1);
  });
});

describe("projectToScreen", () => {
  it("puts the view center at the screen center", () => {
    const p = projectToScreen(altAzToScene(0, 0), view, 800, 600)!;
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeCloseTo(300);
  });
  it("puts objects half a FOV above at the top edge", () => {
    const p = projectToScreen(altAzToScene(30, 0), view, 800, 600)!;
    expect(p.y).toBeCloseTo(0);
  });
  it("puts east on the right when facing north", () => {
    const p = projectToScreen(altAzToScene(0, 10), view, 800, 600)!;
    expect(p.x).toBeGreaterThan(400);
  });
  it("puts higher objects higher on screen", () => {
    const p = projectToScreen(altAzToScene(10, 0), view, 800, 600)!;
    expect(p.y).toBeLessThan(300);
  });
  it("returns null behind the camera", () => {
    expect(projectToScreen(altAzToScene(0, 180), view, 800, 600)).toBeNull();
  });
  it("respects pitch and yaw of the view", () => {
    const v = { yaw: 90, pitch: 45, fov: 40 };
    const p = projectToScreen(altAzToScene(45, 90), v, 800, 600)!;
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeCloseTo(300);
  });
});

describe("centerView", () => {
  it("centers exactly at t = 1", () => {
    const v = centerView({ yaw: 10, pitch: 0, fov: 20 }, altAzToScene(40, 200));
    expect(v.yaw).toBeCloseTo(200, 6);
    expect(v.pitch).toBeCloseTo(40, 6);
    expect(v.fov).toBe(20);
  });
  it("takes the short way around north", () => {
    const v = centerView({ yaw: 350, pitch: 0, fov: 20 }, altAzToScene(0, 10), 0.5);
    expect(v.yaw).toBeCloseTo(0, 6);
  });
});

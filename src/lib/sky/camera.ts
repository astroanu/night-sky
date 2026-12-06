import type { Vec3 } from "../astro/coords";

const DEG = Math.PI / 180;

export const MIN_FOV = 1;
export const MAX_FOV = 100;

export interface View {
  /** Azimuth the camera faces, degrees, 0 = north, 90 = east. */
  yaw: number;
  /** Altitude the camera faces, degrees, -90..90. */
  pitch: number;
  /** Vertical field of view, degrees. */
  fov: number;
}

export const DEFAULT_VIEW: View = { yaw: 180, pitch: 30, fov: 60 };

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function normalizeView(v: View): View {
  return {
    yaw: ((v.yaw % 360) + 360) % 360,
    pitch: clamp(v.pitch, -90, 90),
    fov: clamp(v.fov, MIN_FOV, MAX_FOV),
  };
}

/** Drag by (dx, dy) pixels. The sky follows the pointer. */
export function dragView(view: View, dx: number, dy: number, viewportHeight: number): View {
  const degPerPx = view.fov / viewportHeight;
  return normalizeView({
    ...view,
    yaw: view.yaw - dx * degPerPx,
    pitch: view.pitch + dy * degPerPx,
  });
}

/** Multiplicative zoom. factor > 1 zooms in (smaller FOV). */
export function zoomView(view: View, factor: number): View {
  return normalizeView({ ...view, fov: view.fov / factor });
}

/**
 * Move the view toward a scene-frame direction. t = 1 centers it exactly,
 * smaller t eases toward it along the shortest yaw path.
 */
export function centerView(view: View, dir: Vec3, t = 1): View {
  const targetYaw = Math.atan2(dir[0], -dir[2]) / DEG;
  const targetPitch = Math.asin(clamp(dir[1], -1, 1)) / DEG;
  const dYaw = ((((targetYaw - view.yaw) % 360) + 540) % 360) - 180;
  return normalizeView({
    ...view,
    yaw: view.yaw + dYaw * t,
    pitch: view.pitch + (targetPitch - view.pitch) * t,
  });
}

export function cameraBasis(view: Pick<View, "yaw" | "pitch">): { forward: Vec3; right: Vec3; up: Vec3 } {
  const y = view.yaw * DEG;
  const p = view.pitch * DEG;
  return {
    forward: [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)],
    right: [Math.cos(y), 0, Math.sin(y)],
    up: [-Math.sin(p) * Math.sin(y), Math.cos(p), Math.sin(p) * Math.cos(y)],
  };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Project a scene-frame direction to pixel coordinates, or null if behind the camera. */
export function projectToScreen(
  dir: Vec3,
  view: View,
  width: number,
  height: number,
): { x: number; y: number } | null {
  const { forward, right, up } = cameraBasis(view);
  const depth = dot(dir, forward);
  if (depth <= 1e-6) return null;
  const t = Math.tan((view.fov * DEG) / 2);
  const nx = dot(dir, right) / (depth * t * (width / height));
  const ny = dot(dir, up) / (depth * t);
  return { x: ((nx + 1) / 2) * width, y: ((1 - ny) / 2) * height };
}

import type { Vec3 } from "../astro/coords";
import { projectToScreen, type View } from "./camera";

export interface Pickable<T> {
  ref: T;
  /** Direction in the scene frame (unit vector). */
  dir: Vec3;
  mag: number;
  /** Extra hit radius in pixels, for objects drawn larger than a point. */
  extraRadius?: number;
}

/**
 * Nearest object to a tap. Brighter objects win close calls.
 * Returns null when nothing is within `radiusPx`.
 */
export function pickObject<T>(
  items: Pickable<T>[],
  view: View,
  width: number,
  height: number,
  x: number,
  y: number,
  radiusPx: number,
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const it of items) {
    const p = projectToScreen(it.dir, view, width, height);
    if (!p) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    const reach = radiusPx + (it.extraRadius ?? 0);
    if (d > reach) continue;
    const bonus = Math.min(7, Math.max(0, 5 - it.mag)) * 1.5;
    const score = d - bonus - (it.extraRadius ?? 0);
    if (score < bestScore) {
      bestScore = score;
      best = it.ref;
    }
  }
  return best;
}

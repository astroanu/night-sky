import type { Vec3 } from "../astro/coords";
import { projectToScreen, type View } from "./camera";

export interface LabelCandidate {
  key: string;
  text: string;
  /** Direction in the scene frame. */
  dir: Vec3;
  /** Brighter (lower) wins overlaps and survives zoomed-out views. */
  mag: number;
  /** Always shown if on screen, regardless of the magnitude limit. */
  always?: boolean;
}

export interface PlacedLabel {
  key: string;
  text: string;
  x: number;
  y: number;
}

/** Faintest magnitude that gets a label: tighter when zoomed out, looser when zoomed in. */
export function labelMagLimit(fov: number): number {
  return Math.min(6, Math.max(1.2, 2 + 2.5 * Math.log2(60 / fov)));
}

const CHAR_W = 7;
const HEIGHT = 14;
const OFFSET_X = 9;
const OFFSET_Y = -6;

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * Choose which labels to draw. Skips objects behind the camera, below the horizon or off screen,
 * and drops labels that would overlap a brighter one.
 */
export function selectLabels(
  items: LabelCandidate[],
  view: View,
  width: number,
  height: number,
  maxLabels = 40,
): PlacedLabel[] {
  const limit = labelMagLimit(view.fov);
  const sorted = items
    .filter((c) => c.dir[1] >= 0 && (c.always || c.mag <= limit))
    .sort((a, b) => Number(!!b.always) - Number(!!a.always) || a.mag - b.mag);

  const taken: Rect[] = [];
  const out: PlacedLabel[] = [];
  for (const c of sorted) {
    if (out.length >= maxLabels) break;
    const p = projectToScreen(c.dir, view, width, height);
    if (!p || p.x < 0 || p.x > width || p.y < 0 || p.y > height) continue;
    const x = p.x + OFFSET_X;
    const y = p.y + OFFSET_Y;
    const rect = { x0: x, y0: y, x1: x + c.text.length * CHAR_W, y1: y + HEIGHT };
    if (taken.some((t) => overlaps(t, rect))) continue;
    taken.push(rect);
    out.push({ key: c.key, text: c.text, x, y });
  }
  return out;
}

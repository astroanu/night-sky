import { normalizeView, type View } from "./sky/camera";

export const SAVED_PREFS_KEY = "night-sky:prefs";

export const LAYER_KEYS = [
  "showConstellations",
  "showMessier",
  "showPlanets",
  "showMilkyWay",
  "showGround",
  "showDaylight",
] as const;
export type LayerKey = (typeof LAYER_KEYS)[number];
export type Layers = Record<LayerKey, boolean>;

export interface Prefs {
  view?: View;
  layers: Partial<Layers>;
}

/** Parse stored preferences. Anything malformed is dropped, never thrown. */
export function parsePrefs(json: string | null): Prefs {
  const out: Prefs = { layers: {} };
  if (!json) return out;
  try {
    const o = JSON.parse(json) as { view?: Partial<View>; layers?: Record<string, unknown> };
    const v = o.view;
    if (v && [v.yaw, v.pitch, v.fov].every((n) => typeof n === "number" && Number.isFinite(n))) {
      out.view = normalizeView(v as View);
    }
    for (const k of LAYER_KEYS) {
      const b = o.layers?.[k];
      if (typeof b === "boolean") out.layers[k] = b;
    }
  } catch {
    // ignore corrupt storage
  }
  return out;
}

export function serializePrefs(view: View, layers: Layers): string {
  return JSON.stringify({
    view: { yaw: +view.yaw.toFixed(2), pitch: +view.pitch.toFixed(2), fov: +view.fov.toFixed(2) },
    layers,
  });
}

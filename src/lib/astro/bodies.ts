import * as Astronomy from "astronomy-engine";
import type { Vec3 } from "./coords";

export type BodyId = "Sun" | "Moon" | "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn" | "Uranus" | "Neptune";

export const BODY_IDS: BodyId[] = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

/** Mean angular radius in degrees for bodies drawn as discs. */
const ANGULAR_RADIUS: Partial<Record<BodyId, number>> = { Sun: 0.267, Moon: 0.259 };

export interface BodyState {
  id: BodyId;
  /** Unit vector in the J2000 equatorial frame, topocentric for the Moon. */
  eqj: Vec3;
  /** Apparent magnitude. */
  mag: number;
  /** Angular radius in degrees (0 for point-like planets). */
  angularRadius: number;
  /** Sun-body-Earth angle in degrees, 0 = full. Only meaningful for the Moon and planets. */
  phaseAngle: number;
  /** Illuminated fraction 0..1. */
  illumination: number;
  /** Distance from the observer in astronomical units. */
  distanceAu: number;
}

export function computeBody(id: BodyId, date: Date, latDeg: number, lonDeg: number): BodyState {
  const observer = new Astronomy.Observer(latDeg, lonDeg, 0);
  const time = Astronomy.MakeTime(date);
  const body = Astronomy.Body[id];
  const eq = Astronomy.Equator(body, time, observer, false, true);
  const len = Math.hypot(eq.vec.x, eq.vec.y, eq.vec.z);
  const ill = Astronomy.Illumination(body, time);
  return {
    id,
    eqj: [eq.vec.x / len, eq.vec.y / len, eq.vec.z / len],
    mag: ill.mag,
    angularRadius: ANGULAR_RADIUS[id] ?? 0,
    phaseAngle: ill.phase_angle,
    illumination: ill.phase_fraction,
    distanceAu: eq.dist,
  };
}

export function computeBodies(date: Date, latDeg: number, lonDeg: number): BodyState[] {
  return BODY_IDS.map((id) => computeBody(id, date, latDeg, lonDeg));
}

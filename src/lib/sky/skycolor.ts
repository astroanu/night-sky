import type { Rgb } from "./color";

const STOPS: Array<[number, Rgb]> = [
  [-18, [0.012, 0.02, 0.05]], // night
  [-12, [0.03, 0.05, 0.12]], // astronomical to nautical twilight
  [-6, [0.12, 0.17, 0.33]], // civil twilight
  [0, [0.38, 0.5, 0.72]], // horizon sun
  [10, [0.38, 0.6, 0.9]], // day
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Background sky color from the Sun's altitude in degrees. */
export function skyColor(sunAltitudeDeg: number): Rgb {
  if (sunAltitudeDeg <= STOPS[0][0]) return [...STOPS[0][1]];
  const last = STOPS[STOPS.length - 1];
  if (sunAltitudeDeg >= last[0]) return [...last[1]];
  for (let i = 1; i < STOPS.length; i++) {
    const [a1, c1] = STOPS[i];
    if (sunAltitudeDeg <= a1) {
      const [a0, c0] = STOPS[i - 1];
      const t = (sunAltitudeDeg - a0) / (a1 - a0);
      return [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
    }
  }
  return [...last[1]];
}

/** Star visibility 0..1: full at night, gone in daylight. */
export function starVisibility(sunAltitudeDeg: number): number {
  const x = Math.min(1, Math.max(0, (-sunAltitudeDeg - 2) / 10));
  return x * x * (3 - 2 * x);
}

export type Rgb = [number, number, number];

const STOPS: Array<[number, Rgb]> = [
  [-0.3, [0.6, 0.7, 1.0]],
  [0.0, [0.8, 0.86, 1.0]],
  [0.6, [1.0, 0.96, 0.86]],
  [1.0, [1.0, 0.8, 0.55]],
  [1.8, [1.0, 0.6, 0.4]],
];

/** Approximate star color from the B-V color index, components 0..1. */
export function bvToRgb(bv: number): Rgb {
  if (bv <= STOPS[0][0]) return [...STOPS[0][1]];
  const last = STOPS[STOPS.length - 1];
  if (bv >= last[0]) return [...last[1]];
  for (let i = 1; i < STOPS.length; i++) {
    const [b1, c1] = STOPS[i];
    if (bv <= b1) {
      const [b0, c0] = STOPS[i - 1];
      const t = (bv - b0) / (b1 - b0);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return [...last[1]];
}

export function bvToClass(bv: number): string {
  if (bv < -0.1) return "blue";
  if (bv < 0.2) return "blue-white";
  if (bv < 0.5) return "white";
  if (bv < 0.8) return "yellow-white";
  if (bv < 1.2) return "orange";
  return "red-orange";
}

/** Point size in CSS pixels at the default zoom, from apparent magnitude. */
export function magToSize(mag: number): number {
  return Math.max(2, 2.5 + (5.2 - mag) * 2.2);
}

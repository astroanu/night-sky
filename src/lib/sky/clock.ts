export interface Clock {
  /** Simulated time, ms since epoch. */
  simMs: number;
  playing: boolean;
  /** Signed seconds of sim time per real second. Negative runs backward. */
  rate: number;
  /** True while simMs tracks the wall clock. */
  live: boolean;
}

export const SPEEDS = [1, 60, 600, 3600, 86400, 604800] as const;

export function liveClock(nowMs: number): Clock {
  return { simMs: nowMs, playing: true, rate: 1, live: true };
}

export function tick(clock: Clock, dtMs: number, nowMs: number): Clock {
  if (clock.live) return { ...clock, simMs: nowMs };
  if (!clock.playing) return clock;
  return { ...clock, simMs: clock.simMs + dtMs * clock.rate };
}

const leaveLive = (c: Clock): Clock => ({ ...c, live: false });

export function setPlaying(clock: Clock, playing: boolean): Clock {
  return leaveLive({ ...clock, playing });
}

export function setTime(clock: Clock, simMs: number): Clock {
  return leaveLive({ ...clock, simMs });
}

export function reverse(clock: Clock): Clock {
  return leaveLive({ ...clock, rate: -clock.rate, playing: true });
}

/** Step the speed magnitude up (dir = 1) or down (dir = -1), keeping the sign. */
export function stepSpeed(clock: Clock, dir: 1 | -1): Clock {
  const sign = clock.rate < 0 ? -1 : 1;
  const mag = Math.abs(clock.rate);
  let i = SPEEDS.findIndex((s) => s >= mag);
  if (i === -1) i = SPEEDS.length - 1;
  if (SPEEDS[i] !== mag && dir === -1) i = Math.max(0, i - 1);
  else i = Math.min(SPEEDS.length - 1, Math.max(0, i + dir));
  return leaveLive({ ...clock, rate: sign * SPEEDS[i], playing: true });
}

export function goLive(nowMs: number): Clock {
  return liveClock(nowMs);
}

export function formatRate(rate: number): string {
  const mag = Math.abs(rate);
  const sign = rate < 0 ? "-" : "";
  if (mag >= 86400) return `${sign}${mag / 86400}d/s`;
  if (mag >= 3600) return `${sign}${mag / 3600}h/s`;
  if (mag >= 60) return `${sign}${mag / 60}m/s`;
  return `${sign}${mag}x`;
}

import { describe, expect, it } from "vitest";
import { formatRate, goLive, liveClock, reverse, setPlaying, setTime, stepSpeed, tick } from "./clock";

describe("clock", () => {
  it("live clock follows the wall clock", () => {
    const c = tick(liveClock(1000), 16, 5000);
    expect(c.simMs).toBe(5000);
    expect(c.live).toBe(true);
  });

  it("pausing leaves live mode and freezes time", () => {
    const c = setPlaying(liveClock(1000), false);
    expect(c.live).toBe(false);
    expect(tick(c, 1000, 9999).simMs).toBe(1000);
  });

  it("advances by dt * rate when playing", () => {
    const c = { ...setTime(liveClock(0), 1000), rate: 60, playing: true };
    expect(tick(c, 1000, 0).simMs).toBe(1000 + 60_000);
  });

  it("reverse flips direction and runs backward", () => {
    const c = reverse(setTime(liveClock(0), 100_000));
    expect(c.rate).toBe(-1);
    expect(tick(c, 1000, 0).simMs).toBe(99_000);
    expect(reverse(c).rate).toBe(1);
  });

  it("stepSpeed climbs and descends the ladder, keeping the sign", () => {
    let c = setTime(liveClock(0), 0);
    c = stepSpeed(c, 1);
    expect(c.rate).toBe(60);
    c = stepSpeed(c, 1);
    expect(c.rate).toBe(600);
    c = stepSpeed(c, -1);
    expect(c.rate).toBe(60);
    c = reverse(c);
    c = stepSpeed(c, 1);
    expect(c.rate).toBe(-600);
  });

  it("stepSpeed clamps at both ends", () => {
    let c = setTime(liveClock(0), 0);
    c = stepSpeed(c, -1);
    expect(c.rate).toBe(1);
    for (let i = 0; i < 20; i++) c = stepSpeed(c, 1);
    expect(c.rate).toBe(604800);
  });

  it("goLive resets to wall clock", () => {
    const c = goLive(42);
    expect(c).toEqual({ simMs: 42, playing: true, rate: 1, live: true });
  });

  it("formats rates", () => {
    expect(formatRate(1)).toBe("1x");
    expect(formatRate(60)).toBe("1m/s");
    expect(formatRate(-3600)).toBe("-1h/s");
    expect(formatRate(86400)).toBe("1d/s");
  });
});

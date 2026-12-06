import { describe, expect, it } from "vitest";
import { decodeRef, decodeState, encodeRef, encodeState, type ShareState } from "./urlstate";

const base: ShareState = {
  location: { lat: 52.3676, lon: 4.9041, label: "Amsterdam, Netherlands", tz: "Europe/Amsterdam" },
  simMs: Date.UTC(2026, 11, 6, 21, 4),
  view: { yaw: 180.04, pitch: 30.26, fov: 60 },
  selected: { kind: "body", id: "Jupiter" },
};

describe("refs", () => {
  it("round trips every kind", () => {
    for (const r of [
      { kind: "star", id: 32349 },
      { kind: "body", id: "Mars" },
      { kind: "dso", id: "M31" },
    ] as const) {
      expect(decodeRef(encodeRef(r))).toEqual(r);
    }
  });
  it("rejects junk", () => {
    for (const s of [null, "", "star", "star-abc", "star--1", "body-Pluto", "dso-NGC224", "dso-M", "x-1"]) {
      expect(decodeRef(s)).toBeNull();
    }
  });
});

describe("encodeState / decodeState", () => {
  it("round trips location, time, view and selection", () => {
    const d = decodeState(encodeState(base));
    expect(d.location).toEqual({ ...base.location, lat: 52.3676, lon: 4.9041 });
    expect(d.simMs).toBe(base.simMs);
    expect(d.view).toEqual({ yaw: 180, pitch: 30.3, fov: 60 });
    expect(d.selected).toEqual(base.selected);
  });

  it("omits time when following the wall clock", () => {
    const q = encodeState({ ...base, simMs: null });
    expect(new URLSearchParams(q).has("t")).toBe(false);
    expect(decodeState(q).simMs).toBeUndefined();
  });

  it("omits selection when nothing is selected", () => {
    expect(new URLSearchParams(encodeState({ ...base, selected: null })).has("o")).toBe(false);
  });

  it("keeps two decimals of FOV when zoomed in", () => {
    expect(encodeState({ ...base, view: { yaw: 0, pitch: 0, fov: 1.25 } })).toContain("fov=1.25");
  });

  it("rounds time to the minute", () => {
    const d = decodeState(encodeState({ ...base, simMs: Date.UTC(2026, 11, 6, 21, 4, 40) }));
    expect(d.simMs).toBe(Date.UTC(2026, 11, 6, 21, 5));
  });

  it("encodes labels with special characters safely", () => {
    const loc = { ...base.location, label: "São Paulo & co, Brazil" };
    expect(decodeState(encodeState({ ...base, location: loc })).location?.label).toBe(loc.label);
  });
});

describe("decodeState validation", () => {
  it("ignores everything on an empty query", () => {
    expect(decodeState("")).toEqual({});
  });
  it("drops out-of-range or partial coordinates", () => {
    expect(decodeState("lat=95&lon=0").location).toBeUndefined();
    expect(decodeState("lat=10").location).toBeUndefined();
    expect(decodeState("lat=a&lon=b").location).toBeUndefined();
  });
  it("falls back to UTC for unknown zones and a default label", () => {
    const l = decodeState("lat=1&lon=2&tz=Mars/Base").location!;
    expect(l.tz).toBe("UTC");
    expect(l.label).toBe("Shared location");
  });
  it("clamps view values and keeps only the ones present", () => {
    expect(decodeState("fov=500&alt=120").view).toEqual({ pitch: 90, fov: 100 });
    expect(decodeState("az=-10").view).toEqual({ yaw: 350 });
  });
  it("rejects bad times", () => {
    expect(decodeState("t=tomorrow").simMs).toBeUndefined();
    expect(decodeState("t=2026-13-45T99:99Z").simMs).toBeUndefined();
  });
  it("accepts a time with or without Z", () => {
    expect(decodeState("t=2026-12-06T21:04").simMs).toBe(Date.UTC(2026, 11, 6, 21, 4));
    expect(decodeState("t=2026-12-06T21:04Z").simMs).toBe(Date.UTC(2026, 11, 6, 21, 4));
  });
});

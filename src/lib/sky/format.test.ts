import { describe, expect, it } from "vitest";
import { formatDateTime, fromInputValue, toInputValue } from "./format";

const ms = Date.UTC(2026, 11, 6, 21, 4, 5);

describe("format", () => {
  it("formats input values in UTC and with an offset", () => {
    expect(toInputValue(ms, 0)).toBe("2026-12-06T21:04");
    expect(toInputValue(ms, 60)).toBe("2026-12-06T22:04");
    expect(toInputValue(ms, -300)).toBe("2026-12-06T16:04");
  });
  it("crosses midnight with an offset", () => {
    expect(toInputValue(ms, 240)).toBe("2026-12-07T01:04");
  });
  it("round trips to the minute", () => {
    for (const off of [0, 60, -300, 330]) {
      expect(fromInputValue(toInputValue(ms, off), off)).toBe(Date.UTC(2026, 11, 6, 21, 4));
    }
  });
  it("rejects garbage", () => {
    expect(fromInputValue("", 0)).toBeNull();
    expect(fromInputValue("tomorrow", 0)).toBeNull();
  });
  it("formats readable text", () => {
    expect(formatDateTime(ms, 0)).toBe("6 Dec 2026, 21:04:05");
    expect(formatDateTime(ms, 120)).toBe("6 Dec 2026, 23:04:05");
  });
});

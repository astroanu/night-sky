import { describe, expect, it } from "vitest";
import { analyticsEnabled } from "./analytics";

describe("analyticsEnabled", () => {
  it("is on only for Vercel production", () => {
    expect(analyticsEnabled("production")).toBe(true);
    expect(analyticsEnabled("preview")).toBe(false);
    expect(analyticsEnabled("development")).toBe(false);
    expect(analyticsEnabled(undefined)).toBe(false);
  });
});

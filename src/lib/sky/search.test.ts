import { describe, expect, it } from "vitest";
import { buildIndex, searchIndex } from "./search";
import type { Star } from "./catalog";
import type { Messier } from "./messier";

const star = (id: number, name: string, mag: number): Star => ({
  id, name, mag, desig: "", con: "", bv: 0, eqj: [1, 0, 0],
});
const m31: Messier = { id: "M31", eqj: [1, 0, 0], desig: "NGC 224", type: "g", mag: 3.4, dim: "190", commonName: "Andromeda Galaxy" };
const index = buildIndex([star(1, "Sirius", -1.4), star(2, "Sirrah", 2), star(3, "", 3)], [m31]);

describe("search", () => {
  it("finds planets and the Moon", () => {
    expect(searchIndex(index, "jup")[0].ref).toEqual({ kind: "body", id: "Jupiter" });
  });
  it("is case insensitive and brightest first among prefix matches", () => {
    const r = searchIndex(index, "SIR");
    expect(r.map((e) => e.label)).toEqual(["Sirius", "Sirrah"]);
  });
  it("matches common names and designations", () => {
    expect(searchIndex(index, "andromeda")[0].ref).toEqual({ kind: "dso", id: "M31" });
    expect(searchIndex(index, "ngc 224")[0].ref).toEqual({ kind: "dso", id: "M31" });
  });
  it("skips unnamed stars and empty queries", () => {
    expect(index.some((e) => e.ref.kind === "star" && e.ref.id === 3)).toBe(false);
    expect(searchIndex(index, "  ")).toEqual([]);
  });
});

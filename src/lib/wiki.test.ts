import { describe, expect, it } from "vitest";
import { isValidTitle, normalizeSummary, wikiCandidates } from "./wiki";
import type { Star } from "./sky/catalog";
import type { Messier } from "./sky/messier";

const stars = new Map<number, Star>([
  [1, { id: 1, name: "Sirius", desig: "", con: "", mag: -1, bv: 0, eqj: [1, 0, 0] }],
  [2, { id: 2, name: "", desig: "", con: "", mag: 4, bv: 0, eqj: [1, 0, 0] }],
]);
const messier = new Map<string, Messier>([
  ["M31", { id: "M31", eqj: [1, 0, 0], desig: "", type: "g", mag: 3, dim: "", commonName: "Andromeda Galaxy" }],
  ["M40", { id: "M40", eqj: [1, 0, 0], desig: "", type: "g", mag: 9, dim: "", commonName: "" }],
]);
const data = { stars, messier };

describe("wikiCandidates", () => {
  it("disambiguates planets", () => {
    expect(wikiCandidates({ kind: "body", id: "Mars" }, data)).toEqual(["Mars (planet)", "Mars"]);
    expect(wikiCandidates({ kind: "body", id: "Moon" }, data)).toEqual(["Moon"]);
  });
  it("uses common names then Messier numbers", () => {
    expect(wikiCandidates({ kind: "dso", id: "M31" }, data)).toEqual(["Andromeda Galaxy", "Messier 31"]);
    expect(wikiCandidates({ kind: "dso", id: "M40" }, data)).toEqual(["Messier 40"]);
  });
  it("only looks up named stars", () => {
    expect(wikiCandidates({ kind: "star", id: 1 }, data)).toEqual(["Sirius (star)", "Sirius"]);
    expect(wikiCandidates({ kind: "star", id: 2 }, data)).toEqual([]);
  });
});

describe("normalizeSummary", () => {
  const ok = {
    type: "standard",
    title: "Sirius",
    thumbnail: { source: "https://upload.wikimedia.org/x.jpg", width: 320, height: 200 },
    content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Sirius" } },
  };
  it("extracts image and link", () => {
    expect(normalizeSummary(ok)).toEqual({
      title: "Sirius", url: "https://en.wikipedia.org/wiki/Sirius",
      image: "https://upload.wikimedia.org/x.jpg", imageWidth: 320, imageHeight: 200,
    });
  });
  it("accepts the thumb.wikimedia.org host the API actually returns", () => {
    const thumb = { ...ok, thumbnail: { source: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Mars.png/330px-Mars.png", width: 330, height: 330 } };
    expect(normalizeSummary(thumb)?.image).toContain("thumb.wikimedia.org");
  });
  it("allows pages without an image", () => {
    expect(normalizeSummary({ ...ok, thumbnail: undefined })?.image).toBeNull();
  });
  it("rejects disambiguation, foreign hosts and junk", () => {
    expect(normalizeSummary({ ...ok, type: "disambiguation" })).toBeNull();
    expect(normalizeSummary({ ...ok, content_urls: { desktop: { page: "https://evil.example/" } } })).toBeNull();
    expect(normalizeSummary({ ...ok, thumbnail: { source: "https://evil.example/x.jpg" } })?.image).toBeNull();
    expect(normalizeSummary(null)).toBeNull();
  });
});

describe("isValidTitle", () => {
  it("accepts article titles and rejects odd input", () => {
    expect(isValidTitle("Mars (planet)")).toBe(true);
    expect(isValidTitle("Messier 31")).toBe(true);
    expect(isValidTitle("../etc")).toBe(false);
    expect(isValidTitle("a?b=c")).toBe(false);
    expect(isValidTitle("")).toBe(false);
  });
});

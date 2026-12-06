// Builds compact catalogs in public/data from d3-celestial (BSD-3-Clause).
// Usage: node scripts/build-data.mjs [maxMag]
import { writeFileSync } from "node:fs";

const BASE = "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data";
const maxMag = Number(process.argv[2] ?? 5);
const get = async (f) => (await fetch(`${BASE}/${f}.json`)).json();
const r = (n, d) => Number(n.toFixed(d));

const [stars, names, lines, messier] = await Promise.all([
  get("stars.6"),
  get("starnames"),
  get("constellations.lines"),
  get("messier"),
]);

// Star row: [id, lon, lat, mag, bv, name, designation, constellation]
const starRows = stars.features
  .filter((f) => f.properties.mag < maxMag)
  .map((f) => {
    const n = names[f.id] ?? {};
    const desig = [n.bayer || n.flam, n.c].filter(Boolean).join(" ");
    return [
      f.id,
      r(f.geometry.coordinates[0], 4),
      r(f.geometry.coordinates[1], 4),
      f.properties.mag,
      Number(f.properties.bv) || 0,
      n.name ?? "",
      desig,
      n.c ?? "",
    ];
  })
  .sort((a, b) => a[3] - b[3]);

const constellations = lines.features.map((f) => ({
  id: f.id,
  lines: f.geometry.coordinates.map((l) => l.map(([lo, la]) => [r(lo, 3), r(la, 3)])),
}));

const messierRows = messier.features.map((f) => ({
  id: f.id,
  name: f.properties.name,
  desig: f.properties.desig,
  type: f.properties.type,
  mag: Number(f.properties.mag),
  dim: f.properties.dim,
  lon: r(f.geometry.coordinates[0], 4),
  lat: r(f.geometry.coordinates[1], 4),
}));

const write = (f, d) => writeFileSync(`public/data/${f}`, JSON.stringify(d));
write("stars.json", { maxMag, columns: ["id", "lon", "lat", "mag", "bv", "name", "desig", "con"], rows: starRows });
write("constellations.json", constellations);
write("messier.json", messierRows);
console.log(`stars ${starRows.length}, constellations ${constellations.length}, messier ${messierRows.length}`);

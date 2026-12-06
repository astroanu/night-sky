import { describe, expect, it } from "vitest";
import * as Astronomy from "astronomy-engine";
import {
  altAzToScene,
  applyMat3,
  eqjToSceneMatrix,
  lonLatToEqj,
  raDecToEqj,
  sceneToAltAz,
} from "./coords";

describe("raDecToEqj", () => {
  it("maps the celestial pole to +z", () => {
    const v = raDecToEqj(0, 90);
    expect(v[2]).toBeCloseTo(1);
    expect(Math.hypot(v[0], v[1])).toBeCloseTo(0);
  });
  it("maps RA 6h dec 0 to +y", () => {
    const v = raDecToEqj(6, 0);
    expect(v[1]).toBeCloseTo(1);
  });
  it("returns unit vectors", () => {
    const v = raDecToEqj(13.37, -42.1);
    expect(Math.hypot(...v)).toBeCloseTo(1);
  });
});

describe("lonLatToEqj", () => {
  it("treats negative longitude as RA wrapped into 0..24h", () => {
    const a = lonLatToEqj(-90, 10);
    const b = raDecToEqj(18, 10);
    a.forEach((x, i) => expect(x).toBeCloseTo(b[i]));
  });
});

describe("altAz round trip", () => {
  it("round trips", () => {
    const { altitude, azimuth } = sceneToAltAz(altAzToScene(33, 250));
    expect(altitude).toBeCloseTo(33);
    expect(azimuth).toBeCloseTo(250);
  });
  it("north is -z, east is +x, zenith is +y", () => {
    expect(altAzToScene(0, 0)[2]).toBeCloseTo(-1);
    expect(altAzToScene(0, 90)[0]).toBeCloseTo(1);
    expect(altAzToScene(90, 0)[1]).toBeCloseTo(1);
  });
});

describe("eqjToSceneMatrix", () => {
  it("matches astronomy-engine Horizon for a real star", () => {
    // Sirius, J2000: RA 6.7525h, Dec -16.7161. Amsterdam, 2026-12-06 21:00 UTC.
    const date = new Date("2026-12-06T21:00:00Z");
    const lat = 52.37;
    const lon = 4.89;
    const m = eqjToSceneMatrix(date, lat, lon);
    const { altitude, azimuth } = sceneToAltAz(applyMat3(m, raDecToEqj(6.7525, -16.7161)));

    const observer = new Astronomy.Observer(lat, lon, 0);
    // Horizon() needs equator-of-date coordinates, so rotate the vector first.
    const eqd = Astronomy.RotateVector(
      Astronomy.Rotation_EQJ_EQD(date),
      new Astronomy.Vector(...raDecToEqj(6.7525, -16.7161), Astronomy.MakeTime(date)),
    );
    const sph = Astronomy.SphereFromVector(eqd);
    const ref = Astronomy.Horizon(date, observer, sph.lon / 15, sph.lat, undefined);

    expect(altitude).toBeCloseTo(ref.altitude, 3);
    expect(azimuth).toBeCloseTo(ref.azimuth, 3);
  });

  it("puts the celestial pole at altitude = latitude, due north", () => {
    const m = eqjToSceneMatrix(new Date("2026-06-01T00:00:00Z"), 52, 5);
    const { altitude, azimuth } = sceneToAltAz(applyMat3(m, [0, 0, 1]));
    expect(altitude).toBeCloseTo(52, 0);
    const wrapped = azimuth > 180 ? azimuth - 360 : azimuth;
    expect(Math.abs(wrapped)).toBeLessThan(1);
  });
});

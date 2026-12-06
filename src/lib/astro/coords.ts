import * as Astronomy from "astronomy-engine";

export type Vec3 = [number, number, number];

const DEG = Math.PI / 180;

/**
 * Scene frame (three.js): x = east, y = up, z = south.
 * Looking down -z means looking north.
 */

/** RA (hours) and Dec (degrees), J2000, to a unit vector in the EQJ frame. */
export function raDecToEqj(raHours: number, decDeg: number): Vec3 {
  const ra = raHours * 15 * DEG;
  const dec = decDeg * DEG;
  const c = Math.cos(dec);
  return [c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec)];
}

/** Longitude/latitude in degrees (GeoJSON order, lon -180..180) to EQJ vector. */
export function lonLatToEqj(lonDeg: number, latDeg: number): Vec3 {
  const raHours = (((lonDeg % 360) + 360) % 360) / 15;
  return raDecToEqj(raHours, latDeg);
}

/** Row-major 3x3 matrix mapping EQJ vectors to the scene frame. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export function eqjToSceneMatrix(date: Date, latDeg: number, lonDeg: number): Mat3 {
  const observer = new Astronomy.Observer(latDeg, lonDeg, 0);
  const rot = Astronomy.Rotation_EQJ_HOR(date, observer);
  const col = (v: Vec3): Vec3 => {
    const h = Astronomy.RotateVector(rot, new Astronomy.Vector(v[0], v[1], v[2], Astronomy.MakeTime(date)));
    // HOR: x = north, y = west, z = up  ->  scene: x = east, y = up, z = south
    return [-h.y, h.z, -h.x];
  };
  const cx = col([1, 0, 0]);
  const cy = col([0, 1, 0]);
  const cz = col([0, 0, 1]);
  return [cx[0], cy[0], cz[0], cx[1], cy[1], cz[1], cx[2], cy[2], cz[2]];
}

export function applyMat3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** Scene-frame unit vector to azimuth (deg, 0 = N, 90 = E) and altitude (deg). */
export function sceneToAltAz(v: Vec3): { altitude: number; azimuth: number } {
  const altitude = Math.asin(Math.max(-1, Math.min(1, v[1]))) / DEG;
  const azimuth = (Math.atan2(v[0], -v[2]) / DEG + 360) % 360;
  return { altitude, azimuth };
}

export function altAzToScene(altitudeDeg: number, azimuthDeg: number): Vec3 {
  const a = altitudeDeg * DEG;
  const z = azimuthDeg * DEG;
  return [Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)];
}

import * as Astronomy from "astronomy-engine";
import type { BodyId } from "./bodies";

export type Target = { kind: "body"; id: BodyId } | { kind: "fixed"; raHours: number; decDeg: number };

export interface RiseSet {
  rise: Date | null;
  set: Date | null;
}

/** Next rise and set within 24 hours of `from`. Null when it does not happen (circumpolar or never up). */
export function nextRiseSet(target: Target, from: Date, latDeg: number, lonDeg: number): RiseSet {
  const observer = new Astronomy.Observer(latDeg, lonDeg, 0);
  let body: Astronomy.Body;
  if (target.kind === "body") {
    body = Astronomy.Body[target.id];
  } else {
    // Distance is unknown for most catalog objects. It does not affect rise/set at this accuracy.
    Astronomy.DefineStar(Astronomy.Body.Star1, target.raHours, target.decDeg, 1000);
    body = Astronomy.Body.Star1;
  }
  const rise = Astronomy.SearchRiseSet(body, observer, +1, from, 1);
  const set = Astronomy.SearchRiseSet(body, observer, -1, from, 1);
  return { rise: rise ? rise.date : null, set: set ? set.date : null };
}

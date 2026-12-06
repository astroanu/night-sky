import { beforeEach, describe, expect, it } from "vitest";
import { GREENWICH } from "@/lib/geo/location";
import { useSkyStore } from "./sky";

const tokyo = { lat: 35.68, lon: 139.69, label: "Tokyo", tz: "Asia/Tokyo" };
const paris = { lat: 48.85, lon: 2.35, label: "Paris", tz: "Europe/Paris" };

beforeEach(() => useSkyStore.setState({ location: GREENWICH, locationSource: "default" }));

describe("location precedence", () => {
  it("lets higher-ranked sources replace lower ones", () => {
    const s = useSkyStore.getState();
    s.setLocation(tokyo, "ip");
    expect(useSkyStore.getState().location.label).toBe("Tokyo");
    useSkyStore.getState().setLocation(paris, "geolocation");
    expect(useSkyStore.getState().location.label).toBe("Paris");
  });
  it("never lets automatic detection override a manual choice", () => {
    useSkyStore.getState().setLocation(tokyo, "manual");
    useSkyStore.getState().setLocation(paris, "geolocation");
    useSkyStore.getState().setLocation(paris, "ip");
    expect(useSkyStore.getState().location.label).toBe("Tokyo");
  });
  it("does not let a late IP answer override geolocation", () => {
    useSkyStore.getState().setLocation(paris, "geolocation");
    useSkyStore.getState().setLocation(tokyo, "ip");
    expect(useSkyStore.getState().location.label).toBe("Paris");
  });
  it("defaults to manual and allows changing a manual choice", () => {
    useSkyStore.getState().setLocation(tokyo);
    useSkyStore.getState().setLocation(paris);
    expect(useSkyStore.getState().location.label).toBe("Paris");
  });
});

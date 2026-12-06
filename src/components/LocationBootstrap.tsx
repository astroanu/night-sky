"use client";

import { useEffect } from "react";
import { SAVED_LOCATION_KEY, parseLocation } from "@/lib/geo/location";
import { browserTimeZone } from "@/lib/geo/timezone";
import { useSkyStore } from "@/store/sky";

/**
 * Picks the starting location: saved choice, else IP estimate, refined by browser geolocation.
 * Automatic sources never override a manual or saved choice (see the store).
 */
export default function LocationBootstrap() {
  useEffect(() => {
    const { setLocation } = useSkyStore.getState();
    const saved = parseLocation(localStorage.getItem(SAVED_LOCATION_KEY));
    if (saved) {
      setLocation(saved, "saved");
      return;
    }

    let cancelled = false;
    fetch("/api/locate")
      .then((r) => r.json())
      .then(({ location }) => {
        if (cancelled || !location) return;
        setLocation(
          { lat: location.lat, lon: location.lon, label: location.city || "Approximate location", tz: location.timezone },
          "ip",
        );
      })
      .catch(() => {});

    // Ask for precise location after the first frame so the sky is never blocked on the prompt.
    const timer = window.setTimeout(() => {
      navigator.geolocation?.getCurrentPosition(
        (pos) => {
          if (cancelled) return;
          setLocation(
            { lat: pos.coords.latitude, lon: pos.coords.longitude, label: "My location", tz: browserTimeZone() },
            "geolocation",
          );
        },
        () => {},
        { timeout: 15_000, maximumAge: 600_000 },
      );
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}

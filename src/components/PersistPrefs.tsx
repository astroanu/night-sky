"use client";

import { useEffect } from "react";
import { LAYER_KEYS, SAVED_PREFS_KEY, parsePrefs, serializePrefs, type Layers } from "@/lib/persist";
import { SAVED_LOCATION_KEY } from "@/lib/geo/location";
import { useSkyStore } from "@/store/sky";

/**
 * Restores the last camera view and layer toggles from localStorage, then saves changes.
 * Mount before UrlSync so a shared link still wins over saved values.
 * Locations chosen by hand are saved by the picker; locations from a link are saved here.
 */
export default function PersistPrefs() {
  useEffect(() => {
    const st = useSkyStore.getState();
    const prefs = parsePrefs(localStorage.getItem(SAVED_PREFS_KEY));
    if (prefs.view) st.setView(prefs.view);
    st.setLayers(prefs.layers);

    const save = () => {
      const s = useSkyStore.getState();
      const layers = Object.fromEntries(LAYER_KEYS.map((k) => [k, s[k]])) as Layers;
      try {
        localStorage.setItem(SAVED_PREFS_KEY, serializePrefs(s.view, layers));
      } catch {
        // storage full or blocked: preferences just will not persist
      }
    };
    let timer = 0;
    const unsub = useSkyStore.subscribe((s, prev) => {
      if (s.location !== prev.location && s.locationSource === "url") {
        try {
          localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(s.location));
        } catch {}
      }
      if (s.view !== prev.view || LAYER_KEYS.some((k) => s[k] !== prev[k])) {
        window.clearTimeout(timer);
        timer = window.setTimeout(save, 500);
      }
    });
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      unsub();
      window.removeEventListener("pagehide", save);
    };
  }, []);

  return null;
}

"use client";

import { useEffect } from "react";
import { currentQuery } from "@/store/share";
import { decodeState } from "@/lib/sky/urlstate";
import { normalizeView } from "@/lib/sky/camera";
import { useSkyStore } from "@/store/sky";

/** Restores state from the URL on load, then mirrors changes into it twice a second. */
export default function UrlSync() {
  useEffect(() => {
    const st = useSkyStore.getState();
    const d = decodeState(window.location.search);
    if (d.location) st.setLocation(d.location, "url");
    if (d.simMs !== undefined) st.setClock((c) => ({ ...c, live: false, playing: false, simMs: d.simMs! }));
    if (d.view) st.setView(normalizeView({ ...st.view, ...d.view }));
    if (d.selected) st.setSelected(d.selected);

    let last = window.location.search.replace(/^\?/, "");
    const write = () => {
      const q = currentQuery();
      if (q === last) return;
      last = q;
      window.history.replaceState(null, "", `?${q}`);
    };
    // Time and camera change constantly, so they are mirrored on a timer.
    // Location and selection are discrete user choices, so write them at once.
    const id = window.setInterval(write, 500);
    const unsub = useSkyStore.subscribe((s, prev) => {
      if (s.location !== prev.location || s.selected !== prev.selected) write();
    });
    window.addEventListener("pagehide", write);
    return () => {
      window.clearInterval(id);
      unsub();
      window.removeEventListener("pagehide", write);
    };
  }, []);

  return null;
}

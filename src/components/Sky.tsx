"use client";

import { useEffect, useRef } from "react";
import { loadSkyData, SkyEngine } from "@/lib/sky/engine";
import { parseStars } from "@/lib/sky/catalog";
import { parseMessier } from "@/lib/sky/messier";
import { useSkyStore } from "@/store/sky";

export default function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let engine: SkyEngine | undefined;
    let cancelled = false;
    loadSkyData().then((data) => {
      if (cancelled) return;
      useSkyStore.getState().setStars(new Map(parseStars(data.stars).map((s) => [s.id, s])));
      useSkyStore.getState().setMessier(new Map(parseMessier(data.messier).map((m) => [m.id, m])));
      engine = new SkyEngine(canvas, data);
      (window as unknown as { __skyStore: typeof useSkyStore }).__skyStore = useSkyStore; // e2e hook
      canvas.dataset.ready = "true";
    });
    return () => {
      cancelled = true;
      engine?.dispose();
    };
  }, []);

  // The engine adds a label layer next to the canvas, so give it a wrapper React leaves alone.
  return (
    <div className="absolute inset-0">
      <canvas ref={ref} data-testid="sky" className="block h-full w-full touch-none" />
    </div>
  );
}

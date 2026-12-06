"use client";

import { useEffect, useRef } from "react";
import { loadSkyData, SkyEngine } from "@/lib/sky/engine";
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
      engine = new SkyEngine(canvas, data);
      (window as unknown as { __skyStore: typeof useSkyStore }).__skyStore = useSkyStore; // e2e hook
      canvas.dataset.ready = "true";
    });
    return () => {
      cancelled = true;
      engine?.dispose();
    };
  }, []);

  return <canvas ref={ref} data-testid="sky" className="block h-full w-full touch-none" />;
}

"use client";

import { useSyncExternalStore } from "react";
import Tip from "./Tip";
import { tzOffsetMinutes } from "@/lib/geo/timezone";
import { useSkyStore } from "@/store/sky";
import { formatRate, reverse, setPlaying, setTime, stepSpeed } from "@/lib/sky/clock";
import { formatDateTime, fromInputValue, toInputValue } from "@/lib/sky/format";

const btn =
  "min-h-10 min-w-10 rounded-md bg-white/10 px-3 text-sm text-white hover:bg-white/20 active:bg-white/30 disabled:opacity-40";

const noopSubscribe = () => () => {};
/** False during SSR and hydration, true afterwards. Avoids time/timezone mismatches. */
const useMounted = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

export default function TimeControls() {
  const mounted = useMounted();
  // Select whole seconds so the HUD re-renders at 1 Hz, not every frame.
  const second = useSkyStore((s) => Math.floor(s.clock.simMs / 1000));
  const playing = useSkyStore((s) => s.clock.playing);
  const rate = useSkyStore((s) => s.clock.rate);
  const live = useSkyStore((s) => s.clock.live);
  const setClock = useSkyStore((s) => s.setClock);
  const goLive = useSkyStore((s) => s.goLive);

  const tz = useSkyStore((s) => s.location.tz);
  const ms = second * 1000;
  const off = tzOffsetMinutes(ms, tz);

  return (
    <div
      data-testid="time-controls"
      className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl bg-black/60 p-2 backdrop-blur"
    >
      <Tip label="Reverse time direction" side="top"><button className={btn} aria-label="Reverse" onClick={() => setClock(reverse)}>
        ⇄
      </button></Tip>
      <Tip label="Slower" side="top"><button className={btn} aria-label="Slower" onClick={() => setClock((c) => stepSpeed(c, -1))}>
        −
      </button></Tip>
      <Tip label={playing ? "Pause" : "Play"} side="top">
        <button
          className={btn}
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setClock((c) => setPlaying(c, !c.playing))}
        >
          {playing ? "❚❚" : "▶"}
        </button>
      </Tip>
      <Tip label="Faster" side="top"><button className={btn} aria-label="Faster" onClick={() => setClock((c) => stepSpeed(c, 1))}>
        +
      </button></Tip>
      <span className="w-16 text-center font-mono text-xs text-white/80" data-testid="rate">
        {live ? "live" : formatRate(rate)}
      </span>
      <Tip label="Jump to the current time" side="top"><button className={btn} onClick={goLive} disabled={live}>
        Now
      </button></Tip>
      <Tip label="Pick a date and time" side="top">
      <input
        type="datetime-local"
        aria-label="Date and time"
        className="min-h-10 rounded-md bg-white/10 px-2 text-sm text-white [color-scheme:dark]"
        value={mounted ? toInputValue(ms, off) : ""}
        onChange={(e) => {
          const t = fromInputValue(e.target.value, off);
          if (t !== null) setClock((c) => setTime(c, t));
        }}
      />
      </Tip>
      <span className="w-full text-center font-mono text-xs text-white/60 sm:w-auto" data-testid="clock-text">
        {mounted ? formatDateTime(ms, off) : "\u00a0"}
      </span>
    </div>
  );
}

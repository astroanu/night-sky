"use client";

import { useSkyStore } from "@/store/sky";
import { tzOffsetMinutes } from "@/lib/geo/timezone";
import { describeObject } from "@/lib/sky/describe";

export default function InfoSheet() {
  const selected = useSkyStore((s) => s.selected);
  const stars = useSkyStore((s) => s.stars);
  const messier = useSkyStore((s) => s.messier);
  const setSelected = useSkyStore((s) => s.setSelected);
  const lat = useSkyStore((s) => s.location.lat);
  const lon = useSkyStore((s) => s.location.lon);
  const tz = useSkyStore((s) => s.location.tz);
  // Details refresh every 10 sim-seconds, not every frame.
  const bucket = useSkyStore((s) => Math.floor(s.clock.simMs / 10_000));

  if (!selected) return null;
  const ms = bucket * 10_000;
  const info = describeObject(selected, { stars, messier }, { date: new Date(ms), lat, lon, offsetMin: tzOffsetMinutes(ms, tz) });
  if (!info) return null;

  return (
    <section
      data-testid="info-sheet"
      aria-label={`${info.title} details`}
      className="pointer-events-auto max-h-[45vh] w-full max-w-md overflow-y-auto rounded-t-2xl rounded-b-xl bg-black/75 p-4 text-white shadow-xl backdrop-blur"
    >
      <header className="mb-2 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold leading-tight">{info.title}</h2>
          {info.subtitle && <p className="text-sm text-white/60">{info.subtitle}</p>}
        </div>
        <button
          aria-label="Close"
          onClick={() => setSelected(null)}
          className="min-h-10 min-w-10 rounded-md bg-white/10 text-lg hover:bg-white/20"
        >
          ×
        </button>
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {info.rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-white/50">{r.label}</dt>
            <dd className="text-right">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

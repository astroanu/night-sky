"use client";

import { useEffect, useState } from "react";
import { wikiCandidates, type WikiSummary } from "@/lib/wiki";
import { useSkyStore } from "@/store/sky";
import { tzOffsetMinutes } from "@/lib/geo/timezone";
import { describeObject } from "@/lib/sky/describe";

const wikiCache = new Map<string, WikiSummary | null>();

/** Wikipedia thumbnail and link for the selected object, or null while loading or if none exists. */
function useWiki(key: string | null, titles: string[]): WikiSummary | null {
  const [state, setState] = useState<{ key: string; page: WikiSummary | null } | null>(null);
  useEffect(() => {
    if (!key || titles.length === 0) return;
    if (wikiCache.has(key)) return;
    const ctl = new AbortController();
    const qs = titles.map((t) => `t=${encodeURIComponent(t)}`).join("&");
    fetch(`/api/wiki?${qs}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : { page: null }))
      .then((b: { page: WikiSummary | null }) => {
        wikiCache.set(key, b.page);
        setState({ key, page: b.page });
      })
      .catch(() => {});
    return () => ctl.abort();
    // titles derive from key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (key && wikiCache.has(key)) return wikiCache.get(key) ?? null;
  return state && state.key === key ? state.page : null;
}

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

  const titles = selected ? wikiCandidates(selected, { stars, messier }) : [];
  const wiki = useWiki(selected && titles.length ? `${selected.kind}-${selected.id}` : null, titles);

  if (!selected) return null;
  const ms = bucket * 10_000;
  const info = describeObject(selected, { stars, messier }, { date: new Date(ms), lat, lon, offsetMin: tzOffsetMinutes(ms, tz) });
  if (!info) return null;

  return (
    <section
      data-testid="info-sheet"
      aria-label={`${info.title} details`}
      className="pointer-events-auto max-h-[50vh] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl bg-black/75 p-3 text-white shadow-xl backdrop-blur"
    >
      <header className="mb-2 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold leading-tight">{info.title}</h2>
          {info.subtitle && <p className="text-xs text-white/60">{info.subtitle}</p>}
        </div>
        <button
          aria-label="Close"
          onClick={() => setSelected(null)}
          className="min-h-10 min-w-10 rounded-md bg-white/10 text-lg hover:bg-white/20"
        >
          ×
        </button>
      </header>
      {wiki && (
        <a
          href={wiki.url}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="wiki-link"
          className="mb-2 block overflow-hidden rounded-lg bg-white/5 hover:bg-white/10"
        >
          {wiki.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={wiki.image}
              alt={wiki.title}
              width={wiki.imageWidth ?? undefined}
              height={wiki.imageHeight ?? undefined}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="max-h-36 w-full object-cover"
            />
          )}
          <span className="block px-2 py-1 text-xs text-sky-300">Read on Wikipedia ↗</span>
        </a>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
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

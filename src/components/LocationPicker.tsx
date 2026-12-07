"use client";

import { useEffect, useRef, useState } from "react";
import { placeLabel, type Place } from "@/lib/geo/geocode";
import { SAVED_LOCATION_KEY, type Location } from "@/lib/geo/location";
import { browserTimeZone } from "@/lib/geo/timezone";
import { useSkyStore } from "@/store/sky";

export default function LocationPicker() {
  const location = useSkyStore((s) => s.location);
  const setLocation = useSkyStore((s) => s.setLocation);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const seq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus once the panel is interactive (it is inert while closed).
  useEffect(() => {
    if (!open) return;
    // Visibility flips on the first transition frame, so retry briefly until focus sticks.
    let tries = 0;
    const id = window.setInterval(() => {
      inputRef.current?.focus({ preventScroll: true });
      if (document.activeElement === inputRef.current || ++tries > 20) window.clearInterval(id);
    }, 25);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++seq.current;
    const timer = window.setTimeout(async () => {
      setStatus("loading");
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { places: Place[] };
        if (id !== seq.current) return; // a newer search superseded this one
        setPlaces(body.places);
        setStatus("idle");
      } catch {
        if (id === seq.current) setStatus("error");
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const choose = (loc: Location) => {
    setLocation(loc, "manual");
    localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(loc));
    setOpen(false);
    setQuery("");
    setPlaces([]);
  };

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) =>
        choose({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: "My location", tz: browserTimeZone() }),
      () => setStatus("error"),
      { timeout: 15_000 },
    );
  };

  const shown = query.trim().length >= 2 ? places : [];

  return (
    <div className="pointer-events-auto w-72 max-w-[calc(100vw-1.5rem)]" data-testid="location-picker">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-10 w-full items-center gap-2 rounded-xl bg-black/60 px-3 text-left text-sm text-white backdrop-blur hover:bg-black/70"
      >
        <span aria-hidden>📍</span>
        <span className="truncate" data-testid="location-label">{location.label}</span>
      </button>
      {/* Always mounted so the panel can slide: grid rows animate 0fr to 1fr. */}
      <div
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity,margin,visibility] duration-250 ease-out motion-reduce:transition-none ${
          open ? "mt-2 grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden rounded-xl">
        <div className="bg-black/75 p-3 text-white backdrop-blur">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for a city"
            aria-label="Search for a city"
            className="min-h-10 w-full rounded-md bg-white/10 px-3 text-sm placeholder:text-white/40"
          />
          <ul className="mt-2 max-h-60 overflow-y-auto" role="listbox" aria-label="Results">
            {shown.map((p) => (
              <li key={`${p.lat},${p.lon}`}>
                <button
                  role="option"
                  aria-selected={false}
                  onClick={() => choose({ lat: p.lat, lon: p.lon, label: placeLabel(p), tz: p.timezone })}
                  className="min-h-10 w-full rounded-md px-2 py-1 text-left text-sm hover:bg-white/10"
                >
                  {placeLabel(p)}
                </button>
              </li>
            ))}
          </ul>
          {status === "loading" && <p className="mt-2 text-xs text-white/50">Searching…</p>}
          {status === "error" && <p className="mt-2 text-xs text-red-300">Could not complete that request.</p>}
          {status === "idle" && query.trim().length >= 2 && shown.length === 0 && (
            <p className="mt-2 text-xs text-white/50">No results.</p>
          )}
          <button onClick={useMyLocation} className="mt-2 min-h-10 w-full rounded-md bg-white/10 text-sm hover:bg-white/20">
            Use my location
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

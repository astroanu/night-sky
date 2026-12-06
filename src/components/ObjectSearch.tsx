"use client";

import { useMemo, useState } from "react";
import { buildIndex, searchIndex, type SearchEntry } from "@/lib/sky/search";
import { useSkyStore } from "@/store/sky";

export default function ObjectSearch() {
  const stars = useSkyStore((s) => s.stars);
  const messier = useSkyStore((s) => s.messier);
  const setSelected = useSkyStore((s) => s.setSelected);
  const requestCenter = useSkyStore((s) => s.requestCenter);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const index = useMemo(() => buildIndex(stars.values(), messier.values()), [stars, messier]);
  const results = useMemo(() => searchIndex(index, query), [index, query]);

  const choose = (e: SearchEntry) => {
    setSelected(e.ref);
    requestCenter(e.ref);
    setQuery("");
    setActive(0);
  };

  return (
    <div className="pointer-events-auto w-72 max-w-[calc(100vw-1.5rem)]" data-testid="object-search">
      <input
        type="search"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="object-search-results"
        aria-label="Search sky objects"
        placeholder="Search stars, planets, Messier"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            choose(results[active]);
          } else if (e.key === "Escape") {
            setQuery("");
          }
        }}
        className="min-h-11 w-full rounded-xl bg-black/65 px-3 text-base text-white placeholder:text-white/40 backdrop-blur focus:outline focus:outline-2 focus:outline-white/50"
      />
      {results.length > 0 && (
        <ul id="object-search-results" role="listbox" className="mt-1 overflow-hidden rounded-xl bg-black/80 backdrop-blur">
          {results.map((e, i) => (
            <li key={`${e.ref.kind}-${e.ref.id}`} role="option" aria-selected={i === active}>
              <button
                onClick={() => choose(e)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm text-white ${
                  i === active ? "bg-white/15" : "hover:bg-white/10"
                }`}
              >
                <span>{e.label}</span>
                <span className="text-white/50">{e.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

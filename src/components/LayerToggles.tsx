"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import Tip from "./Tip";
import { currentQuery } from "@/store/share";
import { useSkyStore } from "@/store/sky";

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const ICONS = {
  lines: svg(
    <>
      <polyline points="4,18 9,11 14,14 20,5" />
      <circle cx="4" cy="18" r="1.6" fill="currentColor" />
      <circle cx="9" cy="11" r="1.6" fill="currentColor" />
      <circle cx="14" cy="14" r="1.6" fill="currentColor" />
      <circle cx="20" cy="5" r="1.6" fill="currentColor" />
    </>,
  ),
  deepSky: svg(
    <>
      <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)" />
      <ellipse cx="12" cy="12" rx="4.5" ry="2" transform="rotate(-30 12 12)" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>,
  ),
  planets: svg(
    <>
      <circle cx="12" cy="12" r="5" />
      <ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-20 12 12)" />
    </>,
  ),
  milkyWay: svg(
    <>
      <path d="M2 17c4-1 6-6 10-6s6 3 10 1" />
      <path d="M2 12c4-1 6-6 10-6s6 3 10 1" />
      <circle cx="7" cy="19" r="0.7" fill="currentColor" />
      <circle cx="17" cy="16" r="0.7" fill="currentColor" />
      <circle cx="12" cy="4" r="0.7" fill="currentColor" />
    </>,
  ),
  daylight: svg(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </>,
  ),
  ground: svg(
    <>
      <path d="M2 20h20" />
      <path d="M5 20c0-4 1-6 2-8M8 20c0-3 0-5-1-7M11 20c0-4 1-7 3-9M14 20c0-3 0-5 2-7M18 20c0-4-1-6-2-8" />
    </>,
  ),
  share: svg(
    <>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6" />
    </>,
  ),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7" />),
  info: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <circle cx="12" cy="7.5" r="0.6" fill="currentColor" />
    </>,
  ),
};

const base = "flex min-h-10 min-w-10 items-center justify-center rounded-md hover:bg-white/20";

function Toggle({ label, icon, on, onClick }: { label: string; icon: ReactNode; on: boolean; onClick: () => void }) {
  return (
    <Tip label={label}>
      <button
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={onClick}
        className={`${base} ${on ? "bg-sky-500/40 text-white" : "bg-white/10 text-white/60"}`}
      >
        {icon}
      </button>
    </Tip>
  );
}

export default function LayerToggles() {
  const layers = {
    showConstellations: useSkyStore((s) => s.showConstellations),
    showPlanets: useSkyStore((s) => s.showPlanets),
    showMessier: useSkyStore((s) => s.showMessier),
    showMilkyWay: useSkyStore((s) => s.showMilkyWay),
    showDaylight: useSkyStore((s) => s.showDaylight),
    showGround: useSkyStore((s) => s.showGround),
  };
  const toggle = useSkyStore((s) => s.toggleLayer);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${currentQuery()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copy this link", url);
    }
  };
  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-xl sm:flex-row bg-black/60 p-2 backdrop-blur" data-testid="layers">
      <Toggle label="Constellation lines" icon={ICONS.lines} on={layers.showConstellations} onClick={() => toggle("showConstellations")} />
      <Toggle label="Planets" icon={ICONS.planets} on={layers.showPlanets} onClick={() => toggle("showPlanets")} />
      <Toggle label="Deep sky" icon={ICONS.deepSky} on={layers.showMessier} onClick={() => toggle("showMessier")} />
      <Toggle label="Milky Way" icon={ICONS.milkyWay} on={layers.showMilkyWay} onClick={() => toggle("showMilkyWay")} />
      <Toggle label="Daylight" icon={ICONS.daylight} on={layers.showDaylight} onClick={() => toggle("showDaylight")} />
      <Toggle label="Ground" icon={ICONS.ground} on={layers.showGround} onClick={() => toggle("showGround")} />
      <Tip label={copied ? "Link copied" : "Share link"}>
        <button onClick={share} aria-label={copied ? "Link copied" : "Share"} className={`${base} bg-white/10 text-white`}>
          {copied ? ICONS.check : ICONS.share}
        </button>
      </Tip>
      <Tip label="About and credits">
        <Link href="/about" aria-label="About and credits" className={`${base} bg-white/10 text-white`}>
          {ICONS.info}
        </Link>
      </Tip>
    </div>
  );
}

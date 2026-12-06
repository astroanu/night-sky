"use client";

import Link from "next/link";
import { useState } from "react";
import { currentQuery } from "@/store/share";
import { useSkyStore } from "@/store/sky";

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`min-h-10 rounded-md px-3 text-sm ${on ? "bg-sky-500/40 text-white" : "bg-white/10 text-white/60"} hover:bg-white/20`}
    >
      {label}
    </button>
  );
}

export default function LayerToggles() {
  const showConstellations = useSkyStore((s) => s.showConstellations);
  const showMessier = useSkyStore((s) => s.showMessier);
  const toggleConstellations = useSkyStore((s) => s.toggleConstellations);
  const toggleMessier = useSkyStore((s) => s.toggleMessier);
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
    <div className="pointer-events-auto flex gap-2 rounded-xl bg-black/60 p-2 backdrop-blur" data-testid="layers">
      <Toggle label="Lines" on={showConstellations} onClick={toggleConstellations} />
      <Toggle label="Deep sky" on={showMessier} onClick={toggleMessier} />
      <button onClick={share} className="min-h-10 rounded-md bg-white/10 px-3 text-sm text-white hover:bg-white/20">
        {copied ? "Copied" : "Share"}
      </button>
      <Link
        href="/about"
        aria-label="About and credits"
        className="flex min-h-10 min-w-10 items-center justify-center rounded-md bg-white/10 text-sm text-white hover:bg-white/20"
      >
        ⓘ
      </Link>
    </div>
  );
}

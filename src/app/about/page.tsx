import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About and credits" };

const credits = [
  {
    name: "d3-celestial",
    use: "Star positions, constellation lines and Messier objects",
    license: "BSD 3-Clause, Copyright (c) Olaf Frohn",
    href: "https://github.com/ofrohn/d3-celestial",
  },
  {
    name: "astronomy-engine",
    use: "Positions of the Sun, Moon and planets, rise and set times, sky orientation",
    license: "MIT, Copyright (c) Don Cross",
    href: "https://github.com/cosinekitty/astronomy",
  },
  {
    name: "Open-Meteo Geocoding API",
    use: "City search and time zones",
    license: "CC BY 4.0",
    href: "https://open-meteo.com/en/docs/geocoding-api",
  },
  { name: "three.js", use: "WebGL rendering", license: "MIT", href: "https://threejs.org" },
];

export default function About() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-white">
      <Link href="/" className="text-sm text-sky-300 hover:underline">
        ← Back to the sky
      </Link>
      <h1 className="mt-4 text-3xl font-semibold">Night Sky</h1>
      <p className="mt-3 text-white/80">
        An interactive sky for any place and time. Drag to look around, scroll or pinch to zoom, tap an object for
        details, and use the time controls to play the sky forward or backward.
      </p>
      <p className="mt-3 text-sm text-white/60">
        Star positions use J2000 catalog coordinates with precession applied, so they are accurate to well under a
        degree. The catalog includes stars brighter than magnitude 5. Location is approximate until you allow browser
        location or pick a city.
      </p>
      <h2 className="mt-8 text-xl font-semibold">Credits</h2>
      <ul className="mt-3 space-y-4">
        {credits.map((c) => (
          <li key={c.name}>
            <a href={c.href} className="font-medium text-sky-300 hover:underline" rel="noreferrer">
              {c.name}
            </a>
            <p className="text-sm text-white/70">{c.use}</p>
            <p className="text-xs text-white/50">{c.license}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}

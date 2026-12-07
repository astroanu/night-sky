# Night Sky: Spec

A public web app that draws the night sky like Stellarium.

## Product
- Desktop and mobile equally.
- First load: live "now" at 1x, playing, facing south, 60 deg FOV, 30 deg altitude.
- Info is shown in one sheet at a time, top left under the location picker and object search (floating windows deferred). Search finds planets, Sun, Moon, Messier objects and named stars, and points the camera at the result. Zooming keeps the selected object centered.
- Shareable URL: location, simulated time, selection, camera direction, FOV.
  Written with debounced `history.replaceState`. "Now" mode omits time.
- Metadata and OG image, PWA with offline catalogs, Vercel Web Analytics.

## Sky
- Stars (mag < 5), constellation lines, Sun, Moon, planets, Messier objects.
- Data: d3-celestial (stars, lines, Messier), attribution page required.
- astronomy-engine: bodies, rise/set, coordinate conversion.
- Look: glow sprites, size from magnitude, color from B-V, Moon phase shader,
  horizon with ground fill, N/E/S/W labels, name labels. Toolbar toggles (constellation lines, planets, deep sky, Milky Way, daylight, ground) fade objects in and out. The last view, toggles and manually chosen location are saved in localStorage; a shared link overrides them. The Milky Way is a procedural shader band, not survey imagery.

## Controls
- Play, pause, reverse, speed steps, "now", date/time picker.
- Location: browser geolocation, fallback Vercel IP headers, then Greenwich.
- City search through a Next route handler calling Open-Meteo (returns timezone).
- Info sheet: name, designation, magnitude, color class, RA/Dec, alt/az,
  rise/set, Moon phase. No stars distance or spectral type (not in the data).

## Tech
- TypeScript, Next.js App Router, Tailwind, Zustand.
- three.js, perspective camera (FOV 1 to ~100 deg), imperative scene class
  outside React, reading/writing the Zustand store.
- CPU nearest-neighbor picking (20 px touch, 10 px mouse, brighter wins).
- Vitest unit tests, one Playwright smoke test, GitHub Actions, Vercel.

## Risks
- Sparse sky at narrow FOV with mag < 5 (data swap later).
- Open-Meteo free tier and Vercel Hobby are non-commercial.

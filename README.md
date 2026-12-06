# Night Sky

Browser night sky, like Stellarium. See [docs/SPEC.md](docs/SPEC.md) and [docs/PLAN.md](docs/PLAN.md).

## Develop
```
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
npm run e2e        # Playwright tests (own production build on port 3100, dist dir .next-e2e)
```

## Data
`npm run data` rebuilds `public/data/*.json` from d3-celestial (BSD-3-Clause). Pass a magnitude limit: `node scripts/build-data.mjs 6`.

## Architecture
- `src/lib/astro`: pure astronomy helpers (coordinate frames, bodies, rise/set) over astronomy-engine.
- `src/lib/sky`: pure sky logic (camera, clock, picking, catalogs, descriptions, URL state) and the three.js `SkyEngine`.
- `src/lib/geo`: location, time zones, geocoding and IP helpers.
- `src/store/sky.ts`: Zustand store shared by the engine and React UI. The engine owns the render loop and reads the store each frame.
- `src/app/api`: `/api/geocode` (Open-Meteo proxy) and `/api/locate` (Vercel IP headers).
- Scene frame: x = east, y = up, z = south. Camera yaw 0 faces north.

## Branching and pipelines
- `main` is production and deploys to https://sky.openstage.link through the Vercel Git integration.
- Work on a short-lived branch (`feat/...`, `fix/...`) and open a PR into `main`. Each PR gets a Vercel preview URL (protected by Vercel login).
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests and Playwright e2e on every PR and on `main`.
- `main` is protected: changes need a PR and a passing `test` check. The repo owner can bypass in an emergency.
- After each production deploy, `.github/workflows/production-check.yml` smoke-checks the live site (page, manifest, catalogs, both APIs).
- Roll back from the Vercel dashboard (Deployments, Promote an older deployment) or `vercel rollback`.

## Deploy (Vercel)
1. Import the GitHub repo in Vercel (framework: Next.js, no env vars needed).
2. Analytics: Web Analytics is enabled on the project and only loads on production deployments (`VERCEL_ENV=production`).
3. Check `/api/locate` on the deployed URL returns a location (needs Vercel IP headers).
Hobby tier is non-commercial. Move to Pro before monetizing, and review the Open-Meteo terms.

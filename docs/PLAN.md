# Build plan

Status key: [x] done, [ ] todo. Updated as work lands.

1. [ ] Scaffold, tooling (Vitest, Playwright, CI), store, docs
2. [ ] Math core: time, sidereal/alt-az, projection helpers (tested)
3. [ ] three.js scene with stars, drag and zoom camera
4. [ ] Time engine and controls, horizon and labels
5. [ ] Solar system bodies, Moon phase
6. [ ] Picking and info sheet
7. [ ] Messier objects (constellation lines already done in step 3)
8. [ ] Location: geolocation, IP fallback, city search
9. [x] URL state, Share button, PWA (offline catalogs), metadata, OG image, icons, Vercel Analytics, about/credits page
10. [x] Name labels for bright stars, planets, Sun, Moon, named Messier objects (collision-avoiding, zoom-dependent)
11. [x] Production deploy live at https://sky.openstage.link (Web Analytics on, production only). Redeploy with `vercel deploy --prod`.

## Known gaps and follow-ups
- Floating info windows (original request) are deferred. The sheet sits top left everywhere, below an object search.
- Stars are limited to magnitude < 5. Raise with `node scripts/build-data.mjs 6` (then check load time).
- `/api/geocode` has no rate limiting. Add one (for example Vercel WAF or Upstash) before heavy traffic.
- Open-Meteo free tier and Vercel Hobby are non-commercial.
- Moon and planets recompute every 30 simulated seconds, not every frame.
- Check the d3-celestial copyright notice wording on the About page before launch.

## Delivery
- Trunk-based: short-lived branches, PRs into `main`, `main` auto-deploys to https://sky.openstage.link.
- `main` is protected (PR plus passing `test` check). Details in README under "Branching and pipelines".

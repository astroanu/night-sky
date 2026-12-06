# Night Sky

Browser night sky, like Stellarium. See [docs/SPEC.md](docs/SPEC.md) and [docs/PLAN.md](docs/PLAN.md).

## Develop
```
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
npm run e2e        # Playwright smoke test
```

## Data
`npm run data` rebuilds `public/data/*.json` from d3-celestial (BSD-3-Clause). Pass a magnitude limit: `node scripts/build-data.mjs 6`.

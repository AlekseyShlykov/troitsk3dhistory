# Solnechnaya — A Journey Through Time

A playable browser-based third-person walk through Solnechnaya Street in **Troitsk, Moscow**. Travel between **1985, 2005 and 2025** at the same location. Babylon.js, TypeScript and Vite; static hosting, no backend or API key at runtime.

This is an evidence-aware first prototype. Real OSM footprints and roads are integrated; historical facade details and much of the environment remain procedural. It is not yet a photographically verified historical reconstruction. See the in-game inspector, research atlas and [coverage report](reports/data_coverage.md).

## Run locally

Requires Node 22.12+ (tested 22.18), npm and Python 3.8+ for offline data preparation. The prepared character and geographical data are included, so Blender and network access are unnecessary to play.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite, usually `http://127.0.0.1:5173/`. The independent research dashboard is at `/research.html`.

```bash
npm test
npm run build
npm run preview
```

`dist/` is the complete static website. Serve over HTTP; opening index.html via file:// does not support asset fetches. All production asset URLs are relative, including the GLB and dataset, for repository-based GitHub Pages hosting.

## Controls

| Input | Action |
|---|---|
| W A S D / arrow keys | Walk relative to the camera |
| Shift | Run |
| Left or right mouse drag | Orbit independently |
| Double-click scene | Capture mouse; Escape releases |
| Mouse wheel | Camera distance, 2–8 m |
| 1 / 2 / 3 | 1985 / 2005 / 2025 |
| M | Expand/collapse the map |
| E | Inspect a nearby building |
| R | Color buildings by construction-date confidence |
| ? | Help |

Settings provide sensitivity, camera distance, graphics quality, render distance, shadows, vegetation, volume and position reset. Settings persist locally. Ambient audio is optional and synthesized, not an archival recording.

## Rebuild the geographical and historical data

```bash
npm run data:collect
npm run data:build
python3 scripts/generators/reports.py
python3 scripts/validation/data_test.py
```

Collection resumes existing successful downloads. The included extract comes from the official OSM map API on 2026-11-27. Historical Overpass requests failed, so the 2025 reconstruction uses a **clearly labeled inferred contemporary geometry baseline**, not a claimed dated 2025 survey. To retry the dated OSM extract:

```bash
python3 scripts/collectors/osm.py --historical
```

The collector has local caching, rate limits, retries/backoff, attribution logs and alternative public endpoints. See [source access](docs/source-access.md) for failed sources and credential requirements. No restricted imagery is scraped or redistributed.

`data/project.json` contains the target street, geographic origin, bbox, buffer and seed. The engine reads `public/data/world.json`; it does not embed building locations. The processed local coordinate system is metres east/north around the stored WGS84 origin. Raw OSM is retained, separate from derived GeoJSON, historical attributes and evidence.

## Correct the reconstruction

Edit **data/overrides/buildings.json**, keyed by stable `osm-way-…` IDs, then run `npm run data:build`. Nested corrections merge after every import and are never overwritten by a collector. Example:

```json
{
  "buildings": {
    "osm-way-44104617": {
      "height": {"value": 35.3, "confidence": "inferred", "evidence": ["osm"]},
      "architecture": {
        "value": {"bayWidth": 3.1, "floorHeight": 2.85, "balconyEvery": 3},
        "confidence": "procedural", "evidence": []
      }
    }
  }
}
```

Building corrections support completion/start/demolition dates, floor count, height, series, facade, footprint, architectural parameters and dated geometry/function/facade states. Dates may be exact years, null, approximate (`{"approximate":1985}`) or ranges (`{"earliest":1984,"latest":1986}`). Add evidence records to `data/processed/evidence/sources.json`; confidence belongs to individual attributes.

Edit **data/overrides/environment.json** for stable trees, paths, benches, fences or garages and removed IDs. Positions are local metres; optional `from` / `to` restrict a correction to a period. The atlas exports a selected building's editable override as JSON.

Each generated year inventory and footprint map lives in `data/generated/<year>/`. These are derived views of one shared dataset.

## Character asset pipeline

A real 31-bone civilian is included with authored skeletal Idle/Walk/Run loops. It is an adapted [Quaternius Man, CC0](https://poly.pizza/m/HMnuH5geEG), not a visible primitive placeholder. The source GLB remains unchanged. The original is stylized; more realistic face/clothing and dedicated start/stop/turn clips remain open improvements.

```bash
python3 scripts/collectors/character.py
blender --background --factory-startup --python scripts/character-processing/prepare.py
```

The Blender pass welds source normal seams, refines the surface, changes civilian clothing/materials and exports only the three runtime clips. Runtime normalizes height to 1.75 m. Far Space was inspected read-only; no soldier or science-fiction assets were copied. See [analysis](docs/far-space-analysis.md) and [asset licenses](ASSET_LICENSES.md).

## Browser acceptance tests

Uses Playwright with the installed Google Chrome channel. No browser download is needed on the development Mac.

```bash
npm run build
npm run qa
python3 scripts/generators/reports.py
```

QA starts a temporary production preview on port 4173 and closes it afterwards. Set `QA_URL` to use an existing server. It tests animation, speeds, diagonal normalization, independent orbit, zoom, real-footprint collisions, camera obstruction/recovery, safe temporal relocation, fixed-location comparisons, 12 repeated switches, stable resource counts, UI, settings persistence and the independent atlas. It saves screenshots and measurements in `reports/`. See [performance](reports/performance.md) for actual results and measurement limits.

## GitHub Pages

The included `.github/workflows/pages.yml` runs tests and builds, then deploys `dist/` via GitHub Pages on pushes to main or manual dispatch. Actions are pinned to the revisions in the [official Vite deployment guide](https://vite.dev/guide/static-deploy.html#github-pages), checked 2026-11-27. Enable **Settings → Pages → Source → GitHub Actions** in the eventual repository. No remote repository or public deployment was created during local implementation.

## Continue development

Read [PROJECT_STATE.md](PROJECT_STATE.md), [TODO.md](TODO.md), [DECISIONS.md](DECISIONS.md) and [missing data](reports/missing_data.md). Current shortcomings are recorded rather than silently filled with invented evidence. There is no configured background execution or automatic continuation service.

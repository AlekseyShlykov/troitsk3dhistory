# Solnechnaya — A Journey Through Time

A playable browser-based third-person walk through Solnechnaya Street in **Troitsk, Moscow**. Travel between **1985, 2005 and 2025** at the same location. Babylon.js, TypeScript and Vite; static game hosting, with an optional persistent API for shared location comments and paired photographic references. No map API key is needed at runtime.

This is an evidence-aware first prototype. Real OSM footprints and roads are integrated; historical facade details and much of the environment remain procedural. It is not yet a photographically verified historical reconstruction. See the in-game inspector, research atlas and [coverage report](../reports/data_coverage.md).

## Run locally

Requires Node 22.18+ (tested 22.18), npm and Python 3.8+ for offline data preparation. The prepared character and geographical data are included, so Blender and network access are unnecessary to play.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite, usually `http://127.0.0.1:5173/`. The independent research dashboard is at `/research.html`; uploaded photo/view pairs are at `/photos.html`.

```bash
npm test
npm run build
npm run preview
```

`npm run dev` starts the game and the shared comments API together. `npm run comments:serve` starts the API separately for preview. Details and online setup: [shared comments](comments.md).

`dist/` is the complete static website; shared publication uses the separately hosted API. Serve over HTTP; opening index.html via file:// does not support asset fetches. All production asset URLs are relative, including the GLB and dataset, for repository-based GitHub Pages hosting.

## Controls

| Input | Action |
|---|---|
| W / S or ↑ / ↓ | Move forwards/backwards at 4.5 m/s |
| A / D or ← / → | Turn the character and camera together, keeping a rear view |
| Shift / visible Бег button | Run at 7 m/s (hold / toggle) |
| Left or right mouse drag | Orbit independently |
| Double-click scene | Capture mouse; Escape releases |
| Mouse wheel | Camera distance, 2–8 m |
| 1 / 2 / 3 | 1985 / 2005 / 2025 |
| M | Expand/collapse the map |
| E | Open signed, shared comments for a place and building information |
| F / Фото button | Upload a photo, choose its period and save it with the frozen game view and camera/location metadata |
| X / visible bicycle button | Mount/dismount bicycle · 21 m/s (75.6 km/h), 3× running speed |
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

Collection resumes successful downloads. The original OSM map extract was collected on 2026-11-27. `osm_versions.py` now reconstructs surviving ways at 2025-12-31 via official version histories; `osm_woodland.py` handles the large woodland multipolygon. This cannot recover already deleted or unmapped features. Overpass/ohsome attempts remain logged. Optional recollection:

```bash
python3 scripts/collectors/osm_versions.py
python3 scripts/collectors/osm_woodland.py
python3 scripts/collectors/elevation.py
```

The collector has local caching, rate limits, retries/backoff, attribution logs and alternative public endpoints. See [source access](source-access.md) for failed sources and credential requirements. No restricted imagery is scraped or redistributed.

`data/project.json` contains the target street, geographic origin, bbox, buffer and seed. The engine reads `public/data/world.json` and the bare-earth FABDEM `elevation.json`; it does not embed building locations. The processed local coordinate system is metres east/north around the stored WGS84 origin. Raw OSM is retained, separate from derived GeoJSON, historical attributes and evidence.

## Correct the reconstruction

Edit **data/overrides/buildings.json**, keyed by stable `osm-way-…` IDs, then run `npm run data:build`. Nested corrections merge after every import and are never overwritten by a collector. Example:

```json
{
  "buildings": {
    "osm-way-44104617": {
      "verticalProfile": {"value": {"floorHeights": [2.8,2.8,2.8,2.8,2.8,2.8,2.8,2.8,2.8,2.8,2.8,2.8], "plinth": 0.36, "roofSlab": 0.24, "technicalHeight": 1.8}, "confidence": "inferred", "evidence": ["mka-series-2017"]},
      "architecture": {
        "value": {"bayWidth": 3.1, "floorHeight": 2.85, "balconyEvery": 3},
        "confidence": "procedural", "evidence": []
      }
    }
  }
}
```

Building corrections support completion/start/demolition dates, floor count, height, series, facade, footprint, architectural parameters and dated geometry/function/facade states. Dates may be exact years, null, approximate (`{"approximate":1985}`) or ranges (`{"earliest":1984,"latest":1986}`). Add evidence records to `data/processed/evidence/sources.json`; confidence belongs to individual attributes.

The Yubileynaya/plaza pass uses **data/overrides/yubileynaya.json**, merged after **expansion.json**, with separate modern fences, gates, sports surfaces and building interpretations. See [frontage evidence](../reports/yubileynaya_evidence.md).

Edit **data/overrides/environment.json** for stable trees, paths, benches, fences or garages and removed IDs. Positions are local metres. Paths require a `periods` entry with year, confidence and evidence IDs; undated paths stay hidden. Trees/props support optional `from` / `to`. The atlas exports a selected building's editable override as JSON.

Edit **data/overrides/landscape.json** for positive road observations and reviewed woodland regions. The 1985/2005 woodland masks require clear Landsat pixels inside those reviewed regions; they are conservative interpretations with ~30 m boundary uncertainty. Unknown historical footpaths are omitted, not claimed absent.

Optional imagery preparation uses a separate Python venv with `scripts/geospatial/requirements.txt`: run `scripts/collectors/landsat.py`, then `scripts/geospatial/woodland.py`. These are CPU geospatial operations, not local inference. No Python service runs with the game.

Buildings may have `entrances`, dated `appearance` and `verticalProfile`. Floor heights include slabs; clear ceiling heights are separate. The overall model height includes plinth, all storeys, roof slab and technical overrun. Existing height estimates remain labeled inferred/procedural until address-specific sections are found.

Each generated year inventory, footprint, road and woodland map lives in `data/generated/<year>/`. These are derived views of one shared dataset.

## Character asset pipeline

A real 31-bone civilian is included with authored skeletal Idle/Walk/Run loops. It is an adapted [Quaternius Man, CC0](https://poly.pizza/m/HMnuH5geEG), not a visible primitive placeholder. The source GLB remains unchanged. The original is stylized; more realistic face/clothing and dedicated start/stop/turn clips remain open improvements.

```bash
python3 scripts/collectors/character.py
blender --background --factory-startup --python scripts/character-processing/prepare.py
```

The Blender pass welds source normal seams, refines the surface, changes civilian clothing/materials and exports only the three runtime clips. Runtime normalizes height to 1.75 m. Far Space was inspected read-only; no soldier or science-fiction assets were copied. See [analysis](far-space-analysis.md) and [asset licenses](../ASSET_LICENSES.md).

## Browser acceptance tests

Uses Playwright with the installed Google Chrome channel. No browser download is needed on the development Mac.

```bash
npm run build
npm run qa
python3 scripts/generators/reports.py
```

QA starts a temporary production preview on port 4173 and closes it afterwards. Additional source-attribution smoke checks: `node scripts/validation/metadata.mjs`. Optional facade screenshots with the development server running: `node scripts/validation/facades.mjs`. Set `QA_URL` to use an existing server. It tests animation, 7 m/s running, authored clip progress, A/D camera following and rear view, independent mouse orbit, zoom, real-footprint collisions, camera obstruction/recovery, safe temporal relocation, fixed-location comparisons, 12 repeated switches, stable resource counts, UI, settings persistence and the independent atlas. It saves screenshots and measurements in `reports/`. See [performance](../reports/performance.md) for actual results and measurement limits.

### The VR page

`vr/index.html` with `src/vr/` is a second page over the same city files; `npm run build` makes both. There is nothing to do for it when the map changes.

```bash
node scripts/validation/vr.mjs http://127.0.0.1:4173/ --out reports/vr-browser.json
node scripts/validation/vr.mjs http://127.0.0.1:4173/ --one-pass
```

The check puts a headset made of JavaScript (`scripts/validation/headset.js`) into Chrome: menu, jump, walking, turning, change of year, night, map, leaving, the picture of both eyes, and that both pages load the same city. `--one-pass` draws both eyes at once as a Quest does, on the processor and slowly. Set `SHOTS` to a folder to keep pictures. Serve `dist/` from a subfolder, as GitHub Pages does: at the root of a server a path that leaves the site goes unnoticed. It cannot tell how fast or how comfortable a real headset is. In development the page is at `/vr/` of the dev server; a headset needs HTTPS or `localhost`.

## GitHub Pages

The included `.github/workflows/pages.yml` runs tests and builds, then deploys `dist/` via GitHub Pages on pushes to main or manual dispatch. Actions are pinned to the revisions in the [official Vite deployment guide](https://vite.dev/guide/static-deploy.html#github-pages), checked 2026-11-27. Enable **Settings → Pages → Source → GitHub Actions** in the eventual repository. No remote repository or public deployment was created during local implementation.

## Continue development

Read [PROJECT_STATE.md](../PROJECT_STATE.md), [TODO.md](../TODO.md), [DECISIONS.md](../DECISIONS.md) and [missing data](../reports/missing_data.md). Current shortcomings are recorded rather than silently filled with invented evidence. There is no configured background execution or automatic continuation service.

Terrain source: **FABDEM V1-2, University of Bristol / Neal, Hawker et al., CC BY-NC-SA 4.0**. Its crop is a noncommercial share-alike data derivative. Original spacing ~30 m; The retained source crop uses 20 m sampling. The runtime grid uses 10 m interpolation after 100 m Gaussian smoothing and approximate building aprons; this removes unsupported local spikes while preserving metre scale (vertical/horizontal scale 1). These changes are modelling, not a surveyed terrain correction. SRTM comparison is retained separately. No street-level survey or historic earthworks are claimed.

Photographic references: nine CC BY 3.0 Artem Svetlov photographs are displayed in the research atlas with individual source links and credits. They were published by December 2013; capture dates are unknown. Public PastVu metadata/preview references cover 1976, 1977 and 2000, plus one 1980–1990 interval. No PastVu pixels are packaged. The western pavilion uses a small Overture/Microsoft footprint matched approximately to photographs; the green ventilation enclosure is an inferred model, and the user explicitly clarified that it is NOT the second requested structure; the user subsequently clarified that the requested pair is the two low volumes north/northeast of 12 (OSM 1139282793/1139282794), now separately modelled. Neither is automatically carried into 1985/2005. `observedPeriods` is a coverage limit, not a construction date.

## Public repository checkpoint (2026-11-28)

The destination is now https://github.com/AlekseyShlykov/troitsk3dhistory.
The Russian root README supersedes older setup/publication descriptions above.
Pushes to main run tests/build; Pages publication is a separate manual Actions
run with `publish=true`, after enabling Pages with the GitHub Actions source.
The photo API endpoint can be set using repository variable `PHOTOS_API_URL`
or derived from `COMMENTS_API_URL`. User SQLite uploads are never in Git.

Current terrain smoothing is sigma50m, superseding100m; vertical and horizontal
scales remain1. The original FABDEM crop is unchanged. See reports/pastvu_review.md,
entrance_audit.csv and surface_review.md for the newest evidence and gaps.


Dated canopy recheck (2026-12-02): the optional geospatial environment can run `python scripts/geospatial/tree_cover_review.py`, then `npm run data:build`. It reads only the preserved open Landsat/Sentinel crops and durable `data/overrides/tree-cover-review.json`; no network access is required. `python scripts/validation/tree-cover-geometry.py` independently checks ring validity, source pixels and retained clearings; `python scripts/geospatial/plot_tree_cover_review.py` reproduces the scientific comparison figure (run from repository root). Modern park/wood envelopes locate historic RGB review, not historical land-use boundaries. Source dates, calibration and per-region areas: `data/processed/evidence/tree-cover-recheck.json`.

To repeat the focused browser pass over all park locations and north/east woodland, use `QA_URL=http://127.0.0.1:4173 QA_PARKS=1 QA_REPORT=reports/tree-cover-browser.json QA_SCREENSHOTS=reports/screenshots/tree-cover node scripts/validation/forest-models.mjs` after the production build. Camera captures are game checks, not new photographic surveys.

Era/surface checkpoint2026-12-07: `finishPeriods` observations select materials separately from `BUILDING_MODEL_YEAR`. Evidence/capture years are never rewritten to the game year. Durable additions are in `era-building-finishes.json` and `era-surface-review.json`; rebuild with `npm run data:build`. The imported-model CPU geometry cache excludes material/year from its key, includes the actual installed ground datum and is released on World.dispose. It retains estimated array bytes up to48MiB, not whole scenes. Debug state exposes cache counts; `buildingPresentation(id)` returns actual shell hashes/material names for QA. Repeat focused validation with `QA_URL=http://127.0.0.1:4173 node scripts/validation/era-surfaces.mjs`; scope/source limits: reports/era_surface_review.md.

Street-ground checkpoint2026-12-07: rebuild dated profiles, paths and parking with `npm run data:build`; rebuild the CC0 shared vehicle templates with `python3 scripts/model-processing/prepare-vehicles.py`. Overrides/evidence and runtime geometry are separate. `QA_URL=http://127.0.0.1:4173 node scripts/validation/street-ground.mjs` checks real player traversal, era fleets, resource stability, author credits and missing-asset fallback. On a loaded machine use `QA_READY_TIMEOUT=180000` for full `npm run qa`; generation itself remains measured. Unit tests run in one worker to avoid concurrent heavy forest/NullEngine scenes exhausting the8GiB test machine; assertions/timeouts are unchanged. See reports/street_ground_review.md for source and metric limits.

Loading bar: `QA_URL=http://127.0.0.1:4173 node scripts/validation/loading.mjs` records what is painted at the start and on three changes of year. It checks that the bar only moves forward and never stands still for longer than two seconds, that a year comes back with the same resources, that walking works after loading, that a draft left in the map editor does not slow the loading down, and what a narrow screen shows when the city data is missing. The network is held at 20 Mbit/s, `QA_MBIT=0` removes the limit. It writes `reports/loading-browser.json` and local screenshots. Run it on a cool processor with nothing else working: a busy machine lengthens every stop. The start and the change of year share one path: `World.arrive` builds the nearest parts in short steps and reports the share done, and `SteadyProgress` turns those uneven reports into even movement. The bar shows expected time, so do not read its value as downloaded bytes or finished phases.

Startup readiness now checks two consecutive rendered visible views through `firstViewReady`, with context-loss/disposal handling and a45s visible-material failure timeout. Avoid reintroducing a global `Scene.executeWhenReady` gate: it prepares distant/disabled meshes and their shadow variants too. `QA_URL=http://127.0.0.1:4173 QA_REPORT=reports/startup-performance.json node scripts/validation/startup-performance.mjs` measures two fresh browser contexts (override `QA_RUNS`), phase timings and three-second wall FPS without screenshots. Run the same script against the previous and current production builds sequentially, with no simultaneous tests/build; preserve environment and contention limits when interpreting results.

The first-view45s budget counts only foreground/visible time. Babylon pauses frames on window blur with `renderEvenInBackground=false`, so a wall-clock timer creates a false98% failure. Retain the focus/visibility pause and «Ожидаем возвращения в игру…» status. `QA_URL=http://127.0.0.1:4173 node scripts/validation/loading-focus.mjs` holds the game unfocused for47 real seconds, then returns and verifies loading/control recovery. It uses synthetic focus events plus a document.hasFocus shim with real Babylon rendering/timers; it does not stub material readiness. Set QA_PAUSE_MS/QA_REPORT for a shorter secondary localhost smoke. Geometry and era switching are unchanged by this focus fix.

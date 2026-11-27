# Project state

2026-11-27: Initial implementation in an empty workspace. Far Space inspected read-only: PlayerController.ts, RiggedCharacterAsset.ts, character provenance and Blender rig preparation. Its camera uses cached collision bounds and exponential smoothing; useful design patterns, but movement is coupled to camera heading and must be redesigned here. No source assets copied.

## Working deliverable

Playable static Babylon.js / TypeScript game and an independent Canvas2D research atlas. Run `npm run dev`; game `/`, research `/research.html`. `npm run build` outputs a relative-URL GitHub Pages-ready `dist/`. No backend, paid API, local neural inference, hosted deployment or automatic background continuation.

- Complete CC0 civilian: 10,500 triangles, 31 bones, authored Idle/Walk/Run, continuous weighted locomotion blends, speed synchronization, camera-relative normalized WASD, acceleration/deceleration and smooth model turning. Dedicated authored start/stop/turn clips and greater realism remain open.
- Independent orbit camera with drag/capture, vertical look, wheel zoom, multiple obstruction probes, immediate safe retraction and smooth extension. Footprint collision, gravity, surface-aware grounding, curb steps and safe temporal relocation.
- Official OSM extract: 90 buildings, 152 roads/paths, 21 land polygons. Full named street with 180 m buffer; simplified background. Local WGS84-derived metric origin. **This is a current 2026-11-27 baseline, not a verified 2025 survey.** Overpass and ohsome historical access attempts failed and are logged.
- Shared temporal data generates 68 buildings in 1985, 74 in 2005, 90 in 2025. Known later towers and modern buildings change actual geometry; unknown-age historical presence remains labeled unknown. All years share one origin. Persistent overrides merge after import.
- Generated facades/balconies/entrances, summer terrain/sky/fog/shadows, deterministic growing trees, procedural fleet/furniture/playgrounds. Current environment details are stylized interpretations, not exact photographic matches.
- Timeline, map, inspection, per-attribute confidence, source links, local settings, optional synthesized ambience. Research atlas includes searchable inventory, source access status, missing-data notices and JSON/override exports. It loads without Babylon.
- Original OSM, licensed character source, scripts, 3 generated footprint inventories, CSV inventory and all requested reports are retained. Photo catalog is intentionally empty: no specific licensed historical image was acquired.

## Verification

15 unit tests pass. Data regeneration is deterministic and leaves raw files and overrides unchanged. Production build passes. Two full production browser acceptance runs passed **32 checks** each, including walking/running, diagonal speeds, camera and real-footprint collisions, relocation, fixed-location year comparisons, 12-switch stable mesh/material/texture/skeleton counts, settings persistence, audio, atlas and narrow layout. No runtime/shader errors. Last gameplay change corrected the earlier 12 cm grass-grounding offset and was retested.

Measured on Intel i5-8259U, 8 GB RAM, Iris Plus 655, Chrome headless at 1440×900: medium samples about **56–60 FPS**; initial readiness ~1.75 s; period generation ~0.18–0.49 s. Exact current measurements are in reports/performance.md and reports/browser-results.json. GPU memory not measured; performance is not guaranteed on other hardware. Screenshots in reports/screenshots/ are local ignored artifacts.

## Research state and next session

Primary parish history establishes church construction from 2011 and 2017 consecration. Municipal indexed completion dates and OSM tags remain inferred. House 14 has a 1977/1978 conflict; house 8 a 1976/1977 conflict. Houses 10/12 have unknown construction start years, so no invented 1985 construction sites are shown. The mayor's 2014 report documents a nearby landscaped forest square, but its exact footprint remains unknown. Sandyfoto is excluded because it concerns Troitsk in Chelyabinsk oblast.

Milestones 0–2 are playable and validated; later milestones have functional foundations. Historical/photo accuracy, measured elevation, per-building facade matching and recognizability review remain unfinished. Do not call the entire reconstruction complete. Continue from TODO.md, reports/missing_data.md and docs/source-access.md; preserve the tested game while adding evidence.

Implementation checkpoint: **01de70c** (`Implement playable Solnechnaya historical walking prototype`). Final production build and corrected address-plate screenshot were reviewed. The game and independent atlas also loaded successfully under `/solnechnaya/`, a GitHub Pages-style subpath, with 90 inventory rows, 14 evidence sources and no runtime/HTTP errors. Reports were regenerated and data determinism rechecked. The GitHub Actions workflow uses revisions from the current official Vite Pages guide; it has not run on GitHub because no remote is configured.

The local development server is stopped at handoff; restart with `npm run dev`. No automatic continuation service has been configured. Screenshots are preserved locally but excluded from Git; the original/derived assets, benchmark JSON, data, scripts and reports are committed.

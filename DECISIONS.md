# Decisions

- Babylon.js 8.26 / TypeScript / Vite; pinned versions match the inspected Far Space engine and support WebGL on Intel Macs.
- Independent camera-relative locomotion with swept circle / footprint collision, analytic terrain following, and camera obstruction tests. No heavyweight physics dependency.
- JSON + GeoJSON, offline Python standard-library collectors, no running backend.
- Current OSM geometry is a geographic baseline, never evidence of an object's existence in 1985 or 2025. Temporal presence is source-backed or explicitly inferred.
- This repository is the local, GitHub Pages deliverable requested in the brief. No Sites registration is needed for this local development pass.
- The specific Quaternius Man asset is explicitly CC0; a welded, smoothed 10,500-triangle adaptation uses its authored 31-bone Idle/Walk/Run animations. No Far Space geometry or motion assets were copied.
- Source GLB flat-normal seams must be welded before subdivision; browser testing found gaps in the first adaptation and the pipeline was corrected.
- Babylon shader/rendering registration uses the core side-effect import. An early deep-import-only build missed shader registration; the stable runtime currently has a ~1.26 MB gzipped engine chunk. Reduce only with equivalent production-browser tests.
- Procedural DynamicTextures require explicit repeat wrapping. Babylon defaults to clamp, which produced road streaks and flat grass in early visual QA.
- Surface grounding samples road/curb/sidewalk heights, rather than applying a fixed pavement offset on grass. Camera clearance uses actual footprint segments, vertical extents and multiple boom probes.
- Current-map API succeeded. Historical Overpass failed with 406/502/timeouts; ohsome extraction returned 403. Keep their failures and the inferred 2025 baseline visible; do not bypass them.
- Indexed municipal records and housing databases remain inferred until original documents are inspected. The parish's construction history is direct evidence. Sandyfoto was excluded after identifying the wrong Troitsk.

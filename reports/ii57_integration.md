# II-57 import — 2026-12-02

This initial five-house checkpoint is extended by the [citywide twelve-storey integration](citywide_ii57_integration.md). Its figures below describe the earlier scope.

One source model by **Alexander Motoonoff (@motoonoff)** is now used, adapted for **Solnechnaya2/4/6/8/14 in2025**. Houses10/12 retain their distinct16-storey tower geometry. The1985/2005 shells and historical inventories are unchanged. This generic model improves geometric detail but does not establish exact address-specific fidelity.

## Provenance and reproducibility

[Original II-57](https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6), [author](https://sketchfab.com/motoonoff), [CC BY4.0](https://creativecommons.org/licenses/by/4.0/). The owner supplied `ii-57.glb`; the archive's embedded attribution matches preserved official API metadata. Original675,176bytes; SHA256 `de377534b238122dffc11f8b0d5383107633e03dd6062881eb7f4d6baa6bec5f`. The root upload is untouched/ignored; the byte-identical tracked source is `assets/buildings/ii57/source.glb`. Source has3materials and no images/textures/external resources. Measured13,470 indexed triangles differ from the API6,639 faces; no exact duplicate source triangles were found. Cause remains unverified.

Reproduce from a fresh checkout:

```bash
python3 scripts/model-processing/prepare-ii57.py
python3 scripts/model-processing/test-ii57.py
npm run data:build
```

The processor reads the tracked source, removes node displacement/rotation, uses its local longitudinal/depth/vertical axes, and applies an initially inferred0.01metre/unit scale. Triangle clipping removes one complete internal storey: measured13repeated window rows become12. Existing source floor geometry and roof are retained; windows are not simply compressed vertically. Five sections at6 alternate reflected central modules to match asymmetric seam profiles. Source porch projections are clipped only in measured bounds; glass gets connected-pane UVs. Preparation hashes/algorithm/counts: `ii57-preparation.json`; original structure: `ii57-source-audit.json`.

## Runtime fit and retained site geometry

Bindings live separately in `data/overrides/solnechnaya-models.json`, applied by the data generator. Runtime fits the core bilinearly to each existing four-corner footprint, with source staircase-window centres aligned to the authored entrance fractions. Source porch centres are different and are not represented as surveyed door coordinates. Vertical piecewise mapping preserves the existing0.36m plinth,12×2.8m floor pitch,34.2m main-body height and36m overall profile. Metre heights and this generic-asset fit remain inferred.

There is one shell per selected house. The old facade/window/balcony/roof detail pass is suppressed there, preventing duplicate coplanar layers; existing entrances, service doors, porch signs, steps/ramps,14's photographed service-gable details, raised approaches/curbs and collision remain. A separate below-datum foundation skirt extends to the original lowest-ground datum without overlaying the upper facade; otherwise the flat source shell would leave gaps up to1.06m at8 and0.91m at6. Materials use original authored concrete grain/window/roof textures, without panorama pixels. Final visual review found self-shadow checker patterns on the projecting parapets; these disappeared in an unshadowed source view. Source triangles are partitioned by projection beyond the core: main walls retain received shadows, thin projecting balconies cast shadows without unstable reception. No triangles are duplicated or removed by this partition. Right-handed source triangle winding is converted for Babylon's left-handed normal calculation, accounting for either footprint winding. Immutable prepared arrays are loaded once and reused across era rebuilds; resources are disposed through the existing world lifecycle. Missing optional model files fall back to complete procedural shells.

Public attribution is included in game help and building inspectors, with a shipped `ATTRIBUTION.txt`; repository README/NOTICE/ASSET_LICENSES and the source directory carry corresponding credits and modifications. Adapted geometry retains CC BY4.0, separately from original MIT code.

## Limits

Source rear elevations have the familiar endpairs/internalfour-balcony groups and ordinary windows, but the generic asset is not an as-built survey of each Troitsk house. Modern outer balcony glazing, parapet cladding, hidden lower bays, exact facade widths, rooftop details and renovations still require address-specific comparison. The source's nominal scale/core envelope and staircase-centre proxy are not field measurements. Source topology is not asserted watertight; no hidden clipping caps are fabricated. No source geometry/modern finish is backdated into1985/2005. Suitable К7/16 assets remain unresolved.

Verification and measured environment are recorded in `imported-panels-results.json`, `browser-results.json`, `ii57-data-scope.json` and the performance appendix after the final checks.

## II-57 integration verification —2026-12-02

- **112 Vitest +4 HTTP/SQLite tests**,6 structural source/derivative checks and production build pass. Deterministic data regeneration/scope clipping preserve original inputs; only five modelAsset bindings plus the attributed source are added to world data. All geography, roads/environment/land, heights, chronology and33/45/152 snapshots remain unchanged.
- **45 full browser regression checks** passed for the initial integrated shells (movement/rear camera/collision/repeated eras/settings/independent atlas); the final below-ground skirt and shadow-reception refinements then passed **45 focused checks** across both facades and17 entrances of all five houses, era gates, stable resources, visible credits and missing-asset fallback. No runtime exceptions.
- Final native Chrome158.0.8127.89,1440×900,medium/shadows/.6 vegetation; i5-8259U,8GiB,IrisPlus655/ANGLE Metal. Ten three-second standing samples after1.8s settling: **25.9–33.8 wall FPS**; initial readiness10646ms; generation8285ms; inventory4,372,925triangles. These are local standing views, not worst-case riding guarantees. User IDE/browser remained open; earlier contended startup/timed-turn runs failed time limits. Full tests pass with two Vitest workers; browser turns now wait for actual simulated rotation without relaxing movement assertions. Raw reports: imported-panels-results.json/browser-results.json.

Exact per-address architectural fidelity, modern balcony enclosure/cladding and historical finishes remain pending; this checkpoint completes the supplied model integration, not the entire reconstruction.

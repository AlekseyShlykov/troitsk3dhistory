# Local development shader loading — 2026-12-07

The owner reports Chrome at localhost:5173 failing during first-view preparation with `504 (Outdated Optimize Dep)` and a rejected dynamic import of `rgbdDecode.fragment-5XA3PTWV.js`. This is a separate, concrete failure from the previously reproduced background-window timeout.

## Evidence and diagnosis

Before the change, the exact reported chunk URL (`/node_modules/.vite/deps/chunk-4E5WWLZK.js?v=f304e4bd`) returned HTTP504 from the running project server. Its current optimized metadata and served main module instead used browserHash `dffa2c03`. The decoder response currently returned200 and imported the current versioned chunks; Babylon's optimized RGBD loader imported that decoder by a relative filename **without** a browserHash query. The owner's error therefore crosses dependency generations. Reuse of an immutable cached decoder wrapper explains this mismatch; the owner's browser cache was not directly inspected.

Vite7 documents immutable browser caching, cache invalidation and reoptimization when dependencies are discovered after startup: https://v7.vite.dev/guide/dep-pre-bundling. Explicit dependency inclusion and `noDiscovery` are documented at https://v7.vite.dev/config/dep-optimization-options.

## Change

- Keep optimizer output inside the checkout, independently of potentially shared node_modules. Its URL prefix includes a hash of the lockfile and Vite configuration. A graph/configuration change gets a separate browser-cache namespace, including unversioned lazy shader modules. Test and application caches are separate.
- Prebundle all application bare imports together; disable late dependency discovery. Forced development runs get an additional fresh URL prefix, while normal starts reuse the warm cache. A source import audit fails if a future bare import is missing from this list. Root Babylon registration and deep entrypoints remain in the same graph.
- Restart the authorized local development/API service with forced dependency preparation. No node_modules deletion or global browser-cache reset is required.
- Retain the building address anchor when all walls have dedicated finishes, but omit its empty vertex upload. Actual finished walls and the roof remain intact. This removes the unrelated Babylon empty-position-buffer warnings without adding fake geometry.

## Validation

Final validation:184 unit +4 API tests and build pass.13 native localhost checks pass across a cold load, side-pose/roof-camera checks and ordinary cached reload. No504/import/runtime/empty-buffer errors;156 CDP cache events confirm a real cache exercise. Readiness19.95/24.47s and generation16.32/20.84s at1440×900, medium/shadows/.6 on Chrome158.0.8127.108/i5-8259U/IrisPlus655/8GiB. Current resources4887/392/281 match across reloads. Full rendering/flight review: flight_performance_review.md. Browser script: scripts/validation/dev-cache.mjs. Its cold load and ordinary reload share one context, enable normal HTTP caching, collect CDP cache events and reject HTTP errors, failed imports, runtime errors and empty-buffer warnings. It checks the actually needed lazy material/shadow shader namespace, stable2025 scene resources and walking. The unused whole-core import was removed, so a specific RGBD decoder is no longer required at startup. This does not claim that every possible browser/GPU failure has been eliminated.

# Smooth city traversal and Z flight — 2026-12-08

## Implementation

The city remains resident while walking/riding/flying. Conservative spatial indexes restrict exact body/camera collision and entrance-height queries to nearby objects. Swept collision, boundary handling, porch/ramp heights and map chronology remain independent of rendering. Fixed60Hz movement steps prevent the former50ms frame cap from slowing the character when rendering falls below20FPS.

Ground is partitioned into96m tiles with exact original triangles, UVs and vertex normals. Dense instance batches are partitioned spatially and reuse the same primitive shapes/materials, with independent geometry bindings for each tile's instance matrices. All models/trees remain present; distant leaf cards use a shorter LOD while every solid crown remains. Medium/low quality reuse a local static sun-shadow map between16m cells and use the existing avatar contact shadow; high quality retains animated actor/bike shadows. Pointer picking is disabled because game interaction uses explicit controls/map selection. Only used Babylon entrypoints are imported, rather than the whole core/loaders barrels.

Forest generation uses conservative bounds for distant courts/spaces/land/observed trees and spatial indexes for structural exclusions. Exact predicates and RNG consumption are unchanged. Independent forest-test oracles still check every tree, using conservative road/house bounds before exact reference tests. Their fixed fake-population totals remain12159/11129/9383; actual modern procedural/observed trunks are9237/131. The native baseline/optimized trunk hash comparison below passes.

Z performs an upright jump before blending into an original Superman pose on the licensed supplied character. WASD moves/strafes relative to the mouse direction; Shift boosts28m/s to42m/s. Repeated Z finds clear landing ground; 3D sweeps retain solid walls/roofs and boundaries. Flight camera follows immediately and retracts at roof/underside/rim intersections; walking camera damping is unchanged. Dialogs pause flight, reset cancels it, bike use waits for landing, and airborne photo references preserve flight/altitude. Walking4.5, running7 and bicycle21m/s are unchanged.

Startup disposes the engine/world even if the page reloads during generation, cancels remaining generation phases, releases phase-local geometry before the last progress paint, and reloads disposed bfcache pages on return. Optimizer namespaces also isolate forced rebuilds. Normal development startup retains its warm cache.

## Validation

184 unit tests and4 API tests pass with a single isolated thread worker and a384MiB Node old-space cap. This reduces process-start overhead/memory contention on the8GiB laptop. Generic geometric correctness tests have a15s harness deadline rather than the former5s default; explicit forest30/15s and fleet20s deadlines remain. All clearance/geometry/chronology assertions remain. Earlier forked runs under memory pressure produced wall-time/RPC timeouts; these are not presented as product FPS measurements.

Focused tests cover exact tiling/UV/normal preservation, identical template geometry, independent GPU matrix buffers and instance counts, broad-phase equivalence to10000 reference colliders, appended/replaced colliders, flight physics/diagonal normalization/boost, walls/roofs/boundaries, safe landing/modal pause, reflected real-rig arm/head pose and local shadow caching. Photo API validation retains the new flight flag.

Production build passes.184 unit +4 API tests pass after the buffer fix; the two focused render-buffer tests also pass after type-check refinement.20 sequential native Chrome comparison/flight checks and13 localhost cache/pose/roof checks pass, with no runtime, shader, empty-buffer or WebGL errors. Side-view flight, landed and forest screenshots were inspected.

Native Chrome158.0.8127.108, macOS, i5-8259U/Iris Plus655/8GiB,1440×900, medium/shadows/500m/vegetation.6, hardware scale1.3. Baseline and final production builds were measured sequentially in fresh contexts; no simultaneous build/unit work. Four-second wall-time samples:

| View | Baseline FPS | Final FPS | p95 frame ms |
| --- | ---: | ---: | ---: |
| spawn | 14.5 | 29.7 | 100.1 → 33.5 |
| woodland | 13.2 | 25.7 | 100.1 → 50.1 |

Continuous city flight: 14.6FPS, p95 100ms, maximum300ms. Flight still has substantial frame drops on this hardware; the request for consistently smooth movement is not fully achieved. No city-asset requests occurred during the measured final walking/forest/flight views. All152 buildings,402 routes,9237 procedural +131 observed trees and118 cars remain. The exact modern trunk/collider/height SHA256 matches the baseline. Inventory stays8,180,485 triangles; spatial bounds increase meshes1506→4887 while materials/textures remain392/281. Independent GPU matrix bindings prevent aliasing; the earlier invalid51/60FPS run is explicitly excluded below.

Readiness: baseline22.00s, final19.76s. Generation18.13s versus17.19s: this sample **does not establish a generation-time improvement**. Framework bundle5714.85→2704.32kB (gzip1262.08→619.90kB).

Actual localhost5173 cold/cached reloads finish in19.95/24.47s, generation16.32/20.84s, wall FPS29.6/28.5. The same Chrome context retains HTTP caching (156 CDP cache events, not unique response counts); needed lazy shader modules use one checkout-local versioned namespace. Both runs preserve resources and walking. The side-pose check pauses only its QA render loop and manually renders the unchanged avatar from the side; actual palms point forward. It does not contribute to FPS measurements.

Raw reports: flight-performance-browser.json and dev-cache-browser.json. These short local samples do not guarantee FPS on other machines or explain the older154s reload after12 full era cycles. That stress case remains queued. Main dev/API services were restarted normally and remain on5173/8787; temporary production comparison services were stopped.

The first native run exposed shared-Geometry thin-instance buffers: later tiles overwrote world0..3 attributes, causing invalid draw counts/positions. Its reported51/60FPS values are **invalid as final performance evidence**. The failed trace is retained in flight-performance-before-buffer-fix.json; the regression now uses unequal180/120 instance populations and checks actual GPU attribute data/ownership. Each small primitive tile owns its Geometry bindings before any matrix upload. Final measurements must come from the repeated run with no WebGL errors.

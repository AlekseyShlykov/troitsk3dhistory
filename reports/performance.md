# Measured performance

Date: 2026-11-29T10:20:43.696Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 4552.9 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 47.6 | — | 686 | 236 | 2012256 |
| 1985 | 25.1 | 30.9 | 686 | 236 | 2012256 |
| 2005 | 41.6 | 43.1 | 761 | 261 | 1942884 |
| 2025 | 22.8 | 20.8 | 1627 | 526 | 4371177 |
| low quality | 60.0 | — | 233 | 236 | 2012256 |

Generation 2033.6–14083.1 ms; switch including 170 ms transition 2235.9–14268.5 ms.

12-switch resource stability check is passed. JS heap sample if supported: 92349826 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 60.0.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-29T09:12:12.738Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 / original-spawn | 35.1 | 2012256 | 1937.6 |
| 2005 / original-spawn | 42.9 | 1942884 | 2099.8 |
| 2025 / original-spawn | 26.2 | 4353172 | 7886.3 |
| 2025 / bookshop-plaza | 26.6 | 4353172 | 7886.3 |
| 2025 / expanded-woodland | 28.7 | 4353172 | 7886.3 |
| 2025 / stadium | 35.4 | 4353172 | 7886.3 |
| 2025 / baths | 33.5 | 4353172 | 7886.3 |
| 2025 / ambulance | 31.4 | 4353172 | 7886.3 |
| 2025 / parish-school | 36.3 | 4353172 | 7886.3 |

The full acceptance run above is retained with its different contention conditions. Forest crowns use low polygon batches culled in180m spatial cells. Expansion preserves original forest sampling and adds candidates for the new area; density is not diluted to fit the old budget. Scene inventory has grown; use the table above for current costs. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-29T09:12:12.738Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period / view | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 / original-spawn | 35.1 | 1938 | 2,012,256 |
| 2005 / original-spawn | 42.9 | 2100 | 1,942,884 |
| 2025 / original-spawn | 26.2 | 7886 | 4,353,172 |
| 2025 / bookshop-plaza | 26.6 | 7886 | 4,353,172 |
| 2025 / expanded-woodland | 28.7 | 7886 | 4,353,172 |
| 2025 / stadium | 35.4 | 7886 | 4,353,172 |
| 2025 / baths | 33.5 | 7886 | 4,353,172 |
| 2025 / ambulance | 31.4 | 7886 | 4,353,172 |
| 2025 / parish-school | 36.3 | 7886 | 4,353,172 |

Feature browser checks: 21, errors: 0; date 2026-11-29T05:01:14.487Z. Measured bicycle speed: 75.5985 km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

FPS samples are standing reference views; they are not worst-case guarantees for every riding angle or courtyard. GPU memory is not measured. Raw records: streetscape-performance.json and features-results.json. Reproduce with `node scripts/validation/performance.mjs` and `npm run qa:features`.


## Октябрьский 4 tower detail A/B (2026-11-28)

Intel Core i5-8259U @ 2.30GHz, Intel Iris Plus Graphics 655, 8 GiB; Installed Chrome (headed Playwright window), 1440x900, production vite preview on 127.0.0.1:4173. Standing views at the street side, courtyard entrance and north drive; 1.8 s settle, frames counted over 4 s wall time. A/B: same build with only this building's previous override restored. Four alternating runs (new, old, new, old) after an initial pair.

| Variant | Street wall FPS | Courtyard wall FPS | North drive wall FPS | Street draw calls |
|---|---:|---:|---:|---:|
| new | 29.0 | 27.4 | 28.9 | 631 |
| old | 24.9 | 22.4 | 24.2 | 574 |
| new | 28.5 | 23.1 | 9.8 | 631 |
| old | 21.5 | 19.9 | 20.5 | 1462 |

Scene triangles 3,834,024 → 3,854,992. Run order/thermal drift dominates (old variant slower when run second); no FPS difference above noise is established. Measured cost: about +57 draw calls in view and +20,968 scene triangles (+0.5%). Single isolated 4 s samples, not worst-case guarantees. Raw record: october4-results.json.


### Drive cut, courtyard ramp and playground (2026-11-28)

Same production build; variant 'nosite' removes only the terrain cut and the new playground objects. Alternating runs after a 60 s rest; macOS reported CPU_Speed_Limit 65 (thermal throttling) at the end.

| Variant | Street wall FPS | Courtyard wall FPS | North drive wall FPS |
|---|---:|---:|---:|
| nosite | 11.1 | 23.4 | 14.1 |
| site | 20.6 | 12.4 | 14.7 |
| nosite | 12.9 | 13.7 | 16.1 |
| site | 31.0 | 29.9 | 28.8 |

Scene triangles 3,850,646 → 3,927,066. Thermal throttling dominates; no FPS loss above noise. Cost: +76,420 scene triangles (+2.0%, mostly the 0.5 m ground patch over the cut and playground pieces).


## Clinic construction views (2026-11-29T05:03:36.473Z)

{"chrome": "158.0.8127.37", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "platform": "darwin", "memoryGiB": 8, "viewport": {"width": 1440, "height": 900}}. Medium quality, shadows on, vegetation.6. Each view settles1.8s and counts frames for4s, sequentially without another local game QA. Standing views, not worst-case guarantees.

| View | Wall FPS | Inventory triangles |
|---|---:|---:|
| west | 29.9 | 4254626 |
| north | 28.4 | 4254626 |
| east | 30.4 | 4254626 |

Nine focused checks pass, including full-height collision and historical absence; source outline/metrics/infill remain inferred. Raw record: construction-results.json; evidence limits: clinic_construction_review.md.


## Church finish/height views (2026-11-29T05:12:05.062Z)

{"chrome": "158.0.8127.37", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "platform": "darwin", "memoryGiB": 8, "viewport": {"width": 1440, "height": 900}}. Medium, shadows,.6vegetation. Four-second standing measurements after1.8s settling; no concurrent local game QA. Runtime/thermal variance is not a worst-case guarantee.

| View | Wall FPS | Inventory triangles |
|---|---:|---:|
| east | 26.8 | 4254506 |
| south | 22.1 | 4254506 |
| west | 20.9 | 4254506 |

Nine focused checks pass: source floor semantics, inferred height, free/grounded views, historical absence, stable resources and no runtime errors. The massing and bell/porch volumes remain schematic; see church_review.md. Raw record: church-results.json.


## Owner-photo site and raised approach checkpoint (2026-11-29)

Full 44-check browser run on native Chrome 158 / macOS / Intel i5-8259U / Iris Plus 655 / 8 GiB, 1440×900. Medium quality, shadows and 0.6 vegetation; the run includes year switching and is not an isolated GPU benchmark. The preview server was already running. Raw record: browser-results.json.

| Sample | Reported FPS | Inventory triangles |
|---|---:|---:|
| 1985 initial | 55.5 | 2,012,256 |
| 2005 | 51.7 | 1,942,884 |
| 2025 | 29.2 | 4,371,177 |

The focused streetscape walk crossed the Solnechnaya 14 curb while staying free and grounded. Three restored owner viewpoints were free and grounded; instantaneous FPS of those views is not treated as a stable benchmark. 94 unit and four API tests, build, deterministic data regeneration and scope clipping pass.

## Dropped entrance crossings (2026-11-29)

Native Chrome 158 / macOS / Intel i5-8259U / Iris Plus 655 / 8 GiB at 1440×900, medium quality, shadows on and 0.6 vegetation. The focused nine-endpoint QA measured **29.3 wall FPS** over 3 s at the final Solnechnaya 14 approach, with 4,371,177 inventory triangles. Each endpoint was free and grounded. This standing sample follows sequential browser checks and is not a worst-case or isolated GPU comparison. Raw record: approach-transitions-results.json.

The subsequent full 44-check browser run passed and sampled 22.8 FPS in 2025 after repeated temporal switches (2,012,256 / 1,942,884 / 4,371,177 inventory triangles for 1985 / 2005 / 2025). Its lower result than the focused sample can reflect run or thermal variation; the test is not a controlled performance comparison. Raw record: browser-results.json.

## Rear balcony topology correction (2026-11-29)

Native Chrome 158 / macOS / Intel i5-8259U / Iris Plus 655 / 8 GiB, 1440×900, medium quality, shadows on, 0.6 vegetation. Dedicated standing rear views settle 2.5 s and count frames for 4 s. Raw record: panel-rear-performance.json.

| Rear elevation | Wall FPS | Inventory triangles |
|---|---:|---:|
| Solnechnaya 6 | 29.6 | 4,411,469 |
| Solnechnaya 14 | 21.8 | 4,411,469 |
| Centralnaya 18 | 24.7 | 4,411,469 |

Modern inventory increases by 40,292 triangles (about 0.92%) for the additional rear balconies. The initial shorter panel QA samples varied from 6.8 to 22.3 FPS during runtime contention and remain in panel-series-results.json; they are not a controlled before/after GPU comparison. All 15 panel browser checks pass, including temporal reloads and entrance movement. Screenshot inspection confirms end pairs, four-unit interior groups, three windows and mirrored sloped fronts.


## Historical road access checkpoint (2026-11-29T10:52:42.405Z)

{"chrome": "158.0.8127.37", "platform": "darwin", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "viewport": {"width": 1440, "height": 900}, "diagnostics": {"renderer": {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}, "memory": 548567574}, "settings": {"sensitivity": 1, "distance": 4.8, "quality": "medium", "renderDistance": 500, "shadows": true, "vegetation": 0.6, "volume": 0.35}}. Native Chrome, 1440×900, medium, shadows,0.6 vegetation. Standing samples last3s after2s settling, without concurrent game QA; not a worst-case movement guarantee.

| Era / view | Wall FPS | Inventory triangles |
|---|---:|---:|
| 1985 sol6 | 43.4 | 2032428 |
| 1985 october8 | 47.6 | 2032428 |
| 1985 central30 | 59.7 | 2032428 |
| 2005 sol6 | 42.1 | 1978956 |
| 2005 october8 | 46.5 | 1978956 |
| 2005 central30 | 59.8 | 1978956 |

19 focused browser checks pass. Both eras load their selected road networks, walking across the October8 connector stays free/grounded, newer houses remain absent, and2025 retains396 routes. Zero page errors. Raw record: historical-access-results.json; evidence/uncertainty: historical_roads_review.md.


## Building chronology checkpoint (2026-11-29T11:05:29.348Z)

{"chrome": "158.0.8127.37", "platform": "darwin", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "viewport": {"width": 1440, "height": 900}, "settings": {"sensitivity": 1, "distance": 4.8, "quality": "medium", "renderDistance": 500, "shadows": true, "vegetation": 0.6, "volume": 0.35}, "diagnostics": {"renderer": {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}, "memory": 579478460}}. Native Chrome1440×900, medium/shadows/0.6 vegetation. Standing samples3s after1.8s settling; no concurrent game QA, not worst-case movement guarantees.

| Era / view | Buildings | Wall FPS | Inventory triangles |
|---|---:|---:|---:|
| 1985 / solnechnaya | 33 | 60.0 | 2088877 |
| 1985 / hospital | 33 | 59.7 | 2088877 |
| 2005 / solnechnaya | 45 | 57.3 | 1960594 |
| 2005 / hospital | 45 | 56.0 | 1960594 |
| 2025 / solnechnaya | 152 | 28.1 | 4411469 |
| 2025 / hospital | 152 | 26.1 | 4411469 |

27 browser checks pass: scene inventories/collision exclusions, retained dated landmarks, unchanged contemporary presence and research-atlas parity. No runtime errors. Current historical inventories33/45;2025 remains152. Raw record: chronology-results.json; evidence/coverage limits: historical_buildings_review.md.

## II-57 imported-shell checkpoint —2026-12-02

Final native Chrome158.0.8127.89,macOS,1440×900; Intel i5-8259U/8GiB/IrisPlus655,ANGLE Metal; medium,shadows enabled,vegetation.6. Ten standing views (both elevations of2/4/6/8/14),1.8s settling +3s sample: **25.9–33.8 wall FPS**. Initial ready10646ms,world generation8285ms;4,372,925inventory triangles. One QA browser; user IDE/browser remained open. No uniform performance improvement or worst-case riding guarantee is claimed; original procedural facade textures are skipped when the supplied shell is active.

Full45-check regression passed before the final foundation/shadow refinements; final45-check focused run covers both facades,17 entrances,epochs,stable resources,author credits and network fallback. Earlier contended attempts timed out; final test environment/individual views/errors are retained in reports/imported-panels-results.json and browser-results.json.


## All eleven twelve-storey model coverage —2026-12-02

Native Chrome158.0.8127.89,1440×900, medium/shadows/vegetation.6 onIntel(R) Core(TM) i5-8259U CPU @ 2.30GHz/8GiB/IrisPlus655 (ANGLE Metal). All-house standing samples after1.8s settling,3s wall count: **11.4–32.8 FPS**, readiness12089ms, generation8899ms, inventory4323747 triangles. Corrected Central30 follow-up: **26.2–34.8 FPS** over four views. IDE/user browser remained open; GPU/OS contention varies. These are local samples, not performance guarantees. Raw reports and runtime hashes: [validation](citywide-ii57-validation.json). Screenshots remain local/ignored under reports/screenshots/.


## Tower / low-panel checkpoint2026-12-02

Native Chrome158.0.8127.89, macOS,1440x900, medium/shadows/0.6 vegetation; i5-8259U,8GiB,IrisPlus655 via ANGLE Metal.26 street-level views of11 towers and2 low houses:17.2-37.9 wall FPS, initial ready9967ms, generation7554ms,4,511,791 inventory triangles. View cost/occlusion differs; not a controlled comparison with older camera positions. Modern resource cycles stable at1354 meshes/350 materials/240 textures.76 focused and45 full browser checks pass. Raw samples: tower-low-panel-results.json and browser-results.json.


## Seven requested towers — 2026-12-02

Native Chrome 158.0.8127.89 on macOS, 1440×900, medium/shadows/0.6 vegetation; Intel i5-8259U, 8 GiB, Iris Plus 655 via ANGLE Metal. Address samples: **24.0–28.9 wall FPS**, ready 10918 ms, generation 7988 ms. Final arch-frame continuity adjustment removes 48 inventory triangles, leaving **4,527,343**. Separate final Sirenevy5 view: **20.7 wall FPS**. These local samples use different cameras and variable OS/GPU contention; they are not a controlled comparison with prior checkpoints or a guarantee for other hardware. Inventory triangles are not the per-frame visible count.

127 unit and4 API tests, production build,48 focused checks/28 game facade views,45 full regression checks and4 final visual checks pass. Raw samples: [address views](seven-towers-browser.json), [final view](seven-towers-final-visual.json). Real panorama coverage is partial; game QA viewpoints do not prove all real elevations were observed.


## Denser forests / shared2025 building models — 2026-12-02

Native Chrome158.0.8127.89, macOS/x64,1440×900, medium/shadows/vegetation0.6 on Intel i5-8259U /8GiB / Iris Plus655 via ANGLE Metal. Production Vite preview on127.0.0.1:4173. Readiness11477ms; no simultaneous test/build process. IDE/user browser and OS/GPU contention may vary. Each forest view settles1.8s, then counts frames over3s wall time. These are local samples, not controlled comparisons with older camera paths or guarantees for other hardware.

| Era | Forest view wall FPS | Expanded woodland wall FPS | Generation ms | Inventory triangles |
| --- | ---: | ---: | ---: | ---: |
|1985|31.7|30.2|2569|3639603|
|2005|30.5|28.2|2958|3450196|
|2025|21.9|24.4|9387|6488647|

All11 imported12-floor houses and both imported5-floor houses are now active in all three surviving-era inventories; authored tower details are also shared. Forest/photographic tree totals5175/4465/7946; historical building inventories33/45/152 remain unchanged. Mesh/material/texture/tree counts remain stable over repeated2005/2025 generation. Inventory triangles include instances, not just visible per-frame triangles.

131 unit +4 API tests, production build,45 full movement/camera/atlas checks and30 focused forest/model checks pass. Inspected forest views and1985/2025 facade pairs at Solnechnaya6 and Sportivnaya9. Raw samples and settings: [focused browser report](forest-models-browser.json); scope and unchanged-world hash: [policy record](forest-models-scope.json). Screenshots remain local/ignored. An initial harness attempt read collapsed source details; the final run opens the details before checking credits. No product runtime errors were reported.


## Dated woodland / park coverage recheck - 2026-12-03

Native Chrome158.0.8127.89, macOS/x64,1440x900, medium/shadows/vegetation0.6; Intel i5-8259U,8GiB,IrisPlus655 via ANGLE Metal. Production preview127.0.0.1:4173, one QA browser, no concurrent test/build process. IDE/user browser remained open; OS/GPU contention varies. Nine landscape views per era settle1.8s and sample frames for3s wall time. These are local samples, not controlled comparisons or hardware guarantees.

| Era | Forest trees | Photographic trees | Wall FPS range (9 views) | Generation ms | Inventory triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
|1985|12159|0|28.0-36.4|4307|7746195|
|2005|11770|0|23.2-32.5|6660|7745536|
|2025|9237|119|21.0-25.3|13181|7317727|

Readiness13807ms. Tree totals12159/11770/9356; dated building inventories remain33/45/152. Total modern park procedural trunks by P1-P5:148/226/469/21/546. All generated trunks stay inside dated woodland masks/holes, roads and entrances remain clear, and repeated2005/2025 generations preserve resource/tree counts. Inventory triangles include instances, not just visible triangles.

134 unit +4 API tests and final production build pass;45 full movement/camera/atlas checks passed before the final millimetre topology repair, and52 focused native checks passed against the final data. Focused captures include27 landscape and9 reused-building views. Inspected1985 east woodland/P5,2005 P3 and2025 P5/P4; P4 camera is shortened by a nearby obstacle and is not an unobstructed view of the entire square. The counts/polygon-source checks do not prove exact individual tree positions. Zero runtime/shader errors; source and geography limitations remain in landscape_evidence.md. Raw settings/samples/park counts: [focused run](tree-cover-browser.json); original baseline run preserved in forest-models-browser.json. Screenshots stay local/ignored.


## Era finishes / ground layout — 2026-12-07

Isolated branch `codex/era-surfaces-20261207`, production preview127.0.0.1:4183. Native Chrome158.0.8127.108/macOS,1440×900, medium/shadows/vegetation0.6; Intel i5-8259U,8GiB,IrisPlus655 via ANGLE Metal. One QA browser; no simultaneous test/build process from this task. The owner was working in parallel; other active Chrome renderers and substantial OS contention were observed. These are loaded-machine measurements, not controlled before/after comparisons. Source panorama pixels were not retained as assets.

Each of three views per era settles1.8s and samples frames over3s wall time. Readiness37504ms.

| Era | Buildings | Forest / observed trees | Wall FPS range | Generation ms | Inventory triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
|1985|33|12159 / 0|4.3–7.5|20518|7748940|
|2005|45|11770 / 4|10.4–19.5|17886|7748471|
|2025|152|9237 / 123|3.6–11.0|65554|7338948|

The FPS results are poor under this load; no frame-rate improvement is established. Geometry reuse is independently verified: actual Sol6 shell hash2318935817 is identical across all eras, with the2005 concrete tint separate from modern fallback. The cache holds73 entries /38692736 estimated array bytes (36.9MiB), below48MiB. During repeated2005/2025 switches, cache hits267→471 while misses remain73; mesh/material/texture counts remain stable. This caches CPU arrays, not whole scenes or GPU textures; array-object overhead is outside the estimate. Inventory triangles include instances, not only visible geometry.

Final data:138 unit tests pass with `npx vitest run --maxWorkers=1 --no-file-parallelism`,4 HTTP/SQLite tests pass and production build passes (29.03s). An earlier parallel `npm test` run exceeded the existing30s forest-test limit;137 other tests passed, and the unchanged test passed in the serial run. Full45 movement/camera/atlas checks passed before the final data-only cycleway/tree correction; all34 focused geometry/material/cache/lawn/inventory/grounding checks pass on the final build. Zero runtime/shader errors. Nine final game captures produced; Sol6 modern/2005, northern sidewalk and plaza views inspected. Raw samples: [focused report](era-surfaces-browser.json), [full regression](browser-results.json). Screenshots remain local/ignored. Exact hidden ground edges remain unverified.


## Raised verges, parking and CC0 fleet —2026-12-07

Native Chrome 158.0.8127.108, macOS, Intel i5-8259U / Iris Plus655 /8GiB;1440×900, medium/shadows/vegetation.6. Production preview4184, sequential browser runs after tests/build; OS and thermal contention are not controlled. Initial readiness 56293ms. Samples settle1.8s and count frames over3s wall time. These are standing views, not a worst-case guarantee.

| Year / view | Wall FPS | Generation ms | Draw calls incl. shadow pass | Inventory triangles |
|---|---:|---:|---:|---:|
| 2025 / sol14 | 12.9 | 51447 | 539 | 8,609,392 |
| 2025 / sol6-garden | 12.4 | 51447 | 1427 | 8,609,392 |
| 2025 / sol10-east | 12.4 | 51447 | 524 | 8,609,392 |
| 2025 / sol12-east | 10 | 51447 | 483 | 8,609,392 |
| 2025 / october2-parking | 10.5 | 51447 | 1751 | 8,609,392 |
| 1985 / sol10-east | 12.3 | 30425 | 307 | 7,834,916 |
| 1985 / sol12-east | 8.1 | 30425 | 276 | 7,834,916 |
| 2005 / sol10-east | 9.9 | 19692 | 358 | 7,753,713 |
| 2005 / sol12-east | 7.5 | 19692 | 1080 | 7,753,713 |

31 focused native checks pass: actual traversal of four new paths in each era, Solnechnaya14 road/curb/soil heights,8/38/118 imported cars, old tower absence, stable resources including the first2025 generation, author credits and a playable missing-library fallback. Repeated mesh/material/texture counts:2025=1506/392/281,1985=900/194/142,2005=1009/221/167. No page errors. Raw observations: street-ground-browser.json. GPU memory is not measured.

The cold2025 profile spends about2.0s preparing ground,11.1s resolving ownership,18.0s cutting terrain and7.2s constructing/merging surface meshes, within51.4s generation. Same-material road merges no longer retain per-strip submeshes; a preliminary default-spawn diagnostic changed2126→504 draw calls, but it is not a controlled FPS comparison and is not the final multi-view table. Whole-scene FPS improvement is not established. Surface clipping/terrain fragmentation remain performance work; preserve forest density and physical geometry when optimizing.

Post-street-ground Sirenevy15 check:28 native assertions pass, nine ground/porch probes have identical heights in all3 eras. Seven views per era use1.5s wall samples after.9s settling: 0.8–23.8FPS on the same Chrome/Iris Plus655 environment; this shorter run is not directly comparable to the3s street samples. Raw result: sirenevy15-browser.json.

A read-only thermal probe after the Sirenevy15 run (2026-12-07 17:44UTC) reported CPU_Speed_Limit81%, CPU_Scheduler_Limit100% and8 available CPUs; no thermal warning level. This point sample does not establish a controlled cause for every earlier FPS result.

Final full regression:45 checks pass, no browser/shader errors;12 repeated resource cycles are stable. Ready41489ms. Four-second spawn samples: 1985=28.9 wall FPS, 2005=23.4 wall FPS, 2025=17.4 wall FPS; low-quality/shadows-off=26.5 wall FPS. Repeated generation ranges6925–57352ms. Full raw environment/settings/switches: browser-results.json. D-turn validation now observes the actual angle within a bounded wait, just like A, instead of assuming900 wall milliseconds contain enough capped simulation updates. Readiness uses the same QA_READY_TIMEOUT on initial load and reload. No movement/camera code changed.

## Startup progress —2026-12-07

Native Chrome158.0.8127.108, macOS, i5-8259U / Iris Plus655 /8GiB;1440×900, medium/shadows/vegetation.6, production preview4186. Initial generation40647ms; QA readiness46168ms includes an intermediate screenshot, the loading fade and30 rendered frames. Three-second wall sample after a short walk:16.9FPS /505 draw calls including shadows /8,609,392 inventory triangles. The screen paints28 observed progress states, including roads, terrain, successive house batches and trees;100% follows scene readiness. Percentages represent weighted phase completion, not transferred bytes or remaining time. Expensive individual phases can still pause the percentage.

All11 focused browser checks pass: the initial2025 resource counts remain1506 meshes /392 materials /281 textures,2005 switching and return counts agree, walking/spawn remain valid, and a failed fetch retains partial progress with a readable390px-wide layout. No unhandled browser errors. Desktop progress and mobile error captures inspected.157 unit +4 API tests and production build pass. The asynchronous startup and synchronous era-switch paths consume the same geometry generator; no geography or runtime movement changes. These measurements do not establish a loading/FPS improvement; OS/thermal conditions are uncontrolled. The original trace is retained in commit cc02fea; loading-browser.json is refreshed by the follow-up check below.

## Loading follow-up / convex surface broad phase —2026-12-07

Same installed native Chrome158.0.8127.108, macOS/i5-8259U/Iris Plus655/8GiB,1440×900, medium/shadows/vegetation.6. Two fresh browser contexts per version, production preview4186, no screenshots in this measurement. Original revision cc02fea and the current build used the same deterministic world/models/settings. Raw samples: [before](startup-before.json), [after](startup-after.json); repeat with scripts/validation/startup-performance.mjs.

| Version / run | QA readiness ms | Generation ms | Resolve surfaces ms | Cut terrain ms | Surface meshes ms | 98→100% ms | Wall FPS (3s) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before /1 |101659|93941|28434|25015|11977|1414|15.3|
| Before /2 |183894|170149|18742|46363|55026|2184|10.4|
| After /1 |29709|25069|3296|5945|4145|835|17.9|
| After /2 |24668|21032|3028|4331|3285|532|13.1|

The original98% stage used global Scene.executeWhenReady: every mesh, including disabled/distant geometry and its shadow variants, participates. A permanent stall did not reproduce in these two native baseline runs; their final wait was1.4–2.2s. A regression test deliberately makes a disabled distant mesh never ready and confirms that the new visible-view gate completes while Scene.isReady remains false. The new gate confirms two ready rendered views, with a45s visible-material failure message plus disposal/context-loss handling; it does not pretend the view is ready after an arbitrary delay. Distant variants compile when rendered.

The main measured CPU reduction comes from rejecting disjoint diagonal convex polygons before clipping and retaining untouched quads/terrain triangles, with cached fragment bounds/interpolation planes. Deterministic inventory falls8,609,392→8,180,485 triangles (428,907 redundant triangles removed); resources remain1506/392/281. Both versions keep9,237 procedural +131 observed modern trees,152 buildings,402 routes and118 imported cars. Models, heights, material priorities, forest density and collision/grounding rules are preserved.

These are session observations, not a controlled speedup ratio: a development tab briefly overlapped the first baseline and a small focused test/type-check overlapped part of the second; OS memory pressure/thermal contention changed. A probe during the new run reported CPU_Speed_Limit76%,8 CPUs available and no thermal warning, with only3,727 free4KiB pages (free pages are not a full memory-pressure measure). New runs had no simultaneous build/unit-test process. Readiness includes30 rendered frames and overlay removal; generation includes phase paints. FPS varies and no general frame-rate improvement is established.163 unit +4 API tests and production build pass; browser regression results are recorded at this checkpoint.

Final loading checks:11 pass, initial readiness20817ms/generation17213ms,17.0 wall FPS. Full regression:45 pass, initial readiness21078ms/generation17671ms, no runtime/shader errors;12 repeated resource cycles are stable, with generation6979–46005ms. Four-second era samples:1985=25.8,2005=22.4,2025=15.5 wall FPS. A low-quality reload after the repeated cycles took154524ms generation under the session load; the fresh-context20–30s results are not an upper bound and cannot establish the cause of this outlier. Retain the slow sample rather than claiming all reloads are fast. Current full/loading raw reports reflect this follow-up; previous reports are retained in cc02fea.

All31 street-ground follow-up checks pass: real traversal of all four reviewed routes in all three eras, Sol14 road/curb/soil levels, dated fleets, stable repeated resources and optional vehicle-library failure. Sol14 and Sol10 modern screenshots inspected: road/lawn ownership and exposed kerb edges remain intact. Latest per-view FPS/generation/environment: [street-ground-browser.json](street-ground-browser.json); the earlier street-ground table above belongs to the previous checkpoint.

Final actual development-server smoke (`QA_URL=http://localhost:5173 QA_RUNS=1`): readiness24093ms, generation18042ms,17.2 wall FPS/3s; free/grounded spawn,1506/392/281 resources,8,180,485 inventory triangles and no page errors. Same native Chrome/Iris Plus655 environment/settings as above. Phase times: prepare1039ms /resolve2439ms /terrain3515ms /surface meshes2388ms. Source trace/environment: [startup-dev-smoke.json](startup-dev-smoke.json). This verifies the owner's localhost startup as well as the production preview.

## Focus-related98% failure —2026-12-07

The owner subsequently reproduced a98% failure twice in regular Chrome on localhost5173. The prior successful headless checks did not cover window blur. In a separate native reproduction, dispatching blur at96% stopped Babylon's frames at0 while the old wall-clock readiness timer expired with exactly the owner's message. Only the original45s timer was shortened to3s for that reproduction; no GPU/runtime errors occurred. [Before record](loading-focus-before.json). This confirms a matching failure mechanism; it does not establish that hardware acceleration is disabled.

The fix counts only foreground/visible time, handles startup in an already unfocused window, pauses on blur/visibility changes and resumes on focus. The existing two-ready-frame check and context-loss/disposal failures remain. Paused loading has a visible explanatory message; the foreground timeout no longer attributes failure to hardware acceleration without evidence. Scene content, graphics settings, movement and geometry are unchanged.

Native Chrome158.0.8127.108 /macOS /i5-8259U /Iris Plus655 /8GiB /1440×900: production test holds focus away for47148 real milliseconds with frames0→0 and no error/false100%. Return to the game completes loading in2220ms without reload, with grounded/free spawn, unchanged1506/392/281 resources, all152 buildings/402 routes/118 cars and working walking.7 checks pass, no runtime/shader errors; generation21072ms and11.0 wall FPS over3s after recovery. Total72824ms includes the deliberate47s background hold and screenshot/QA overhead; it is not a normal startup measurement or a controlled FPS comparison. The test uses synthetic focus events plus a document.hasFocus shim, with real Babylon rendering and unmodified timers/readiness. Paused screenshot inspected. Raw method/environment: [loading-focus-browser.json](loading-focus-browser.json).166 unit +4 API tests and production build pass.

Secondary actual localhost5173 focus smoke:7 checks pass,1586ms deliberately unfocused/2386ms recovery,20451ms generation,26721ms total and5.6 wall FPS/3s. No runtime/shader errors; scene counts and walking preserved. Concurrent machine load is uncontrolled, so these samples establish focus recovery rather than an FPS improvement. [Development trace](loading-focus-dev.json). The focused test writes completed results before closing its owned browser and bounds automation teardown; one earlier development-check process was terminated after all7 checks logged success because its browser-close transport did not return. The durable development report above comes from the repeated completed check.

Final normal localhost5173 loading regression: all11 checks pass, including painted progress,100% readiness, walking,2005/2025 regeneration/resources, failed-fetch explanation and narrow layout. No page errors. Readiness32412ms/generation25502ms,16.5 wall FPS/3s,8,180,485 inventory triangles and unchanged1506/392/281 resources at medium/shadows/vegetation.6 on the same Chrome/Iris Plus655 environment. [Normal loading report](loading-browser.json) now reflects this focus fix; older startup samples remain in eb65614. Total25 fresh focused browser checks. Paused/resumed screenshots inspected; no frame-rate improvement is claimed.


## Resident rendering and Superman flight —2026-12-08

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

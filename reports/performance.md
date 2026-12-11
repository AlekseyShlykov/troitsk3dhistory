# Measured performance

## Sportivnaya facade checkpoint — 2026-12-10

Chrome158.0.8127.109 headless, macOS, i5-8259U2.30GHz/8GiB,
IrisPlus655 via ANGLE Metal,1440×900; medium,500m, shadows on, vegetation0.6.
Production preview127.0.0.1:4183; camera[833,649], yaw−2.3/pitch0.18/7m.
After1.8s settling, frames counted over4s wall time. Final2025: readiness
32.38s, generation28.79s, **31.7FPS**, 12,677,445 triangles,
7205 meshes, 688 materials/578 textures,265 buildings.
Tests/build were finished before this sample; other machine load uncontrolled.
One local sample, no speedup/smoothness guarantee. First functional three-era
QA19/19 preceded visual follow-up; final modern QA15/15, no runtime/WebGL
errors. Source files/limits: reports/sportivnaya-facades-final-browser.json
and reports/sportivnaya_facade_review.md.

## Reference/integration checkpoint — 2026-12-10

Native Chrome158.0.8127.109, headless1440×900, macOS, Intel i5-8259U2.30GHz,
8GiB RAM, Iris Plus655 via ANGLE Metal. Production preview on127.0.0.1:4184;
medium quality,500m render distance, shadows on, vegetation0.6. Samples below
count rendered frames over3s of wall time after1.3s settling at Сиреневый10.
Only this QA game was opened by this session; other owner/system workloads
were not controlled. Results do not establish worst-case walking performance.

Initial navigation-to-ready:46.23s. This includes local generation and shader
preparation, not an internet transfer measurement.

| Era | Wall FPS | Generation, s | Mesh inventory | Triangle inventory incl. instances |
|---|---:|---:|---:|---:|
| 2025 | 27.8 | 37.88 | 7181 | 12669387 |
| 2005 | 29.7 | 43.25 | 6398 | 13499259 |
| 1985 | 37.7 | 25.67 | 4518 | 12743597 |

26 focused Chrome checks passed: all-era chronology and walking, preserved
opposite porch, reachable upper/basement tiers, actual stair movement, dated
conifers and painted loading captions. No runtime, WebGL or empty-buffer
errors. The inventory includes culled objects; it is not visible triangles
per frame. These measurements do not support a claim that all slowdowns
are resolved. Raw record: `reports/dec9-surfaces-browser.json`;
reproduce: `QA_URL=http://127.0.0.1:4184 node scripts/validation/dec9-surfaces.mjs`.

Separate aerial QA passed six flight views, including the expanded east and
Kaluzhskoe strip:132 screen-grid positions per view with neighbour confirmation
of suspicious sky-only picks, no confirmed gaps, no page errors. Images were
visually inspected. This sampled coverage is not an exhaustive map scan;
ray-picking diagnostics are excluded from the FPS samples above. Record:
`reports/dec9-ground-views.json`.

The older measurements below are retained as dated checkpoints.

Date: 2026-12-09T17:49:13.183Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.109"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 43655.5 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 2025 initial | 35.0 | — | 1067 | 1068 | 11956508 |
| 1985 | 50.6 | 50.9 | 535 | 536 | 10595223 |
| 2005 | 41.4 | 41.8 | 820 | 821 | 12783789 |
| 2025 | 25.9 | 29.6 | 1067 | 1068 | 11956508 |
| low quality | 31.7 | — | 1066 | 1067 | 11956508 |

Generation 19204.5–52386.8 ms; switch including 170 ms transition 19608.9–53336.4 ms.

12-switch resource stability check is passed. JS heap sample if supported: 829826360 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 32.4.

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


## Улица Пушковых — 2026-12-10

228 unit +5API, production build;23 focused three-era +21 final2025 browser checks pass.
Both street sides and6/8 gap remain walkable at4.5m/s, no runtime/WebGL/empty-buffer errors.
14 addressed records reviewed,10 models changed/added; no imagery distributed.

Native Chrome158.0.8127.109 headless, macOS/i5-8259U/8GiB/IrisPlus655,
ANGLE Metal,1440×900, medium/shadows/500m/vegetation0.6. Final2025 standing sample
at[1056.4,907.7], yaw−2.45/pitch0.18/distance7;1.8s settle +4s wall-frame count,
after unit/build work ended: **28.6FPS**, readiness **32.74s**,
generation **29.56s**; 12,703,019 triangles,
7198 meshes/624 materials/506 textures.

Initial three-era samples2025/2005/1985: 29.1/34.3/36.9FPS,
readiness32.00s. Some generation overlapped test work; these are not an
isolated before/after comparison. No speedup or worst-case guarantee is claimed.
Raw environment/settings/counts: pushkovykh-facades-browser.json and
pushkovykh-facades-final-browser.json; sources/limits: pushkovykh_facade_review.md.


## Three-street eras and metric scale (completed2026-12-11)

macOS, Intel i5-8259U2.30GHz,8GiB RAM, Iris Plus655/ANGLE Metal, native headless Chrome158.0.8127.109,1440×900, medium, shadows on, vegetation0.6. Production localhost build, one game QA browser. Initial readiness: 32.70s. Standing samples at Yubileynaya[608,503], camera yaw−2.2/pitch0.18/distance4.8, after1.8s settling over a4s wall-clock window. These are local measurements, not worst-case movement or other-machine guarantees; triangles are total scene inventory, not per-frame visible triangles.

| Era | Wall FPS | Generation, s | Inventory triangles | Meshes / materials / textures |
|---|---:|---:|---:|---:|
| 2025 | 19.5 | 29.23 | 12723203 | 7204 / 719 / 610 |
| 2005 | 20.9 | 48.51 | 13581470 | 6456 / 640 / 545 |
| 1985 | 25.1 | 31.07 | 12799593 | 4258 / 327 / 270 |

131 focused all-era browser checks pass;243 unit +5API tests/build pass. Skin height1.743524m, feet within0.5mm of ground. Runtime raw evidence: reports/three-streets-eras-browser.json; source/scale limits: reports/three_streets_era_review.md. No source pixels redistributed.

## Pedestrian continuity — 2026-12-11

Native headless Chrome 158.0.8127.109, macOS, Intel i5-8259U 2.30GHz, 8GiB RAM, Iris Plus655 / ANGLE Metal. Production localhost build, 1440×900, medium, shadows on, 500m render distance, vegetation0.6. One game QA browser after unit/build work ended. Initial readiness **30.10s**. Standing samples at Yubileynaya[608,503], yaw−2.2/pitch0.18/distance4.8, after1.8s settling over3.5s wall-clock windows.

| Era | Wall FPS | Generation, s | Inventory triangles | Meshes | Forest / observed trees |
|---|---:|---:|---:|---:|---:|
| 2025 | 23.8 | 27.14 | 12,723,184 | 7204 | 10,356 / 133 |
| 1985 | 35.1 | 31.35 | 12,916,613 | 4309 | 14,406 / 0 |
| 2005 | 26.5 | 45.63 | 13,581,961 | 6456 | 13,255 / 4 |

248 unit +5API tests and production build pass; 28 focused browser checks pass. Every sampled midpoint is free without a teleport adjustment (105 each in1985/2005,104 modern IDs), normal walking remains4.5m/s, three passage locations per era are walkable. The modern tunnel building is absent in1985, so that location is open ground then. Twelve aerial and nine passage screenshots inspected; no runtime or WebGL errors. Measurements are local samples, not a controlled speedup comparison or worst-case movement guarantee. Triangles count the total scene inventory, not per-frame visible geometry. Raw environment/settings/results: path-continuity-browser.json; evidence and inferred historical limits: path_continuity_review.md.

## House model proposals — 2026-12-11

248 unit +9API tests/build and21 native Chrome checks pass. The UI binds a model to a clicked house/era, keeps failed/in-flight drafts, checks mobile390×844, and returns to normal walking without replacing shared geometry. A separate API test uploads/downloads a project-authored fixture near25MiB. Production tests send only an invalid GLB and leave no model fixture in the live database.

Native headless Chrome158.0.8127.109, macOS/i5-8259U2.30GHz/8GiB/IrisPlus655/ANGLE Metal,1440×900, medium/shadows/500m/vegetation0.6. Readiness33.04s, generation29.32s; initial loading overlapped the API boundary test. After that test ended and the form/editor closed, standing at[608,503], yaw−2.2/pitch0.18/distance4.8,1.8s settle +3.5s wall-frame count: **23.2FPS**,12,723,184 inventory triangles/7204 meshes. No runtime/WebGL errors. A local sample, not a speedup or worst-case guarantee. Raw record: model-suggestions-browser.json; deployment scope: model-suggestions-deployment.json.

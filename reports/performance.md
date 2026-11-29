# Measured performance

Date: 2026-11-29T04:58:41.892Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 3049.8 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 60.2 | — | 233 | 236 | 2012256 |
| 1985 | 57.0 | 56.1 | 686 | 236 | 2012256 |
| 2005 | 53.0 | 52.9 | 257 | 261 | 1942884 |
| 2025 | 30.6 | 30.6 | 1565 | 498 | 4254626 |
| low quality | 60.0 | — | 233 | 236 | 2012256 |

Generation 1688.8–9515.8 ms; switch including 170 ms transition 1863.8–9704.0 ms.

12-switch resource stability check is passed. JS heap sample if supported: 84584280 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 59.8.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-29T05:01:47.643Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 / original-spawn | 55.3 | 2012256 | 1537.2 |
| 2005 / original-spawn | 53.6 | 1942884 | 1806.3 |
| 2025 / original-spawn | 30.4 | 4254626 | 7619.1 |
| 2025 / bookshop-plaza | 30.8 | 4254626 | 7619.1 |
| 2025 / expanded-woodland | 32.6 | 4254626 | 7619.1 |
| 2025 / stadium | 39.5 | 4254626 | 7619.1 |
| 2025 / baths | 35.9 | 4254626 | 7619.1 |
| 2025 / ambulance | 36.3 | 4254626 | 7619.1 |
| 2025 / parish-school | 31.8 | 4254626 | 7619.1 |

The full acceptance run above is retained with its different contention conditions. Forest crowns use low polygon batches culled in180m spatial cells. Expansion preserves original forest sampling and adds candidates for the new area; density is not diluted to fit the old budget. Scene inventory has grown; use the table above for current costs. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-29T05:01:47.643Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period / view | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 / original-spawn | 55.3 | 1537 | 2,012,256 |
| 2005 / original-spawn | 53.6 | 1806 | 1,942,884 |
| 2025 / original-spawn | 30.4 | 7619 | 4,254,626 |
| 2025 / bookshop-plaza | 30.8 | 7619 | 4,254,626 |
| 2025 / expanded-woodland | 32.6 | 7619 | 4,254,626 |
| 2025 / stadium | 39.5 | 7619 | 4,254,626 |
| 2025 / baths | 35.9 | 7619 | 4,254,626 |
| 2025 / ambulance | 36.3 | 7619 | 4,254,626 |
| 2025 / parish-school | 31.8 | 7619 | 4,254,626 |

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

# Measured performance

Date: 2026-11-28T22:59:30.000Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 3348.1 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 56.7 | — | 233 | 236 | 2009688 |
| 1985 | 57.6 | 56.6 | 233 | 236 | 2009688 |
| 2005 | 54.3 | 52.1 | 257 | 261 | 1939996 |
| 2025 | 30.5 | 29.9 | 1553 | 497 | 4261278 |
| low quality | 59.9 | — | 233 | 236 | 2009688 |

Generation 1629.8–9164.1 ms; switch including 170 ms transition 1812.4–9351.1 ms.

12-switch resource stability check is passed. JS heap sample if supported: 75932543 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 60.1.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-28T23:03:42.178Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 / original-spawn | 57.3 | 2009688 | 1568.7 |
| 2005 / original-spawn | 54.1 | 1939996 | 1779.6 |
| 2025 / original-spawn | 30.9 | 4261278 | 7633.5 |
| 2025 / bookshop-plaza | 29.7 | 4261278 | 7633.5 |
| 2025 / expanded-woodland | 28.2 | 4261278 | 7633.5 |
| 2025 / stadium | 29.8 | 4261278 | 7633.5 |
| 2025 / baths | 31.3 | 4261278 | 7633.5 |
| 2025 / ambulance | 34.9 | 4261278 | 7633.5 |
| 2025 / parish-school | 38.2 | 4261278 | 7633.5 |

The full acceptance run above is retained with its different contention conditions. Forest crowns use low polygon batches culled in180m spatial cells. Expansion preserves original forest sampling and adds candidates for the new area; density is not diluted to fit the old budget. Scene inventory has grown; use the table above for current costs. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-28T23:03:42.178Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period / view | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 / original-spawn | 57.3 | 1569 | 2,009,688 |
| 2005 / original-spawn | 54.1 | 1780 | 1,939,996 |
| 2025 / original-spawn | 30.9 | 7634 | 4,261,278 |
| 2025 / bookshop-plaza | 29.7 | 7634 | 4,261,278 |
| 2025 / expanded-woodland | 28.2 | 7634 | 4,261,278 |
| 2025 / stadium | 29.8 | 7634 | 4,261,278 |
| 2025 / baths | 31.3 | 7634 | 4,261,278 |
| 2025 / ambulance | 34.9 | 7634 | 4,261,278 |
| 2025 / parish-school | 38.2 | 7634 | 4,261,278 |

Feature browser checks: 21, errors: 0; date 2026-11-28T23:02:55.448Z. Measured bicycle speed: 75.5988 km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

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

### Entrance-card continuation — 2026-11-29

Native Chrome158.0.8127.37, macOS Intel i5-8259U/8GiB/IrisPlus655,1440×900,medium,shadows,.6vegetation. Four-second standing samples after1.8s settling, research browser blank; no concurrent game QA.1985/2005 spawn54.36/36.64 wallFPS.2025 spawn30.64, plaza31.19, woodland33.47, stadium34.15, baths27.61, ambulance25.11, parish school28.56. Generation1496/2789.5/11082.1ms; initial readiness3065.7ms. Scene inventory2,012,256/1,942,884/4,267,290 triangles (+6012 modern vs previous). The observed FPS/generation variance is larger than this small geometry delta; no controlled performance regression or worst-case riding guarantee inferred. Raw record: streetscape-performance.json.74 new door approaches pass; two source points outside the playable union are listed separately.

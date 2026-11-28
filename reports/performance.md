# Measured performance

Date: 2026-11-28T06:52:56.166Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 2962.1 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 30.0 | — | 746 | 243 | 1929419 |
| 1985 | 30.1 | 30.1 | 746 | 243 | 1929419 |
| 2005 | 29.9 | 30.4 | 830 | 270 | 1829493 |
| 2025 | 24.4 | 24.9 | 445 | 372 | 3079430 |
| low quality | 48.1 | — | 243 | 243 | 1929419 |

Generation 1081.9–3257.6 ms; switch including 170 ms transition 1256.6–3436.8 ms.

12-switch resource stability check is passed. JS heap sample if supported: 60729297 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 47.4.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-28T07:04:09.261Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 / original-spawn | 46.6 | 1930078 | 935.9 |
| 2005 / original-spawn | 47.9 | 1829408 | 1023.8 |
| 2025 / original-spawn | 36.1 | 3074569 | 2616.3 |
| 2025 / bookshop-plaza | 36.6 | 3074569 | 2616.3 |
| 2025 / expanded-woodland | 37.7 | 3074569 | 2616.3 |

The full acceptance run above is retained with its different contention conditions. Forest crowns use low polygon batches culled in180m spatial cells. Expansion preserves original forest sampling and adds candidates for the new area; density is not diluted to fit the old budget. Scene inventory has grown; use the table above for current costs. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-28T07:04:09.261Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 | 46.6 | 936 | 1,930,078 |
| 2005 | 47.9 | 1024 | 1,829,408 |
| 2025 | 36.1 | 2616 | 3,074,569 |
| 2025 | 36.6 | 2616 | 3,074,569 |
| 2025 | 37.7 | 2616 | 3,074,569 |

Feature browser checks: 21, errors: 0; date 2026-11-28T07:02:05.455Z. Measured bicycle speed: 75.5987 km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

FPS samples are standing reference views; they are not worst-case guarantees for every riding angle or courtyard. GPU memory is not measured. Raw records: streetscape-performance.json and features-results.json. Reproduce with `node scripts/validation/performance.mjs` and `npm run qa:features`.

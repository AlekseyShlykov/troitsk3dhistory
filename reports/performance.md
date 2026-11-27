# Measured performance

Date: 2026-11-27T20:55:53.287Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 2359.8 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 51.1 | — | 124 | 122 | 1554079 |
| 1985 | 52.6 | 52.2 | 332 | 122 | 1554079 |
| 2005 | 56.3 | 54.6 | 405 | 152 | 1396729 |
| 2025 | 41.6 | 48.6 | 258 | 190 | 1462742 |
| low quality | 60.0 | — | 124 | 122 | 1554079 |

Generation 461.7–865.3 ms; switch including 170 ms transition 635.7–1042.4 ms.

12-switch resource stability check is passed. JS heap sample if supported: 91666046 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 59.9.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-27T21:01:19.994Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 | 52.4 | 1554079 | 582.7 |
| 2005 | 54.2 | 1396729 | 410.8 |
| 2025 | 50.9 | 1467990 | 839.8 |

The full acceptance run above is retained with its different contention conditions. Forest crown simplification reduces the dense scene from 2.8–3.3 million to 1.39–1.55 million inventory triangles without reducing tree count. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-27T21:01:19.994Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 | 52.4 | 583 | 1,554,079 |
| 2005 | 54.2 | 411 | 1,396,729 |
| 2025 | 50.9 | 840 | 1,467,990 |

Feature browser checks: 19, errors: 0; date 2026-11-27T21:15:14.925Z. Measured bicycle speed: 75.5987 km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

FPS samples are standing reference views; they are not worst-case guarantees for every riding angle or courtyard. GPU memory is not measured. Raw records: streetscape-performance.json and features-results.json. Reproduce with `node scripts/validation/performance.mjs` and `npm run qa:features`.

Bicycle speed-correction QA: 49.5 wall FPS during the approximately 1.2 s acceleration/speed sample at 75.6 km/h, same medium / 1440×900 environment recorded in features-results.json. Actual measured run/bike ratio 3.0000. This brief moving-view sample is distinct from the older 4 s standing-view table above.

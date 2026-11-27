# Measured performance

Date: 2026-11-27T22:46:25.873Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 2349.6 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 51.7 | — | 370 | 141 | 1530359 |
| 1985 | 50.4 | 50.2 | 143 | 141 | 1530359 |
| 2005 | 52.1 | 51.6 | 168 | 163 | 1375337 |
| 2025 | 44.1 | 43.6 | 781 | 274 | 1577573 |
| low quality | 60.2 | — | 143 | 141 | 1530359 |

Generation 464.3–1282.0 ms; switch including 170 ms transition 637.5–1458.6 ms.

12-switch resource stability check is passed. JS heap sample if supported: 60933678 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 60.1.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

## Final isolated streetscape measurement

Date: 2026-11-27T22:54:08.523Z. Same 1440×900, medium/shadows/.6 vegetation on {"cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "platform": "darwin", "chrome": "158.0.8127.37", "viewport": {"width": 1440, "height": 900}}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
| 1985 | 32.4 | 1530359 | 723.3 |
| 2005 | 33.9 | 1375329 | 431.3 |
| 2025 | 30.0 | 1577565 | 1417.2 |

The full acceptance run above is retained with its different contention conditions. Forest crown simplification reduces the dense scene from 2.8–3.3 million to approximately 1.4–1.6 million inventory triangles without reducing tree count. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.


## Bicycle, shared comments and rink measurement

Latest focused sample: 2026-11-27T22:54:08.523Z. Native Chrome 158.0.8127.37, 1440 × 900, medium quality, shadows on and vegetation .6; Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz, 8 GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
| 1985 | 32.4 | 723 | 1,530,359 |
| 2005 | 33.9 | 431 | 1,375,329 |
| 2025 | 30.0 | 1417 | 1,577,565 |

Feature browser checks: 21, errors: 0; date 2026-11-27T22:52:12.212Z. Measured bicycle speed: 75.5985 km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

FPS samples are standing reference views; they are not worst-case guarantees for every riding angle or courtyard. GPU memory is not measured. Raw records: streetscape-performance.json and features-results.json. Reproduce with `node scripts/validation/performance.mjs` and `npm run qa:features`.

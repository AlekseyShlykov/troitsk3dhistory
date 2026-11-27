# Measured performance

Date: 2026-11-27T11:05:17.977Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 1750.5 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|
| 1985 initial | 59.9 | 190 | 101 | 581369 |
| 1985 | 60.0 | 190 | 101 | 581369 |
| 2005 | 60.0 | 198 | 109 | 596685 |
| 2025 | 56.0 | 202 | 113 | 619926 |
| low quality | 60.0 | 190 | 101 | 581369 |

Generation 176.3–494.2 ms; switch including 170 ms transition 348.4–666.4 ms.

12-switch resource stability check is passed. JS heap sample if supported: 40278029 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 61.0.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

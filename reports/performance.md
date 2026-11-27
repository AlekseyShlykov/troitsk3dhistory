# Measured performance

Date: 2026-11-27T16:15:16.518Z. Environment: {"platform": "darwin", "arch": "x64", "cpu": "Intel(R) Core(TM) i5-8259U CPU @ 2.30GHz", "memoryGiB": 8, "chrome": "158.0.8127.37"}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {"vendor": "Google Inc. (Intel)", "renderer": "ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 655, Unspecified Version)", "version": "WebGL 2.0 (OpenGL ES 3.0 Chromium)"}.

Initial readiness (navigation through 30 rendered frames, local server): 2033.0 ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
| 1985 initial | 59.9 | — | 123 | 121 | 1215213 |
| 1985 | 60.0 | 60.1 | 123 | 121 | 1215213 |
| 2005 | 60.0 | 59.9 | 150 | 151 | 1098517 |
| 2025 | 60.0 | 57.8 | 230 | 175 | 1160642 |
| low quality | 60.0 | — | 123 | 121 | 1215213 |

Generation 224.8–475.6 ms; switch including 170 ms transition 396.9–647.5 ms.

12-switch resource stability check is passed. JS heap sample if supported: 73161389 bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: 59.9.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.

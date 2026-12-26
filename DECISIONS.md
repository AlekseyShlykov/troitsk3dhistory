# Decisions

- Babylon.js 8.26 / TypeScript / Vite; pinned versions match the inspected Far Space engine and support WebGL on Intel Macs.
- Independent camera-relative locomotion with swept circle / footprint collision, analytic terrain following, and camera obstruction tests. No heavyweight physics dependency.
- JSON + GeoJSON, offline Python standard-library collectors, no running backend.
- Current OSM geometry is a geographic baseline, never evidence of an object's existence in 1985 or 2025. Temporal presence is source-backed or explicitly inferred.
- This repository is the local, GitHub Pages deliverable requested in the brief. No Sites registration is needed for this local development pass.
- The specific Quaternius Man asset is explicitly CC0; a welded, smoothed 10,500-triangle adaptation uses its authored 31-bone Idle/Walk/Run animations. No Far Space geometry or motion assets were copied.
- Source GLB flat-normal seams must be welded before subdivision; browser testing found gaps in the first adaptation and the pipeline was corrected.
- Babylon shader/rendering registration uses the core side-effect import. An early deep-import-only build missed shader registration; the stable runtime currently has a ~1.26 MB gzipped engine chunk. Reduce only with equivalent production-browser tests.
- Procedural DynamicTextures require explicit repeat wrapping. Babylon defaults to clamp, which produced road streaks and flat grass in early visual QA.
- Surface grounding samples road/curb/sidewalk heights, rather than applying a fixed pavement offset on grass. Camera clearance uses actual footprint segments, vertical extents and multiple boom probes.
- Current-map API succeeded. Historical Overpass failed with 406/502/timeouts; ohsome extraction returned 403. Keep their failures and the inferred 2025 baseline visible; do not bypass them.
- Indexed municipal records and housing databases remain inferred until original documents are inspected. The parish's construction history is direct evidence. Sandyfoto was excluded after identifying the wrong Troitsk.

## 2026-11-27 evidence and locomotion checkpoint

- User-selected speeds are walk 4.5 m/s and run 7 m/s. Gait selection is independent of speed magnitude, so faster walking retains Walk. A/D rotates yaw for both player and camera, including on the spot; mouse orbit remains independent.
- Official OSM version histories supply a surviving-feature 2025 baseline; deleted/unmapped features remain unrecovered. Road/footway and woodland rendering requires positive period evidence. No automatic parallel sidewalks.
- Raw SRTM and FABDEM are retained. FABDEM source crop is unchanged; runtime terrain uses 100 m Gaussian smoothing and inferred building aprons, at vertical/horizontal scale 1. This avoids treating coarse satellite bumps as multi-metre foundations. It is not new survey data. Grounding interpolates the same triangles as the visible mesh.
- Floor pitches, clear ceilings, plinth and rooftop overruns are separate. Height is derived from the stored vertical profile during generation, never manually inconsistent. Towers 10/12 have two exterior entrances but one staircase section.
- Nine CC BY 3.0 Svetlov photographs are packaged with per-image attribution. Their publication date is not assumed to be a capture date. Restricted PastVu/Google/Yandex pixels are not packaged. The Google 2005 mosaic is linked only because its terms prohibit deriving this 3D map.
- The user corrected the low-building target to the two volumes north/northeast of 12 (OSM 1139282793/1139282794). The western Vel pavilion remains important and is additionally modelled; the ventilation enclosure is an extra photo detail, not the requested second building. Metric details and hidden utility elevations remain inferred.
- 38 photographic tree placements have explicit 2025-only intervals. Older photos showing clearance or forest do not prove modern planting positions or the existence of every current footpath.
- Keep the authorized development server on 127.0.0.1:5173 running at handoff. QA uses a temporary production preview on 4173 and closes it.

## 2026-12-25 A steady bar, an even ride, kerbs and woods of the institutes

- The loading bar does not show reports of finished work as they come. `SteadyProgress` (`src/ui/steady-progress.ts`) moves it at the speed at which the rest should be done, learnt from the last times on this device, and slows down instead of stopping. The strip is a compositor animation planned five seconds ahead, so it moves even while the page works. It reaches the end only with the work. The page itself shows a creeping strip before any script has arrived.
- A change of the year uses the same path as the start: files near the walker are asked for at once, by the plan, before the city data are parsed; closing the old year, preparing the new one and building go in steps of 24 ms. When the walker has rested for four seconds, `YearsAhead` puts the near files of the other two years into the HTTP cache (not with "save data").
- Shadows are read as an ordinary texture with our own blend of four cells (`src/environment/soft-shadows.ts`). The depth comparison of the hardware cost 9 ms a frame on Iris Plus 655 for the same picture. The module replaces one function of a Babylon shader and stops with an error if Babylon changes it.
- Panels over the picture have no blurred background (`tests/overlay.test.ts`). `backdrop-filter` made the browser blur the picture again in every frame: the same ride went at 42-45 frames a second with it and at 57-58 without, at a higher sharpness too.
- Everything that used to happen in one frame while riding is cut up: the map of lamp light (a software canvas, uploaded by strips into a second texture), the base of the minimap, unpacking of houses, wall paints, fences, requests for files. A new canvas size is chosen on the way at most once in a while, otherwise at a stop.
- Distant PO-2 panels wear a picture of the model itself (`scripts/assets/fence_po2_far.py`), so a fence looks the same to its end for 12 triangles a panel.
- Kerbs follow the owner's rule for every hard way (`scripts/generators/kerbs.py`), applied last. Where photographs were read as "no raised kerb", the stone lies almost level with the asphalt and the note says that it is the rule and not an observation. A way that had one kerb has two. `kerbsYield` leaves the stone out where asphalt goes on beyond it.
- Woods on the grounds of ТРИНИТИ, ФИАН and ИЯИ follow the owner's correction (`scripts/generators/institute_woods.py`): what stands in 2025 stood in 2005 and 1985 too, with a wider edge each time. Places read as open on the photographs of 1984 and 2004–2007 (houses, yards, garden plots, ponds) stay open.

## 2026-12-25 Finished houses, lean data, haze and sharpness

- The build runs the same `HouseRow` generator that the browser has and writes its result by parts of the city (`scripts/houses/build.mjs`, `src/world/house-pack.ts`). There is one description of a house, not two: the generator stays in the game for an edited map, for a missing file and for development. Places are whole 1/4096 m.
- Paint is not written down as pixels but as the name of its maker and what the maker was told (`maker`, `recipeOf`, `madeBy` in `src/environment/materials.ts`). Canvas pictures stay sharp, and the files hold geometry only. A new function that makes a material for houses must be wrapped in `maker`, otherwise the build stops with "No recipe".
- Corners of many houses share one buffer of the graphics card. Thousands of small buffers took 1.5 s of the start.
- The walk begins when 250 m stand (`NEAR`). The haze starts there and moves back only as far as the city behind it is ready (`src/world/sight.ts`), so nothing pops up in plain view.
- Sharpness gives way only when that helps: each step is tried and taken back if frames did not get at least 5 % shorter (`src/environment/resolution.ts`). On a machine held up by the processor the picture stays sharp.
- The game loads the city without notes and lists of sources (`scripts/city/lean.mjs`); they come with the first question about a house. `public/data/world.json` stays whole and published for the atlas and for anyone who reuses the data. The lean file carries the checksum of the whole, which ties ground, houses and comments to one version.
- Originals of the pictures live in `assets/`; the site gets WebP made by `scripts/assets/compress-pictures.mjs`.

## 2026-12-25 Light of the hour on city materials

- Materials made during a step of building work are collected by their number right after that step. Babylon's `onNewMaterialAddedObservable` fires in a later task, after the material may have been drawn and when nobody knows who made it. The night light, the skipped readiness checks and the clean-up of a year all hang on this list.
- A window keeps its place in the order of going dark: walls with a painted atlas by atlas cell, authored openings by the cell that the house number gives them, merged glass (private houses, models from photographs) by whole texture repeats added to `u` (`src/buildings/window-ranks.ts`). Repeats do not change the picture and cost no vertex channel, mesh or draw call.
- The share of lit windows is one curve for the whole town (`windowActivity`). It is a plausible routine, not a record.

## 2026-12-24 The city by sectors, and what a frame costs

- The city no longer stands in memory as a whole. The build resolves the ground of each year once and writes it by 288 m squares; the browser keeps the squares within the drawing distance (500 m), builds the next ones a few milliseconds a frame and drops those left behind. Anything that needs the whole city (layout of cars, lamps, trees) is computed in the build and stored in `plan.bin`.
- On the reference machine (Iris Plus 655) a frame is limited by vertices, not by pixels and hardly by draw calls. With one triangle left in every mesh the graphics card needs 2.6 ms instead of 21; with six times fewer pixels it still needs 17. So corners are shared wherever shape, colour and direction agree: lawn (in the build), roads and kerbs (while a sector is assembled), cars and distant crowns.
- Draw calls limit the script instead. Small batches of a sector are therefore not cut up for culling, and details thinner than a pixel there (kerbs, road paint, fence posts) are hidden by the sector beyond 230 m.
- Nothing in a sector may take longer than one frame: tall houses, roofs, roads and lawns are separate steps.
- Overhead wires are not drawn. Pylons stay only in woods and fields.
- The northern border of the map follows the back walls of the garage cooperatives «Витязь» (Комсомольский проезд, 5А) and «Десна» (304), as the owner asked. «Изумрудный» is outside.

## 2026-12-25 Edits of the map in a browser never undo the finished city

- The page itself no longer lays out ground, in any case. That takes minutes for the city, and a page that calculates cannot draw or answer. One forgotten outline in the map editor did this to every start of the owner's browser.
- The stamp of the finished files is compared with the edits that were published, not with those of the visitor. A visitor's edits are laid over the finished city: `scopeOf` names the squares and places they change, `nearby` cuts the data to what stands within 60 m of them, and `patch-worker.ts` runs the code of the build on that. Without an edit the result is the same to the last bit, and a test keeps it so.
- No start and no change of year waits for a draft. In a slowed-down background window a worker for one outline took nine seconds beside the loading. `GroundLoader.get` gives the finished year at once, `complete` adds the edits later, and `World.amend` exchanges only the units that touch the changed places.
- A missing file means a new version of the site or no connection. Both are said openly; the game does not try to replace the build.
- The bar may lead the finished work by about a third and creeps beyond that: a bar near its end promises that the wait is over. Strip and figure are both handed to the browser for ten seconds ahead, so that they agree even while the page is busy.

## 2026-12-26 The VR page

- `/vr/` is a second page over the same city, not a second city. What loads the map, builds the scene, lights it and changes the year is shared by both pages (`src/app/`, `World`, `GroundLoader`). `src/vr/` holds only what a headset needs instead of the page and the figure. Whatever changes on the map reaches both with the same publication.
- Babylon's ready-made XR experience, its teleportation and its GUI are not used. They would bring about as much code as the whole VR page and rules of their own for walls and floors; ours asks the same `CollisionWorld` and `heightAt` as the ordinary walk.
- The visitor's room moves through the city, never the head. Its offset is always computed from the first reference space, so that small steps do not add up to an error.
- Both eyes are drawn in one pass only with `OCULUS_multiview` (Quest) and uniform buffers. The plain `OVR_multiview2` has no smoothing, and wires and window frames would flicker; without uniform buffers (Babylon switches them off in some browsers) the right eye gets no matrix and stays empty. All others draw two passes with smoothing. `?one` and `?two` force the choice for tests.
- Sky, rain and lamp halos are placed with the matrix of each eye. Before, they were stretched over the screen, which only works for one.
- While the year changes, a curtain hides the city, because a picture that lags behind the head makes people sick. The headset goes on drawing the curtain, the sign and the hands.
- The view distance follows the measured frame rate between 160 m and the chosen distance. It was made for headsets nobody here could try.

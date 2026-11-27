# Work queue

## Completed in the current checkpoint

- [x] Preserve playable character, collisions, independent mouse orbit and safe temporal relocation.
- [x] Set walking to 4.5 m/s and running to 7 m/s; keep Walk and Run as distinct gaits.
- [x] Make A/D turn camera and player together, retaining rear view.
- [x] Reconstruct surviving OSM geometry at 2025-12-31, preserving original input and limitations.
- [x] Add real FABDEM elevation, retained SRTM comparison, metre scale and explicit smoothing/apron modelling metadata.
- [x] Match collision grounding to rendered terrain triangles; remove false extra foundation window rows.
- [x] Add dated 1985/2005 woodland interpretations and 2025 OSM woodland with clearings.
- [x] Require period evidence for roads/footways; remove invented automatic sidewalks and unsupported historic paths.
- [x] Review both sides of houses 6/8/10/12 in panorama references and licensed views of 14.
- [x] Separate clear ceilings, floor pitch, plinth and rooftop; derive total heights from profiles.
- [x] Give 10/12 two exterior doors, distinct west/east porches, round opening at 10, plain wing at 12, stairs and ramps.
- [x] Improve west 12 civic stairs/canopy/pylon; house 14 gables and balcony sides; panel vestibules and balcony grouping.
- [x] Add 46 inferred photographic trees with explicit 2025 limits.
- [x] Correct the requested two northern low service volumes near 12; additionally model the important Vel pavilion and visible ventilation detail.
- [x] Integrate nine credited CC BY 3.0 photographic references into the independent atlas.
- [x] Fix observed thin-facade self-shadow artifacts and capture facade/utility visual checks.
- [x] Finish 44-check browser/performance rerun and five inspector/source smoke checks; regenerate reports, validate deterministic data/closed GeoJSON rings, update verification state and commit the coherent checkpoint.

## Evidence gaps and later fidelity work

- [ ] Verify remaining hidden utility elevations and historic finishes; 2025 visible door/vent/window/roof details now modelled. Dimensions and TP-501/CTP-50 assignments remain inferred.
- [ ] Acquire address-specific sections/measurements for the five houses; current total heights, slab pitch, plinth, canopy/stair metrics and hidden bays are estimates.
- [ ] Establish precise 1985/2005 finishes and entrance configurations, and 2025 survival/position of trees inferred from pre-2013 photos.
- [ ] Resolve completion-date conflicts for 6/8/14 using original municipal records, not snippets.
- [ ] Establish construction stages of towers 10/12 in 1985; current snapshots omit them without claiming empty sites.
- [ ] Identify original USGS 1984 aerial scene and quantify georeferencing error. Keep publisher date and one-year road uncertainty explicit.
- [ ] Obtain permitted detailed 2005 aerial/plan evidence to locate courtyard and forest pedestrian routes. Google mosaic is linked only; Landsat does not resolve individual footpaths.
- [ ] Locate the 2014 landscaped forest-square footprint before placing its paths/props historically.
- [ ] Replace coarse DEM conditioning with survey-grade ground levels if available; establish historic earthworks independently.
- [ ] Improve foliage/canopy silhouettes, vehicles, fences, intersections and civilian realism from evidence; authored start/stop/turn clips remain open.
- [ ] Obtain local recognizability review; exact reconstruction has not been established.
- [ ] Connect a supplied GitHub destination and enable Pages only if requested. Keep localhost:5173 running; no hosted deployment currently exists.

## Streetscape checkpoint additions

- [x] Correct house 14 entrances to the west and corroborate with 2025 panorama.
- [x] Add 15 separately dated entrance approaches plus frontage/utility access, with uncertainty notes.
- [x] Distinguish pedestrian/vehicle/cycle/dirt surfaces and expanded-map legend; render observed curbs and raised sidewalks with shared physical grounding.
- [x] Add observed bin, benches, fence/exercise detail and eight additional northern grove trees; improve 2025 northern utility elevations.
- [x] Increase forest candidates threefold while retaining dated masks and road/path exclusions; reduce crown triangle cost.
- [x] Inspect user-suggested Timelapse 1985/2005 for woodland and building presence; record what cannot be resolved. Check Wayback capture date separately from its 2025 release.
- [x] Add original synthetic wall material with complete prompt/provenance; preserve geometric floor counts and authored windows.
- [ ] Survey exact curb gaps/lowered crossings, path edge heights, complete exercise/playground perimeter and remaining courtyard props; present estimates as estimates.
- [ ] Locate detailed, permitted 1985/2005 building/path evidence. Timelapse cannot resolve individual entrances and narrow tracks; no exact old routes or new completion dates established from it.
- [ ] Replace synthetic facade interpretation with reusable, rectified address-specific photo materials if genuinely licensed dated source photography is obtained. Current house models are not exact photographic replicas.

- [x] Pass 32 unit tests, production build, 44 acceptance checks, six focused streetscape checks and deterministic data regeneration. Record final isolated 45.7–48.5 FPS on Iris Plus 655; retain density while reducing forest crown tessellation.

# October / Central / Sirenevy expansion

Reviewed through2026-11-28. The playable extension ends at the actual separate October/Yubileynaya and Central/Yubileynaya intersections, following the diagonal Yubileynaya boundary. Original Solnechnaya coverage remains. New footprints/roads come from a separate official OSM extract and way/node/relation histories at2025-12-31, followed by scope clipping and manual corrections. Mapping timestamps are never construction dates. Discovery2026-only objects are not silently inserted into2025. Deleted/unmapped2025 features remain missing.

## Buildings: facts and limits

The model has133 structures,40 added by this expansion. All133 have height/window audit rows. The more specific expansion audit covers new footprints plus revised baseline objects and explicitly distinguishes readable partial references, operator counts, occluded buildings and generic context. This is **not a completed all-side photographic survey**.

23 primary management passports were parsed with full addresses to prevent address/record mismatches. They establish reported year, storey count and staircase sections for listed buildings, not metre heights or historical finishes. Sirenevy15 reports17 total levels; the model uses16 occupied plus an estimated technical level. Central30's13 total likewise does not automatically mean13 apartment floors. October3A/3B operator records give17 levels and completion2005/2004; corresponding model maximum51.65m remains inferred. Standard residential floor pitches2.7/2.8/2.9m are estimates, separate from clear ceilings, plinth/roof and rooftop structures.

Examples of corrected volume logic:

- Bookshop=**Sirenevy2**, not7. The original *Architecture of the USSR*3/1985 sheet reports design1981, construction1983–1984. Low brick library/gallery/bookshop ensemble, largely blank upper wall, storefront glazing, circle aperture, stair/bridge and raised courts replace generic residential details. The original included a double-height gallery, so two storeys need not imply a5.6m building.
- **Detskiy Mir Sirenevy7**: sources disagree1986/1987; store a range, omit from1985. The1988 journal caption is indexed, but exact caption-sheet visual verification remains open.
- **Glinka school October12**: primary institution history gives construction2004 and opening1Oct2008.2005 is a schematic construction footprint (exact stage unknown);2025 has low entrance wings, canopy and a higher circular volume. Hidden roof planes/wing heights remain approximate.
- **Fire station Physical3**:2025 panorama shows seven garage bays, a four-storey side wing and a narrow drill tower. Separate4.4/12.4/17m estimated volumes replace the unsupported uniform five-storey block. Overall height is the tower maximum, not a uniform floor profile.
- **Central14/16/14A**: operator nine-storey brick counts replace generic context assumptions. **Central18** is12-storey, **20/22**16-storey, **12A**5-storey. Trees block many full elevations. Counts are stronger evidence than unseen silhouette guesses.
- **Sirenevy4 is a kindergarten**. A Dom uchyonykh institution's1968 founding date does not date this footprint. New unknown-age utility buildings and partially unreadable clinic/kindergarten volumes remain provisional2025 context.

Photographic surface colors, individual window/door totals, rear elevations and exact series-specific entrance details of the new blocks are incomplete. The west curved glazed hall at the plaza is still simplified. The new adult clinic October5A appears as an obstructed construction skeleton in a2025 view but its later-mapped completed footprint/stage is not reconstructed; mapping after2025 is not evidence of physical absence. No proprietary panorama textures are packaged.

## Paths, plaza and eras

The printed2002 town plan and TrV671 dated2Aug2005 support October/Central/Yubileynaya corridors and the Sirenevy pedestrian axis. They do not resolve every lateral path or door approach. Routes use surviving alignments with estimated historical widths; modern cycleways/curbs are not copied backward. The1985 southern plaza/boulevard ensemble is supported by the original journal; uncertain northern completion is withheld. The pedestrian axis is not a car street.

Plaza layers use original authored procedural paving:1985 metre slabs,2005 worn slabs,2025 red/gray pavers. Four estimated14cm terrace risers are separate architecture, not terrain height exaggeration. Stair treads and physics use the same heights; the elevated bridge is only a ground candidate when approached from its stairs, retaining a passage below. Old planter survival/locations in2005 remain inferred. Unbuilt architect-planned colonnades/pergolas were not added.

Globe fountain and MNS monument are dated after2007 renewal and appear only2025. The current square fountain is modelled only2025. A2007 interview mentions repairing an existing large fountain, so its omission in2005 is **unknown older geometry, not evidence of absence**. No exact2005 square-fountain shape was invented.

## Terrain and woodland

The existing FABDEM crop covers the extension. Its~30m bare-earth source is interpolated at10m and smoothed with the existing100m Gaussian. Horizontal/vertical scales both1. Original elevations remain unchanged. Panoramas show gentle street grades; major visible rises are steps/retaining planters/terraces, represented separately.

Five additional inferred building pads at the art school, child clinic, small October utility, Yubileynaya5 and Central12A remove coarse-data tilt under foundations. Previously conditioned footprint spans were0.67–1.46m; new corner spans are0–0.005m. This is modelling, **not surveyed grading or evidence of identical historic terrain**. Full source/model spans and conditioning metadata are in expansion-terrain-review.json/public/data/elevation.json. Public square natural ground varies about0.4m across its footprint; terrace steps add their own explicit height.

Conservative northern woodland regions were reviewed against the publisher-dated1984 image and regenerated from retained clear Landsat1985/2005 crops. Exact1984 USGS scene/date validation remains open. Deterministic new forest candidates extend the old area without reducing its sampling density. Road/footway clearance remains2.4m, plus active building/public-space exclusions.2025 canopy has more trees because mapped forest in the newly included east/north area is substantial. Individual photo trees are2025-only inferred placements; no claim of identifying each historical tree.

## Reproducibility / references

- `data/project.json`: separate requested coverage and terrain assumptions.
- `data/raw/osm/expansion-*.{osm,json}`: immutable discovery/version inputs and provenance.
- `data/overrides/expansion.json`: post-collection corrections, public spaces and historical choices.
- `data/processed/evidence/expansion-review.json`: exact panorama points, displayed years, obstruction notes and chronology links.
- `data/processed/evidence/expansion-housing-passports.json`: primary-address facts only.
- `reports/expansion_building_audit.csv`: per-building coverage and conditioned ground span.
- `scripts/collectors/osm_expansion.py`, `scripts/geospatial/scope.py`, `scripts/generators/expansion_audit.py`: resumable collection, scope clipping and audit.

OSM data is ODbL1.0; FABDEM derivatives CC BY-NC-SA4.0; Landsat public domain. Archival/panorama pages are linked reference material, not redistributed source images. Rendered model materials/meshes are original illustrative interpretations. Source links remain in the atlas and source inventory.

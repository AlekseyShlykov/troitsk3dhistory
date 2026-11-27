# Asset licenses

## Player source
Quaternius, **Man**, https://poly.pizza/m/HMnuH5geEG, published 2021-08-24.
Specific asset page explicitly lists **Public Domain (CC0)**; inspected 2026-11-27.
Original GLB: https://static.poly.pizza/3746be88-6799-4817-929b-6bc067c47caa.glb
Local original: assets/characters/player/man-source.glb. Includes one skin and 11 authored skeletal animations including Idle, Walk, Run. The integrated adaptation is public/assets/characters/civilian.glb: 31 bones, 10,500 triangles, 3 clips, smoothed civilian sweatshirt/trousers. Rebuild with scripts/character-processing/prepare.py. No Far Space soldier assets reused.

Original source SHA-256: `dad8fa3ca2bc7760892f9ff47f544941179e50acb2aa772cf9f035154a37fc58`.

## Geographical data
© OpenStreetMap contributors, **ODbL 1.0**, https://www.openstreetmap.org/copyright.
Retain attribution in game and dashboard. Raw extracts, query metadata, and derived GeoJSON remain in data/.

## Original procedural work
Facade textures, environment geometry, interface, and synthesized audio are original project work. No proprietary street-view textures or restricted historical photographs are redistributed.

## Elevation
Mapzen Terrain Tiles, N55E037 Skadi HGT: https://registry.opendata.aws/terrain-tiles/. Underlying local data: USGS SRTM, public domain. Credit: SRTM data courtesy of the U.S. Geological Survey; Mapzen. Attribution/format documentation: https://github.com/tilezen/joerd/blob/master/docs/attribution.md and docs/formats.md. Download source hash and local crop metadata retained in data/processed/geography/elevation.json. Original source resolution about 30 m, EGM96 metres; retained comparison-crop 20 m resampling does not add detail.

## Historical land-cover evidence
USGS Landsat Collection 2 surface-reflectance and QA crops: 1985-06-01, 2005-05-23. Public-domain USGS data accessed through Microsoft Planetary Computer. Exact scene IDs, asset URLs, original affine transforms and band values are in data/processed/evidence/landsat-*-crop.json. No SAS tokens retained. Interpreted woodland masks have approximate boundaries.

## Reference-only imagery
1984 aerial viewed on etomesto.com; georeferencing credit: https://etomesto.com/map-moskva_troitsk-sputnik/?x=37.2921&y=55.4686. Public terms section 3.3: research reference with source credit. No source raster or viewer screenshot packaged. USGS original scene ID still unknown.

Yandex 2025 panorama viewpoints were inspected in the public interface. No panorama tiles, extracted textures, photographic assets or photogrammetric reconstruction packaged. References and observations: data/processed/evidence/panorama-observations.json. Original procedural models remain estimates, not a claim of measured exact facades.

## Runtime bare-earth terrain
FABDEM V1-2, Neal, J.; Hawker, L.; Uhe, P.; Paulo, L.; Sosa, J.; Savage, J.; Sampson, C. University of Bristol, published 17 January 2023. DOI: https://doi.org/10.5523/bris.s5hqmjcdj8yo2ibzi9b4ew3sn. Primary metadata/license: https://research-information.bris.ac.uk/en/datasets/fabdem-v1-2/. **CC BY-NC-SA 4.0**; this noncommercial crop/resampling is shared under the same data license. Code and unrelated assets do not become FABDEM data.

Based on Copernicus GLO-30 (2011–2015 acquisition), provider removes forest and building height biases. Orthometric metres, EGM2008; nominal 30 m source, 20 m retained source crop sampling; 10 m runtime interpolation after 100 m smoothing and approximate building aprons (source preserved, scales 1:1). No inference runs locally. Only one 21 MB compressed member was read from the 1.9 GB regional bundle via HTTP Range. Local crop and source TIFF SHA-256: data/processed/geography/elevation-fabdem.json. SRTM comparison remains data/processed/geography/elevation.json.

## Photographic references

Nine photographs by **Artem Svetlov / Svetlov Artem**, via Wikimedia Commons and Panoramio, **CC BY 3.0** (https://creativecommons.org/licenses/by/3.0/). Original source links, hashes, photographer and date uncertainty are listed in `data/processed/evidence/photographs.json`. Licensed 1280 px reference copies in `public/assets/references/` are unaltered and credited beside each photograph in the atlas. Publication by 2013-12-03 is not a verified capture date. Original 3D interpretations of the western civic entrance, green-roof pavilion and ventilation enclosure are approximate.

PastVu: public displayed previews were viewed for research only. Community metadata is retained with source links; no preview/original pixels are included. No authorization or protected-original downloads were used.

## Additional open footprint

Overture 2026-11-18.0, Microsoft ML Buildings, ODbL 1.0: one western pavilion footprint. Small-bbox response and provenance in `data/raw/overture/`. Model adaptation and approximate photo matching are documented in overrides. This current footprint is not a 2025 survey.

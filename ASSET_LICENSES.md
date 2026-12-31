# Asset licenses

The author's code uses the standard **MIT License** (see LICENSE).
The independently licensed assets/data below retain their original terms;
the code license does not replace them.

## PO-2 fence

**Fence PO-2**, **Pryp**, [source](https://sketchfab.com/3d-models/fence-po-2-9e2deba226e243ad9079a11e805300d0), **CC BY 4.0**.
Source GLB: `assets/fences/pryp-fence-po2.glb`. Baked transforms, resized panel
geometry, extracted base-colour texture and terrain instancing retain CC BY 4.0;
the code license does not replace these terms. Full modifications and source hash:
`public/assets/fences/ATTRIBUTION.txt`. Imported by the preceding parallel work,
preserved during the December 10 integration.

The two original reference downloads in `reports/` are included with their
embedded Sketchfab credits intact. Neither is fetched by the game.

- [Fence PO-2](https://sketchfab.com/3d-models/fence-po-2-9e2deba226e243ad9079a11e805300d0)
  by [Pryp](https://sketchfab.com/Pryp), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  `reports/fence_po-2.glb` is byte-identical to `assets/fences/pryp-fence-po2.glb`.
- [PO-2 Сoncrete Fence](https://sketchfab.com/3d-models/po-2-oncrete-fence-0c90c91809a44284b81147d5aab1cc2b)
  by [Sozdatel](https://sketchfab.com/sabd48929), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  `reports/po-2_oncrete_fence.glb` is an unmodified alternative reference.

## Player source
Quaternius, **Man**, https://poly.pizza/m/HMnuH5geEG, published 2021-08-24.
Specific asset page explicitly lists **Public Domain (CC0)**; inspected 2026-11-27.
Original GLB: https://static.poly.pizza/3746be88-6799-4817-929b-6bc067c47caa.glb
Local original: assets/characters/player/man-source.glb. Includes one skin and 11 authored skeletal animations including Idle, Walk, Run. The integrated adaptation is public/assets/characters/civilian.glb: 31 bones, 13,908 triangles, 3 clips. The 2026-12-15 adaptation uses a single skin with vertex colours and an embedded procedural textile, a checked shirt, denim, trainers and layered hair. Rebuild from the CC0 source in Blender 4.5 with scripts/character-processing/prepare.py and its local tailor.py module. No Far Space soldier assets reused.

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

The [photo reference index](reports/photo-references-2026-12-28.csv) also credits six photographs of Shkolnaya Street by **Roman Balabin** taken on 29 April 2019. Wikimedia Commons files 6302, 6310, 6317, 6322, 6330 and 6334 in the “Troitsk, Moscow 2019” series are licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The index links to each file page. The separate open archive contains unaltered copies.

PastVu public previews were viewed for research only. The repository and open archive contain linked community metadata. Images remain with the rights holders. No protected-original downloads were used.

## Additional open footprint

Overture 2026-11-18.0, Microsoft ML Buildings, ODbL 1.0: one western pavilion footprint. Small-bbox response and provenance in `data/raw/overture/`. Model adaptation and approximate photo matching are documented in overrides. This current footprint is not a 2025 survey.

## Additional 2025 streetscape sources

Esri World Imagery Wayback release **2025-12-18**: local capture **2024-09-17**, WorldView-2 / Vantor, 0.5 m source resolution, stated 5 m horizontal accuracy. Metadata and release identifiers in `data/processed/evidence/wayback-2025-*.json`. Manual feature interpretation in the public ArcGIS Wayback application is permitted by [Esri World Imagery Uses Permitted, section 3](https://www.arcgis.com/sharing/rest/content/items/8e90a00a0a6845a49262e0b756f57a10/data). No imagery tiles, exports or screenshots are distributed. Roof parallax and occlusion prevent precise ground tracing under the buildings. Vector changes remain inferred.

Google Earth Timelapse annual mosaics, **CC BY 4.0**: credit **Google Earth Timelapse (Google, Landsat, Copernicus)**. [Official dataset and license](https://developers.google.com/earth-engine/datasets/catalog/projects_ee-earth-timelapse_assets_annual). 1985/2005 were viewed as a broad woodland/urban-pattern comparison; no pixels are packaged. This open dataset is separate from the restricted high-resolution Google Earth historical mosaic mentioned elsewhere. See `data/processed/evidence/timelapse-review.json`.

## Generated material

`assets/materials/weathered-panel-v1.png` (on the site: `public/assets/materials/weathered-panel-v1.webp`, 512 px): original synthetic painted-concrete albedo generated for this project using OpenAI image generation. No third-party photograph or proprietary panorama pixels were input. Prompt, hash, generation mode and visual inspection in `reports/material-generation.json`. Material appearance is illustrative; it is not a historical surface record or a photograph transferred onto the five buildings. Authored windows, panel seams, floor intervals and geometry remain separate.

## Bicycle, comments and additional map references

Bicycle frame, wheels, pedals, procedural riding pose and hockey enclosure geometry are original project code; no new third-party model or panorama pixels are included. The rider continues to use the credited CC0 Quaternius civilian asset.

The rink footprint is derived from © OpenStreetMap contributors, way 116967649, ODbL 1.0. Raw API extract is retained separately at `data/raw/osm/hockey-current.osm`; the 2023 OSM edit timestamp is not a construction date. Public 2025 Yandex views and the local newspaper listing from 2024 supply reference observations only.

The printed **«Троицку — 25! 1977–2002»** schematic town plan is viewed through the [local map catalogue](https://xn----ftbnafed0afniox8a.xn--p1ai/wiki/436/). No source raster is distributed. Major street topology is interpreted as approximate 2005 evidence, with explicit three-year continuity uncertainty; this source cannot locate individual footpaths. Reference URL/hash and observations: `data/processed/evidence/town-plan-2002-review.json`.


2026-11-27 October-block update: `data/raw/osm/okt-school-relation.json` retains the official OSM API source URL and ODbL-1.0 for relation2611805 / split outer ways44104648 and194002210. Public2025 Yandex panorama references and the nearest2024-09-17 Wayback imagery were viewed only; no pixels are packaged. Gray aggregate end-wall, brick, painted and corrugated shop surfaces are original deterministic Canvas2D code in `src/environment/materials.ts`. New play equipment and commercial/entrance geometry are original simplified meshes. Observations and uncertainty: `data/processed/evidence/october-panorama-review.json`.


## Ground materials, archive catalogue and latest entrances

`assets/materials/asphalt-v1.jpg`, `curb-v1.jpg`, `paving-v1.jpg`, `grass-v1.jpg` (on the site: WebP copies of the same names in `public/assets/materials/`, made by `scripts/assets/compress-pictures.mjs`): original synthetic1024px albedos generated with built-in OpenAI image_gen/imagegen skill, no source photographs supplied. Native sips JPEG85 conversion; complete prompts/hashes/inspection at reports/ground-material-generation.json. Metric UVs, curb joints and lighter sidewalk wash are authored. Clouds, glass shelters, service doors/wing walls, wooden2005 boards and grading geometry are original code.

OSM platform source nodes: data/raw/osm/bus-platforms.json, © OpenStreetMap contributors, ODbL1.0. Current coordinates are cross-checked against2025 references; edit dates are not construction dates. Contemporary/historical photo links and individual usage limits are retained in photo-archives.json. © cdexsw/Panoramio photographs are reference-only, with no pixels redistributed. Museum/Telegram/newspaper collections are linked, not copied into assets.

MNIITEP2011 standard-solutions catalogue, printed45/PDF39, II-57 section: reference copy https://tipdoma.com/wp-content/uploads/MNIITEP.pdf. Original labelled GUP MNIITEP drawing/photo reviewed only; no scan redistributed. Generic section interpretation does not verify every address elevation. Additional Yandex views supply service-door/staircase-window observations only. Wayback public tile layer13192 was viewed when the app renderer failed; source image dates/terms and canopy/parallax limits remain unchanged.

## Yubileynaya expansion / bookshop square (2026-11-28)

- Additional official OSM discovery extract and2025 surviving way/node/relation versions: `data/raw/osm/expansion-current.osm`, `expansion-2025.json`; ©OpenStreetMap contributors, [ODbL1.0](https://www.openstreetmap.org/copyright). Raw discovery area intentionally exceeds playable scope; runtime clipping/overrides are separate. Version dates are mapping history, not building dates.
- Primary management passports (UKTGS/Tallion) and Glinka school history: reference factual year/count/address extraction only, no page photos or full text packaged. Exact URLs in `expansion-housing-passports.json` and `sources.json`.
- Original *Architecture of the USSR*3/1985 bookshop plan/photo,1988 DetskiyMir journal, architect Lotov interview and2Aug2005 TrV671: reference viewing and linked factual interpretation only. [Bookshop sheet](https://ktogorod.ru/knizhnik), [architect](https://ktogorod.ru/view-lotov), [TrV671](https://trv.trovant.ru/arhiv/671/trv-671.pdf). No copyrighted scans included; metre geometry/old finishes remain inferred.
-2024/2025 Yandex panorama observations: references only, no panorama tiles/textures, screenshots or photogrammetry distributed. Exact points/displayed years/occlusions in `expansion-review.json`. Modeled brick surfaces, paving, circle screen, stairs, civic subvolumes and monuments are original simplified geometry/materials, not photographic scans.
- Extended terrain/woodland reuse the existing attributed FABDEM CC BY-NC-SA4.0 and Landsat public-domain source crops. Apron corrections and conservative woodland masks are uncertain derivatives, retaining sources and deterministic parameters. No restricted Google Earth imagery used for geometry.

## 2025 Yubileynaya/plaza interpretation

Additional official OSM raw/selected versions are ODbL1.0; source URLs/selected cutoff remain in `data/raw/osm/`. Eighteen Yandex2025 views and the bath operator facade photograph were viewed as research references; no source pixels are included. The arched transoms, bowed glazing/barrel roof, school wings, wire patterns and cladding are original code geometry/Canvas2D materials. Models, unmeasured metrics and hidden faces remain inferred. Details: `data/processed/evidence/yubileynaya-review.json` and `reports/yubileynaya_evidence.md`.

## Visitor photo references

Visitor uploads and frozen game views are stored separately in the local/shared SQLite database, not bundled as project assets or copied into Git. A visitor-selected era is not independently verified chronology, nor does upload assign an open license. Treat each submitted photo and its source note separately before any redistribution or texture integration. Current collection displays submitted references with their paired game views; code does not automatically apply them to the reconstruction.

## PT Sans interface font

PT Sans Regular, Bold, Italic and Bold Italic by ParaType, ©2009–2010 ParaType Ltd, SIL Open Font License1.1. Unmodified TTFs and OFL.txt are included in public/assets/fonts. Official Google Fonts source pinned to8b3f056a2e9e6099dbc5d2dbb6c8209662178525; URLs, byte counts and SHA256 in data/raw/pt-sans-source.json. Served locally, no external font request.

## PastVu historical comparison

Public map metadata and links only; photographs remain at PastVu with their respective authors/archives. No PastVu image pixels are distributed. Discovery index is not a set of verified observations; see reports/pastvu_review.md and data/processed/evidence/pastvu-review.json for individually viewed cards and date uncertainty.

## II-57 building model — imported 2026-12-02

[II-57](https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6) by **Alexander Motoonoff (@motoonoff)**, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The owner supplied `ii-57.glb`; embedded author, source and license match preserved official API metadata. Original byte-identical archive: `assets/buildings/ii57/source.glb`, SHA256 `de377534b238122dffc11f8b0d5383107633e03dd6062881eb7f4d6baa6bec5f`.

Adapted geometry in `public/assets/buildings/ii57/ii57-{3,5}sections-12floors.json` retains **CC BY 4.0**, separately from the project code license. Changes: remove one source storey (13 regular window rows become12), clip source porches, remove node transforms, remap/recenter/scale coordinates, prepare3/5 sections with mirrored module repetition, add per-window UVs. Runtime fits mapped footprints, existing2.8m floor pitch and per-address total profiles, aligns staircase bays to authored entrances, substitutes authored concrete/window/roof materials, extends the below-datum foundation to sloping ground and retains address-specific porches. Source has no texture images; no panorama pixels were added. These are inferred architectural adaptations, not verified metric replicas or historical finishes.

The2025 model is reused in all selected eras where the house is present, by owner request (2026-12-02); period finishes are not established. Used for Solnechnaya2/4/6/8/14, October Avenue2/8/10, Central18/30 and Sirenevy Boulevard13 (all11 reviewed twelve-storey houses). Central30 uses two offset3-section blocks with an original-footprint connector; redundant October8/10 contour vertices are retained in geography. Runtime trims internal source roof overhangs at the Central30 join. Houses10/12 are a different16-storey series and retain their existing models. In-game help, building inspectors, README, NOTICE and accompanying [ATTRIBUTION.txt](assets/buildings/ii57/ATTRIBUTION.txt) credit the author/source/license and modifications. No author endorsement is implied. Other [model candidates](reports/open_house_models_review.md) remain unimported.

### Sixteen-storey candidates — not imported

Update2026-12-02: the owner rejected the Randonavt visual analogue. The game now uses its existing authored October4 tower as the shared basis; the earlier candidate ranking below is historical research, not a pending import decision.

[16 floor appartment building](https://sketchfab.com/3d-models/16-floor-appartment-building-44039b48f78a428eb6973dca12cab970) and [Panel building KT-serie](https://sketchfab.com/3d-models/panel-building-kt-serie-31aedfea3a434d0185b01119c259ec67), both by **Randonavt**, report **CC BY4.0** in preserved official metadata. The first was the preferred reviewed visual analogue before the owner rejected it; neither is an evidenced К7/16 address replica. No binary acquired, no textures/preview pixels redistributed, no use in the current game. Official download endpoints returned401 without login. Creator/source/license/modification credits must accompany any later adapted asset. [Research and other rejected candidates](reports/tower_series_models.md).

## Soviet Panel Building — imported2026-12-02

[Soviet Panel Building](https://sketchfab.com/3d-models/soviet-panel-building-54501c691e25441ca2894f3c15227a1b) by **input_render.png** (https://sketchfab.com/input_render.png), [CC BY4.0](https://creativecommons.org/licenses/by/4.0/). Official API metadata and embedded GLB attribution agree. Owner-supplied original preserved byte-identically at `assets/buildings/low-panel/source.glb`; SHA256 `67f79fdf3c3a482ef635aa260fd9ea278c05f5abcee8f7aa017fdfed72c41877`.

Derived geometry in `public/assets/buildings/low-panel/five-floors.json` and the two extracted JPEG material atlases (`assets/buildings/low-panel/material-*.jpg`, on the site as WebP) retain **CC BY4.0**, separately from the project code license. Changes: recompress the atlases to WebP; bake node transforms; normalize/recenter coordinates; clip source porch projections; repeat two-entry blocks into four sections; remove internal duplicate gables; fit original address footprints, floor profiles and staircase positions; tint surfaces; extend foundations below datum and retain authored walkable entrances. Five source rows stay five; no panorama pixels added. The source does not establish exact local series, facade/balcony counts or historic finishes.

The2025 model is reused in all selected eras where the house is present, by owner request (2026-12-02); period finishes are not established. Used for **Спортивная7/9**, supported as panel residential blocks by operator cards. Brick houses, schools, civic/retail buildings and unidentified three/four-storey volumes are not assigned this residential analogue. Both shipped ATTRIBUTION files, README, NOTICE, help and building inspectors credit source/author/license and changes. No endorsement implied.


## Woodland/park recheck — 2026-12-02

The georeferenced research crop `data/processed/evidence/sentinel-2025-crop.json` contains modified **Copernicus Sentinel data (2025)**, acquired2025-06-02, scene `S2B_MSIL2A_20250602T084559_R107_T37UCB_20250602T110726`, distributed through the public Planetary Computer catalog. RGB/NIR bands10m; scene classification20m resampled nearest. BOA offsets/quantification were checked against original product metadata. [Mission/data access](https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2). Original unsigned STAC metadata is retained at `data/raw/satellite/2025-sentinel-item.json`; no temporary access signatures are stored.

The comparison figure `reports/tree-cover-review.png` combines USGS public-domain Landsat1985/2005, modified Copernicus Sentinel2025 and © OpenStreetMap contributors (ODbL1.0) outlines. New interpreted canopy geography in `data/processed/geography/tree-cover-review.json` and derived runtime/GeoJSON retains the project's ODbL geographical attribution; clipping/review envelopes and uncertainty are recorded separately. It is not a cadastral forest survey or proof of historical park designation. No restricted archive, Google or Yandex image pixels were added.

2026-12-07 period/surface review: Yandex2010/2025 public panoramas were viewed as references only; source URLs and observed years are retained in `data/processed/evidence/era-panorama-review.json`. No source pixels were copied into the shipped facade textures. Dated colour tints and generic surface fills are original interpretations;2010-to2005 reuse is explicitly inferred. Existing model authors/licenses remain unchanged. New interpreted geographic alignments retain the project's geographical attribution and uncertainty notes.


## Automobiles — 2026-12-07

**MadMedicSoft / madmedicsoft**: [Pack of extremly low poly soviet vehicles in pixel art style](https://opengameart.org/content/pack-of-extremly-low-poly-soviet-vehicles-in-pixel-art-style), CC0 1.0. Original OBJ/MTL and credits retained in assets/vehicles/madmedicsoft; four original VAZ classic PNGs shipped. **Kenney**, [Car Kit3.1](https://kenney.nl/assets/car-kit), CC0 1.0: sedan, hatchback-sports, suv, van OBJ/MTL and original License.txt retained in assets/vehicles/kenney. Original colormap shipped; acquired from Kenney's OpenGameArt publication after the primary CDN returned403. Archive URLs/SHA256: assets/vehicles/sources.json.

`prepare-vehicles.py` deterministically triangulates OBJ faces, fits inferred metric dimensions, recentres at ground and converts winding. Derived shared geometry (`public/assets/vehicles/models.json`) and original textures retain CC0, separately from the project code license. No reference panorama pixels used. Names of vehicle types are descriptive; no endorsement claimed. Full optional attribution ships at public/assets/vehicles/ATTRIBUTION.txt and appears in game help. Vehicle counts, locations and anonymous modern/2005 analogues are artistic approximations, not measured historical traffic.

The curb/garden review retains public Yandex URLs and observations only; no restricted panorama/satellite pixels enter the repository. OSM parking way1139282787 retains ODbL geographical attribution. Profiles, garden placement and old through-path reuse are marked inferred/owner convention.

2026-12-10 Pushkovykh facade pass: 58 public Yandex reference sectors (2025/2018/2012), metadata/links only in `data/processed/evidence/pushkovykh-facades-2026-12-10.json`. No panorama pixels, tiles or extracted textures are redistributed. Red-brick/cream townhouses, shaped pediments, garage gates and social-centre cladding/glazing are original procedural geometry/materials. Original manual6/8 geography correction and a small access envelope are explicitly inferred, with OSM-derived geography retaining its existing ODbL attribution. Reference images remain in ignored local caches.

## Иконка карты

`public/troitsk.svg` — упрощённый векторный рисунок по изображению герба Троицка, предоставленному владельцем проекта 22 декабря 2026 года для иконки сайта. Исходный растр в репозиторий не добавлен. Условия дальнейшего использования городской символики отдельно не проверялись.

## Музыка на радио

44 записи группы **«Унганга»** в [public/audio/radio](public/audio/radio/), список в [playlist.json](public/audio/radio/playlist.json). Прислал [4elovekpulya](https://github.com/4elovekpulya) 31 декабря 2026 года в [запросе № 3](https://github.com/AlekseyShlykov/troitsk3dhistory/pull/3). По словам приславшего, это собственные записи, другие авторы и исполнители согласны, и записи можно использовать в проекте и проектах на его основе на [условиях для вкладов](README.md#как-дополнить-карту). Других подтверждений прав у проекта нет. При использовании указывайте группу «Унганга».

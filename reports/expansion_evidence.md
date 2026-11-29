# October / Central / Sirenevy expansion

Reviewed through2026-11-28. The first extension reached the separate October/Yubileynaya and Central/Yubileynaya intersections. The current scope additionally includes the NE/left frontage, baths, stadium, formerSchool1 and Sportivnaya3/5; see yubileynaya_evidence.md. Original Solnechnaya coverage remains. New footprints/roads come from a separate official OSM extract and way/node/relation histories at2025-12-31, followed by scope clipping and manual corrections. Mapping timestamps are never construction dates. Discovery2026-only objects are not silently inserted into2025. Deleted/unmapped2025 features remain missing.

## Buildings: facts and limits

The first checkpoint had133 structures (40 added). The current model has151, including18 additional frontage structures; all have height/window audit rows. The more specific expansion audit covers new footprints plus revised baseline objects and explicitly distinguishes readable partial references, operator counts, occluded buildings and generic context. This is **not a completed all-side photographic survey**.

23 primary management passports were parsed with full addresses to prevent address/record mismatches. They establish reported year, storey count and staircase sections for listed buildings, not metre heights or historical finishes. Sirenevy15 reports17 total levels; the model uses16 occupied plus an estimated technical level. Central30's13 total likewise does not automatically mean13 apartment floors. October3A/3B operator records give17 levels and completion2005/2004; corresponding model maximum51.65m remains inferred. Standard residential floor pitches2.7/2.8/2.9m are estimates, separate from clear ceilings, plinth/roof and rooftop structures.

Examples of corrected volume logic:

- Bookshop=**Sirenevy2**, not7. The original *Architecture of the USSR*3/1985 sheet reports design1981, construction1983–1984. Low brick library/gallery/bookshop ensemble, largely blank upper wall, storefront glazing, circle aperture, stair/bridge and raised courts replace generic residential details. The original included a double-height gallery, so two storeys need not imply a5.6m building.
- **Detskiy Mir Sirenevy7**: sources disagree1986/1987; store a range, omit from1985. The1988 journal caption is indexed, but exact caption-sheet visual verification remains open.
- **Glinka school October12**: primary institution history gives construction2004 and opening1Oct2008.By explicit user presentation correction2026-11-28 the whole footprint/construction placeholder is omitted in2005. The primary2004/2008 dates remain preserved, so omission is not a historical claim that construction had not begun.2025 has low entrance wings, canopy and a higher circular volume. Hidden roof planes/wing heights remain approximate.
- **Fire station Physical3**:2025 panorama shows seven garage bays, a four-storey side wing and a narrow drill tower. Separate4.4/12.4/17m estimated volumes replace the unsupported uniform five-storey block. Overall height is the tower maximum, not a uniform floor profile.
- **Central14/16/14A**: operator nine-storey brick counts replace generic context assumptions. **Central18** is12-storey, **20/22**16-storey, **12A**5-storey. Trees block many full elevations. Counts are stronger evidence than unseen silhouette guesses.
- **Sirenevy4 is a kindergarten**. A Dom uchyonykh institution's1968 founding date does not date this footprint. New unknown-age utility buildings and partially unreadable clinic/kindergarten volumes remain provisional2025 context.

Photographic surface colors, individual window/door totals, rear elevations and exact series-specific entrance details of the new blocks are incomplete. The south bowed glazed hall is now separately modelled at Sirenevy1A (258625152); the northern library41902204 is a low ordinary brick volume. Curvature/height and hidden rear remain estimates. The new adult clinic October5A now has a full four-level2025 construction frame supported by dated reports. Its2026-mapped contour is only an inferred plan guide, never a recovered2025 outline. Commissioning/operation inAugust2026 are separate; no finished2026 facade is backdated. Exact summer infill, site perimeter and dimensions remain unresolved; see clinic_construction_review.md. No proprietary panorama textures are packaged.

## Paths, plaza and eras

The printed2002 town plan and TrV671 dated2Aug2005 support October/Central/Yubileynaya corridors and the Sirenevy pedestrian axis. They do not resolve every lateral path or door approach. Routes use surviving alignments with estimated historical widths; modern cycleways/curbs are not copied backward. The1985 southern plaza/boulevard ensemble is supported by the original journal; uncertain northern completion is withheld. The pedestrian axis is not a car street.

Plaza layers use original authored procedural paving:1985 metre slabs,2005 worn slabs,2025 red/gray pavers. Four estimated14cm terrace risers are separate architecture, not terrain height exaggeration. Stair treads and physics use the same heights; the elevated bridge is only a ground candidate when approached from its stairs, retaining a passage below. Old planter survival/locations in2005 remain inferred. Unbuilt architect-planned colonnades/pergolas were not added.

Globe fountain and MNS monument are dated after2007 renewal and appear only2025. The current square fountain is modelled only2025. A2007 interview mentions repairing an existing large fountain, so its omission in2005 is **unknown older geometry, not evidence of absence**. No exact2005 square-fountain shape was invented.

## Terrain and woodland

The existing FABDEM crop covers the extension. Its~30m bare-earth source is interpolated at10m and smoothed with the 50m Gaussian (reduced from100m after user review). Horizontal/vertical scales both1. Original elevations remain unchanged. Panoramas show gentle street grades; major visible rises are steps/retaining planters/terraces, represented separately.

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

## Последующее уточнение —28.11.2026

Новая геометрия Юбилейной, стадиона, бани и отдельный просмотр зданий площади: [yubileynaya_evidence.md](yubileynaya_evidence.md). Школа Глинки полностью исключена из2005 по указанию пользователя.

PastVu: [8 отдельно просмотренных ракурсов](pastvu_review.md);758 карточек сохранены только как поисковый индекс. Школа№1 показана в1985/2005 с кирпичным старым видом. Баня в2005 — вывод о сохранности здания после фото1999–2000. Старый стадион — грунтовое поле без современной дорожки, высоких сеток и прожекторов; точная старая граница поля не установлена. Фото с Солнечной10, датированное1984–1985, противоречит паспортному вводу1986: вопрос стадии в1985 остаётся открытым.

Подъезды: [аудит151 объектов](entrance_audit.csv). Явные входы есть у25 из54 жилых зданий;14 домов в этом проходе дополнительно сверены по номерным меткам Яндекса. Их позиции одинаковы во всех эпохах присутствия дома по сообщению пользователя. У11 двенадцатиэтажек общий тип тамбура, а ступени и пандусы различаются по месту. Проверка всех скрытых входов ещё не завершена.

Рельеф: радиус сглаживания100→50м, исходный FABDEM сохранён, масштабы высот и расстояний1:1. Более подробные естественные уклоны следуют исходной сетке. Геодезическая точность не установлена; параметры площадок и отдельных земляных работ остаются интерпретацией.

Согласование покрытий, стволов и маршрутов: [surface_review.md](surface_review.md). Сохранение и применение пользовательских фото: [docs/photos.md](../docs/photos.md).

### Последующее уточнение подъездов и дат

[Новый обзор первичных источников](entrance_source_review.md):13 входов у Юбилейной4, Спортивной9 и Школьной9/11/13 привязаны к исходным узлам OSM; число лестничных клеток совпало с паспортами УК. Общий результат —30 из54 жилых домов с явными координатами входов. Их нумерация и крыльца требуют дальнейшей визуальной проверки.

Семь паспортов подтверждают ввод домов Юбилейная4, Спортивная7/9, Центральная10 и Школьная9/11/13 в1966–1968. Они возвращены в1985/2005, инвентарь86/96/151; современные отделка и дорожки отдельно ограничены2025. Текущие контуры в старых эпохах остаются приближением. Противоречие7/8 подъездов у Центральной10 сохранено. В текущем сеансе новые панорамы Яндекса не были доступны; эти уточнения не названы панорамной проверкой.

### Следующий проход по служебным зданиям

[Отдельный обзор](service_buildings_review.md): исправлены высота и форма подстанции55, проходной ИСАНа и новой приходской школы. Подстанция2018 года и школьный корпус2019 года убраны из1985/2005; количество зданий по эпохам теперь84/94/151. Осталось37 объектов с условной этажностью. Входы жилых домов остаются30/54; скрытые фасады и точные размеры перечислены как нерешённые вопросы.

### Проверка состава исторических зданий — 29.11.2026

[Новый обзор](historical_buildings_review.md) и [аудит всех152 записей](building_chronology_audit.csv) отменяют автоматический перенос недатированных современных контуров в прошлое. Осталось33/45/152 здания в1985/2005/2025. Скрыты51/49 неподтверждённых объектов; это не доказательство их реального отсутствия. Больница РАН датирована1995 по свидетельству участницы строительства и отдельному справочнику. Отдельные исторические наблюдения сохраняют школу№1, книжно-библиотечный ансамбль, бани и южный зал в поддержанных эпохах. Современные контуры и материалы сохранены; точные старые пристройки и непроверенные корпуса остаются задачей для дальнейшего исследования.

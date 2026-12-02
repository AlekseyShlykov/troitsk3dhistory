# Twelve-storey model coverage —2026-12-02

The adapted [II-57 model by Alexander Motoonoff (@motoonoff)](https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6), CC BY4.0, now covers all11 reviewed twelve-storey panel buildings in the runtime map, **2025 only**. This extends the [initial five-house integration](ii57_integration.md). No additional third-party binary or source photograph was imported.

| Address | Model placement | Evidence/limits |
| --- | --- | --- |
| Solnechnaya2/4/8/14 | One3-section shell each; existing placements retained | Previous address-series review; inferred metric fit. |
| Solnechnaya6 | One5-section shell; existing placement retained | Previous address-series review; inferred metric fit. |
| October Avenue2 | One3-section shell | [Domdata](https://domdata.ru/dom/6716974) reports II-57/12floors/3entries; [address forum](https://www.zdanija.ru/forum/topic-12388-troitsk_oktyabrskiy_prsp_2.html) identifies А/12. Secondary evidence, not a technical-passport verification. |
| October Avenue8 | One3-section shell; extra collinear outline point retained in geography | [Flatinfo indexed record](https://flatinfo.ru/h_info1.asp?hid=99280) reports А/12/3entries; [forum index](https://www.zdanija.ru/forum/forum34__page__prune_day__100__sort_by__Z-A__sort_key__last_post__topicfilter__all__st__33270.html) corroborates. Source1978 conflicts with preferred operator1977; chronology unchanged. |
| October Avenue10 | One3-section shell; extra collinear outline point retained | [Address forum index](https://www.zdanija.ru/forum/forum34__page__prune_day__100__sort_by__Z-A__sort_key__last_post__topicfilter__all__st__33240.html) identifies А/12. Secondary inference. |
| Central18 | One3-section shell | Existing facade/entrance panel interpretation reused. [Municipal inventory](https://base.garant.ru/70664346/f7ee959fd36b5699076b35abf4f52c5c/) calls it an individual project and does not establish II-57. Series metadata remains unknown; this model fit is explicitly inferred. |
| Central30 | Two offset3-section shells and a narrow connector; all6entrances retained | [Flatinfo indexed record](https://flatinfo.ru/h_info1.asp?hid=164956) identifies А/12 and6entries. Existing eight-point geographic outline supplies both blocks and connector. |
| Sirenevy Boulevard13 | One3-section shell | [Address listing](https://realty.yandex.ru/offer/7940633241579131286/) reports II-57/12floors/3entries. А/12/metric fit inferred from existing section interpretation. |

Sources were inspected as indexed address text; this checkpoint does **not** claim a new complete panorama survey or bypass of Flatinfo's access limitations. Existing address-specific panorama/entrance observations are reused. Independent all-side elevations, individual balcony enclosures, measured dimensions and historical finishes remain incomplete. Floor count alone does not select an imported model: an explicit reviewed binding and complete section/entrance mapping are required.

## Geometry and retained behavior

Bindings remain separate in `data/overrides/solnechnaya-models.json`. Each block names the original footprint indexes and its existing entrance edge. Source stair bays align to the recorded fractions; source corners fit the original façade endpoints. Five-point October8/10 outlines need no geographic simplification. Central30 has two3-section blocks with original offset front/rear faces; a3.80m² connector fills the remaining outline at their junction. Internal source overhangs are clamped to the block end planes, avoiding overlapping roof strips at that junction. Roof and outer connector normals are checked for either contour winding.

All38 recorded exterior entrances remain; their vestibules, service doors, steps, ramps, raised approaches and road/curb network retain their authored geometry. The imported shell suppresses duplicate procedural wall/window/balcony/roof layers, while retaining address-level ground details. The whole original footprint remains authoritative for collision. Per-address floor profiles, total height and source ground datum are preserved. `buildingModels.sections` reports the total sections for each building:6 at Central30,5 at Solnechnaya6,3 elsewhere.

Only six `modelAsset` fields were added to building records. Other building fields and geography/roads/environment/land are unchanged: [scope audit](citywide-ii57-data-scope.json).1985/2005 keep their previous models/visibility; modern finishes are not transferred to old eras.16-storey towers are unaffected. Missing optional source derivatives still select complete procedural fallback models. The author/source/license and adaptation credits remain in README, ASSET_LICENSES, NOTICE, shipped attribution and the in-game help/inspectors.

Machine-readable address review: `data/processed/evidence/citywide-ii57-review.json`. Validation/performance results are recorded below.

## Validation and measured performance

115 Vitest tests,4 API tests,6 deterministic source-derivative checks, production build and deterministic world regeneration pass. Browser results:45 full regression checks,86 all-house checks, plus15 targeted checks of Central30. All38 entrances remain grounded/free; historical inventories33/45/152, repeated resources and missing-asset fallback pass. Walking4.5m/s, running7m/s, A/D rear-camera turns, camera obstruction and safe year relocation pass. Localhost5173 returns the updated11 bindings. Source/deployed attribution files are identical; every binding resolves its evidence IDs.

The initial all-house QA used a vertex-average normal to select views. At concave Central30 entrance-0 this pointed to the opposite facade. A separate four-view run uses polygon winding and records requested/actual positions; it supersedes the four Central30 samples and confirms the entrance side and offset junction. All24 facade screenshots were visually reviewed using the contact sheet and corrected Central30 entrance view. No new runtime change was needed.

Native Chrome158.0.8127.89,1440×900, medium/shadows/vegetation.6 onIntel(R) Core(TM) i5-8259U CPU @ 2.30GHz/8GiB/IrisPlus655 (ANGLE Metal). All-house standing samples after1.8s settling,3s wall count: **11.4–32.8 FPS**, readiness12089ms, generation8899ms, inventory4323747 triangles. Corrected Central30 follow-up: **26.2–34.8 FPS** over four views. IDE/user browser remained open; GPU/OS contention varies. These are local samples, not performance guarantees. Raw reports and runtime hashes: [validation](citywide-ii57-validation.json). Screenshots remain local/ignored under reports/screenshots/.

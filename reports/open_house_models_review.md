# Open building model review

Reviewed 2026-12-02. **One third-party building source imported and adapted.** The owner supplied the attributed II-57 GLB; adapted geometry now appears at Solnechnaya2/4/6/8/14 in2025. Exact architectural fidelity and a suitable К7/16 asset remain pending.

| Candidate | Authorship and rights | Decision |
| --- | --- | --- |
| [II-57](https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6) | Alexander Motoonoff (@motoonoff); official API reports [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), downloadable, 6,639 reported faces | Owner supplied GLB; embedded credits match official metadata. Adapted12-floor3/5-section geometry used2025 only. Official API face count6,639 differs from measured13,470 indexed triangles; no duplicate source triangles found. |
| [II-57-A/12](https://steamcommunity.com/sharedfiles/filedetails/?id=2565605145) | arthaix; description identifies Troitsk and glazed/open balconies | No explicit external-game redistribution permission/license established; not imported. |
| [Kharkiv concrete panel housing Series II-57](https://sketchfab.com/3d-models/kharkiv-concrete-panel-housing-series-ii-57-b3b139c81d1a494bae67a72c6353f247) | yngarch; official search says downloadable=false, license=null | No open license; nine-floor Kharkiv competition model does not establish Troitsk twelve-floor geometry. Not imported. |
| [Soviet houses 515/II68/II18](https://sketchfab.com/3d-models/soviet-houses-515-ii-68-ii-18-3e6229c74ea0402ca7165978ade5b19e) | Tim Samedov (@citizensnip); page says Buy Royalty Free | Open license not verified; II-68 differs from preferred К7/16. Not imported. |
| [Kirovogradskaya 28k1](https://embed-3dwarehouse-classic.sketchup.com/model/b6fe534ba0e5d4aec51e3c7624eda29a/) | SoXiE; description identifies II57A | Redistribution/license not reviewed. Not imported. |

The Motoonoff preview was visually reviewed by the lead agent: a three-section slab with three doors and repeated windows. The generic II-57 title does not verify the exact А/12 modification, rear facade/balcony pattern or metric alignment. No preview pixels are retained in the repository. The public [official API metadata](https://api.sketchfab.com/v3/models/f05c7cf6e11247eeb4809880a93426e6) is retained under `data/raw/models/` with source URL, access date and SHA256 manifest. This is metadata, not a downloaded model archive.

Exact public Sketchfab searches for K7/16 and К7/16 with downloadable=true returned zero results; II57 and II57A also returned zero, and II-57 yielded the sole relevant Motoonoff candidate. These limited searches do not establish that no suitable assets exist elsewhere. Flatinfo browser access confirmed SmartCaptcha; no successful series-map review or bypass is claimed.

The source has13 regular window rows, corrected to12 by removing an internal storey with triangle clipping. Five sections at6 alternate reflected central modules; other selected houses use3sections. Runtime preserves mapped footprints,2.8m floor pitch/36m total profiles, existing entrance positions/approaches and replaces plain source materials with authored surfaces. The source porches are clipped; source staircase-window centres provide the alignment proxy. Historical1985/2005 shells are unchanged. Original hashes, rights, algorithm and limitations: [source audit](ii57-source-audit.json), [preparation](ii57-preparation.json), [integration review](ii57_integration.md), [credits](../assets/buildings/ii57/ATTRIBUTION.txt).

Pending: individually matched elevations, metric dimensions and balcony enclosure finishes, plus a suitable openly licensed К7/16 asset for10/12. Machine-readable findings: `data/processed/evidence/open-house-model-review.json`.

Follow-up for10/12: a series-matched [K7/16 Building Series by arthaix](https://steamcommunity.com/sharedfiles/filedetails/?id=2626310476) was located, but external-game/public-repository permission remains unestablished. It has not been downloaded or integrated. The [tower review](k716_model_review.md) records this candidate, rejected alternatives and the exact remaining integration work. Existing shells stay in place.

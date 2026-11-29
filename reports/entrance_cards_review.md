# Public entrance-card review — 2026-11-29

Reviewed all24 previously unresolved residential address groups using the public Yandex map.22 groups yielded76 individually inspected card points. Authored coordinate coverage is now52/54 residential buildings; this is **location coverage**, not a completed all-side facade/porch survey.

Source records: `data/raw/entrance-markers-2026-11-29.json`. Each point retains its public card URL and displayed coordinates. `scripts/generators/entrance_markers.py` aligns those points to independent OSM walls; `data/processed/evidence/entrance-card-review.json` retains the0.03–8.57m discrepancies. Two corner choices are explicitly overridden in `data/overrides/entrance-marker-alignment.json`. Source coordinates are not overwritten by alignment. No map/panorama pixels are packaged.

The new doors use shallow neutral frames and a provisional generic shallow hood. A map icon does not establish the actual canopy, steps, landings, refuse doors or ramps; these assemblies remain unverified. All-period position continuity follows the user's statement, separately from modern observation, and only applies when the building exists in that snapshot. Modern finishes are not backdated.

## Important exceptions

- Troitsky1 has two **grouped** public points labelled1,2 and3,4. These are retained as two points, not four overlapping door meshes. Shared vestibule/individual door arrangements remain unresolved.
- October1k1 has one **unnumbered** northeast arrow. No number plate is generated. It is not a claim to have found every residential or business door.
- Central10 has eight individually read numbered map cards, but its primary passport contains contradictory7/8 staircase sections. That source conflict remains; exterior doors are not automatically equivalent to staircase sections.
- Fizicheskaya14 door2 lies beyond an OSM corner; the chosen inner cross-wall leaves0.86m corner clearance. The source/footprint discrepancy remains unresolved. October1k1 has a similar explicitly recorded notch alignment.
- Sirenevy15's western entrance projection differs by8.57m from the OSM wall, likely involving an omitted porch/wing; its exact footprint needs a panorama/plan review.
- Sportivnaya5 has six unnumbered exterior arrows in the current map. Sportivnaya3 yielded no individually numbered card. The2025 renovation blocks' correspondence with the legacy source contours is uncertain. Both addresses were reviewed, but no guessed points or numbers were added. Absence of a card does not mean absence of a door.

## Primary records read in the same pass

The full official Moscow repair-programme PDFs report Solnechnaya6/8 as1976 and14 as1977. The preferred values stay unchanged; confidence is upgraded from search snippets to the full primary rows. Alternative secondary years remain documented. Exact occupancy months are unknown. The crawler's robots refusal was respected; the official public document text was read through the web viewer instead. See `data/raw/municipal-years-2026-11-29.json` for row/page identifiers.

Seven full Akademservice operator passports report construction2014. For Fizicheskaya10/12/14 they explicitly distinguish6 above-ground levels plus basement, with5-level wings in specified axes, and three staircase sections. Their maximum above-ground count stays6; basement is not rendered as an extra full storey. Exact5-level wing polygons still need plans/panoramas. Troitsky4/5/6/7 have ambiguous total-level wording, so their current above-ground counts are not changed solely from those totals. URLs/hashes and selected facts: `data/raw/aks-passports-2026-11-29.json`.

The original1988 architecture journal, PDFpage11/printed9, has now been **visually** inspected. Its DetskiyMir caption states design1983/construction1987. Low brick volumes and paired roof lights are visible. The independent local1986 date remains in conflict: no date range is collapsed. Exact photograph capture date and metric roof geometry are unknown. No journal pixels are redistributed. Review: `data/processed/evidence/detskiy-mir-1988-review.json`.

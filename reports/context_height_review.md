# Context building height review

A complete **92-row inventory**, with attributed storeys, model heights, confidence and source URLs, is generated at `reports/height_audit.csv`. It is an audit of model data, not a claim that all 92 elevations are photographically verified. **35 floor counts still use procedural fallbacks** and require readable, address-specific reference evidence.

This checkpoint corrects **18 over-tall context structures**:

- Thirteen garage-row footprints west of Cherenkova: the generic five-floor / 15.35 m fallback becomes one floor / an estimated 3.2 m, with garage doors. The 2025 street panorama sees the garage group behind the separate two-floor commercial frontage. Inner rows and rear sides remain obscured; individual heights and door spacing are inferred.
- Centralnaya 30A: five-floor fallback becomes a one-floor / estimated 4.1 m pale service volume with plain utility walls. The 2025 rink approach panorama clearly shows a flat roof and high glass-block windows. Exact window replication remains incomplete.
- Sirenevy 7: two orange-brick storeys, estimated 7.3 m, observed at 37.295562,55.469639 facing east. The adjacent residential tower is a separate building.
- Sirenevy 9 kindergarten: two-floor / estimated 7.2 m working profile instead of five floors. Mature trees obscure the elevations in available 2025 views; this floor count is inferred and still needs a clearer view or a measured passport.
- One kiosk and one hut: the semantic default becomes one floor / 3.95 m. These two corrections are procedural, not photographic measurements.

Known floor counts and the separately defined 6/8/10/12/14 profiles are preserved. Metre scale, terrain and all movement/camera behavior are retained. Remaining unnamed buildings, the Fizicheskaya campus interior and the small Solnechnaya 1 structure still need reliable all-side inspection; no guessed completion dates were added.

Sources and exact public panorama points: `data/processed/evidence/panorama-observations.json`, source IDs `context-panorama-2025`, `hockey-map-panorama-2025`. No proprietary panorama images or textures are distributed.

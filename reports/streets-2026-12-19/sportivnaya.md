# Спортивная улица — три эпохи (1985 / 2005 / 2025)

Работа 2026-12-18/19. Coordinates are game-local metres, ±5–15 m unless stated. Evidence ids `sp-*` are defined in `findings.json` (URLs inside). Yandex/PastVu pixels were viewed only in the scratch cache, never copied into the repo.

## 0. Special investigation: «странный забор» у Спортивной 7 / Центральной 10

**Verdict: this was the construction hoarding of the Moscow-renovation site for the demolished Спортивная 1, 3 and 5. It was not a fence of Спортивная 11. It did not exist in 2005, and it was gone by July 2025. Remove it from every era.**

| Fact | Evidence |
|---|---|
| OSM way 1328159688 (`barrier=fence`, no other tags) has a single version, made on 2024-10-25 by *literan* in changeset 158339539 («по заметкам + попутное»). | sp-osm-fence-1328159688, sp-osm-cs-158339539 |
| The way is the `outer` member of relation 18209439 (`landuse=construction`). Way 1328159687 closes the ring from [870,561] to [893,587]. The same way also serves as an outer edge of the `landuse=residential` relation 18209440. | sp-osm-rel-18209439 |
| The same changeset deletes Спортивная 1 (way 137447154), turns 3 and 5 (44104681/44104660) into `was:building`, and deletes the yard footways 144335100 and 144310876 and the driveway 137960418. The editor was mapping the demolition and construction site. | sp-osm-cs-158339539 |
| On Esri Wayback (release 2023-02, before demolition), the polygon encloses exactly the old 1, 3 and 5 plots. | sp-wb-2023-02 |
| Yandex, Jan 2024: a white panel hoarding about 2 m high with teal/green and red stripes and «Всё о реновации» branding runs along this line. Inside are two «Вертикаль» tower cranes and foundations. Blue-and-white site cabins stand between 11 and 7, and a flagged site gate is on the south side. | sp-y24-796-506, sp-y24-825-540, sp-y24-792-616 |
| Yandex, July 2025: no hoarding and no fence anywhere on the line. Seen instead: an open yard, a playground, an outdoor gym, parking lots and a red/white boom barrier at the yard entry, about [788–793, 606–611]. | sp-y25-795-504, sp-y25-812-523, sp-y25-790-619, sp-y25-728-623, sp-y25-827-540, sp-y25-843-557 |
| Спортивная 11 never had a fence of its own. None appears in the 1998 and 2000 photos of the music school porch, in 2012, in Jan 2024 or in 2025. | sp-pv-2503886, sp-pv-1560883, sp-y12-803-673, sp-y24-792-616, sp-y25-790-619 |
| Timeline: residents of 1/3/5 were to move to Физическая 22 in early 2022, and No. 1 was fully vacated by July 2022. Demolition took place in 2022–2023; the site was cleared with cranes up by Jan 2024. Construction was completed on 13 Apr 2025: 2 buildings, 240 flats. Residents of 6, 8, Пионерская 7 and Лесная 5 moved in during June–July 2025. | sp-news-renovation-2021, sp-news-sport1-2022, sp-news-complete-2025, sp-news-move-2025 |

**Why the game shows it.** `scripts/generators/school_fences.py`, rule 2, takes OSM `barrier=fence` ways within 30 m of any `building=school`. Спортивная 11 (КТЦ) is tagged `building=school`, so the rule picked up this construction-site ring and gave it the 2005–2025 range of building 11.

**Fix:**
1. Remove `school-fence-osm-way-137447155-0` from 2005 and from 2025.
2. Make the generator skip barrier ways that belong to `landuse=construction` relations, or add `osm-way-137447155` to `SKIP`.
3. Show no fence around 11 in any era.
4. In 2025, use a boom-barrier object at the yard entry instead.

The hoarding geometry is kept in `findings.json` with `eras: []` as a record only; it belongs to 2023 – spring 2025, which is not a game era.

## 1. Houses

| House | 1985 | 2005 | 2025 |
|---|---|---|---|
| **1** (OSM 137447154; 1963, 1-447С-7, 4 floors, 48 flats; **missing in game**) | Complete. Grey-buff silicate brick with red-brick cornice and accents, low pitched roof with chimneys, open steel balconies. *Inferred* (sp-pv-780411 shows the same house under construction in 1962–63; sp-pv-662500). | Complete, same look, a few balconies glazed. *Inferred* from 2012 proxy (sp-y12-863-616, sp-y12-832-646). | **Absent.** Vacated July 2022, demolished 2022–23; the plot is now parking plus the west end of new 3. *Verified.* |
| **3 old** (1-515 panel, 1966) | Complete; white/light-grey panel, 5 floors, flat roof. *Inferred.* No photo of its own was found. | Complete. *Inferred* (Wayback roof view only). | Absent. *Verified* (sp-y24-796-506). |
| **5 old** (1-515, 1967) | As old 3. | As old 3. | Absent. |
| **3 new / 5 new** | Absent. | Absent. | Complete: 11 floors. Beige stone-look tile alternates with dark-grey brick-tile bands, red-orange accent panels and vertical glazed strips (loggias). The ground floor is dark-brown brick with full-height shop glazing and level lobbies. No. 5 is L-shaped; its blank east end carries a «P» sign and an address plate. *Verified* (sp-y25-861-625, sp-y25-795-504, sp-y25-812-523, sp-y25-896-592). |
| **6, 8** (1963, 1-447С-7, 4 floors) | Complete; silicate brick with red cornice band, open balconies, rows of young trees in front. *Inferred* (sp-pv-662500, sp-pv-1571794). | Complete; mostly open balconies, some glazed. Proxy: sp-y12-863-616, sp-y12-803-673. | Complete; buff brick, balconies mostly glazed with beige/brown siding. Residents left in June–July 2025, and demolition is likely after 2025. *Verified* (sp-y25-861-625, sp-y21-846-637). |
| **7, 9** (1-515 panel, 1966/67) | Complete; white panel, open balconies. *Inferred.* | Complete. *Inferred.* | Complete; white panel, glazed balconies with beige/green siding, flat concrete entrance canopies, yellow gas pipe. *Verified* (sp-y25-728-623, sp-y25-697-651). |
| **11** (music school, later КТЦ) | **Complete** (game shows absent). One-storey rendered building with a hip roof; music school. *Inferred*: the music school left the wooden house when the museum opened there in 1978, and a hip-roof low building is visible in 1964–68 (sp-pv-1464796) and in 1985 (sp-pv-1571792). | Complete; render painted pink, peeling to grey (2000). Metal canopy on brackets, wooden door, concrete steps. *Verified* by the 2000 photo (sp-pv-1560883, sp-pv-2503886). Cream siding and a grey-blue metal hip roof appear only by 2012. | Complete; pink siding, mauve-brown metal-tile hip roof, framed gable canopy. *Verified.* |
| **13** (post office, now offices and shops) | **Complete** (game shows absent). Two-storey light brick building with large dark-framed glazing; the post office. *Inferred* (sp-pv-903707: «слева — почта», 1977–79). | Complete; pale buff brick, glazed ground floor with white frames, barred upper windows (2012 proxy). | Complete; brown brick, large shop windows, AC units. *Verified* (sp-y25-779-701). |
| **13А** kiosk | Absent: the plot lay inside the museum yard. | Unknown; it is the «Теремок» kiosk in 2012. | White siding, dark-brown metal-tile gable roof, red gable end. |
| **Wooden museum** (finnish house 1947/49; museum 1978 to about 2000; **missing in game**) | Complete, about 18×8 m, centred near [768,697] (±10 m). Board-clad walls painted **blue** (1982) with white carved window surrounds, a red-brick base and a grey corrugated asbestos-cement gable roof. The gable end faces east onto the asphalt square, and the lawn to the W/NW holds M.N. Lyalko's wooden sculptures. *Verified* (sp-pv-903707, sp-pv-1265541, sp-pv-1682448, sp-pv-1311943, sp-pv-844482, sp-pv-1779713). | Unknown. Pale blue-grey in 1995–2000; damaged by fire around 2000 and the museum moved; gone by May 2012. Suggested: absent, low confidence. | Absent. |

## 2. Environment by era

**1985**
- Спортивная is an asphalt residential street. Pavements about 2 m wide run along it, edged by low loose shrubs (sp-pv-1571794).
- Rows of young deciduous street trees (birch and lime, roughly 7–9 m) line both sides. In 1977 they were only a few metres tall (sp-pv-662500).
- Concrete lamp posts stand along the street.
- In front of the post office and the museum is an **open asphalt square** (sp-pv-903707). Behind the museum is the lawn with the sculpture yard.
- Inside the blocks, the yard driveways form a loop. One drive enters from Спортивная at [827,655], runs to [791,615], and continues [795,611]→[815,594]→[760,531] between old 3 and old 5. A branch [783,621]→[728,561] runs between 7 and old 5.
- Asphalt footways lead past old 1 and old 3 (OSM 2011–2024 history).

**2005** (proxies: 1995–2000 photos and 2012 panoramas)
- The same road network applies.
- Parking: an OSM parking lot by 13 at [783,694]–[801,679] and street-side parking in the Центральная 10 yard at [816–845, 538–569].
- A sandy playground with a metal slide sits south of the museum (1995–2000).
- The trees are now mature: Norway maple, ash-leaved maple, ash, horse chestnut, birch, plus a larch and spruces by old 1. Their canopy closes over the street.

**2025**
- The renovation site is open. Measured from the July 2025 panoramas, it contains:
  - a new asphalt parking lot between 11 and new 3, about [812–850, 598–636];
  - a parking strip along the NW face of new 5, on the line of the old 7/5 driveway;
  - a boom barrier at about [790,610];
  - a waste-container enclosure;
  - a playground with a rubber surface, swings and an outdoor gym, around [785–805, 505–522];
  - an arched-roof mesh bike/stroller shelter at about [807,531];
  - lawns, young saplings and benches along new 3.
- Outside the old site, all mature trees remain, including dense young-maple groves at the Ц10 ends.
- Cars park along the SW kerb of Спортивная.

## 3. Differences against the game (most important first)

1. **Fence `school-fence-osm-way-137447155-0`.** It is a 2023–25 construction hoarding wrongly tied to 11. **Remove it in 2005 and 2025**, and fix the generator (see §0).
2. **Former Спортивная 1 is missing in 1985 and 2005.** The OSM v5 outline is available: [[818.2,622.0],[825.9,630.4],[865.3,594.2],[857.7,585.8]], 4 floors, like 6/8. It is absent in 2025.
3. **Спортивная 11 is shown absent in 1985.** It should be complete (music school; inferred).
4. **Спортивная 13 is shown absent in 1985.** It should be complete (post office with large glazing; inferred from sp-pv-903707).
5. **The wooden museum and its sculpture yard are missing in 1985.** Add them at about [768,697] (blue boards, white surrounds, grey corrugated gable roof). 13А must not appear in 1985.
6. **The 1985/2005 yard roads of the old 3/5 block are missing.** Needed: [795,611]→[815,594]→[760,531] and [783,621]→[728,561], plus footways 144335100 and 144310876. Driveway 41817313 is missing in 1985.
7. **Parking is missing.** By 13 and in the Ц10 yard for 2005/2025; the new 2025 lots and the barrier; the 2025 playground and gym of the new complex (`findings.json` → parking, playgrounds).
8. **2025 greenery looks sparse.** world.json has only 20 individual 2025 trees in x690–910 / z490–720, against 151 in 2005 and 217 in 1985. Mature trees still stand outside the former site; check whether another 2025 greenery source covers this area. For 1985, the street rows are probably too tall at 10–13 m, given trees planted in the 1960s and photographed young in 1977; about 7–9 m is suggested.
9. **Small fixes:**
   - Narrow the demolition range of old 3/5 to 2022–2023.
   - For 11 in 2005, the 2000 photo shows pink render; the siding the game uses is a 2012 proxy.
   - Check that 6/8 have a low pitched roof with chimneys.

## 4. Photo counts (honest)

| Era | Count | What |
|---|---|---|
| 1985 | **10** | PastVu cards dated 1977–1990. Another 3 cards from the 1960s were used only as context. |
| 2005 | **12**, all proxies | 8 PastVu photos from 1995–2000 and 4 Yandex panorama cameras from May 2012. No photo dated 2001–2009 was found. |
| 2025 | **11** | Yandex cameras, July 2025. |
| Context, not counted | — | 3 Jan-2024 construction panoramas, 2 Oct-2021 panoramas, Esri Wayback 2023-02 and 2025-04. |

## 5. Unknowns

- **Old 3/5:** no own facade photo or yard photo exists before demolition. Balcony glazing and yard layout are inferred; the yard is known only from the OSM history and a Wayback roof view.
- **Exact demolition month of 1/3/5:** between July 2022 and January 2024.
- **Wooden museum:**
  - its exact footprint and orientation are estimated from 3 camera bearings (±10 m);
  - whether it still stood in 2005 is unknown.
- **Спортивная 11 in 1985:** its exact colour; that it was a music school by 1985 is inferred.
- **13 in 1985:** that the post office was building 13 is inferred from the photo position and caption.
- **2025 yard items:** positions are measured from panoramas only, ±8–10 m. None of them is mapped in OSM.
- **Спортивная 7 and 9:** not re-examined for 1985/2005 in this pass; the earlier review covers them.

# Fences and garages: ТРИНИТИ, ИЗМИРАН ЦКИТ (Юбилейная 7), School 5, ГСК-3

Prefix `fz-`. All lines are in game x/z, ±5–15 m. Full geometry, colours and evidence URLs are in `findings.json`. All imagery is for reference only and was not downloaded into the repo.

## 1. ТРИНИТИ concrete fence (OSM way 45855027, ул. Пушковых вл. 12)

OSM outline points 0–35 are listed in `findings.json`, built from `data/raw/osm/pushkovykh-2025.json`. **world.json has no ТРИНИТИ fence today**, even though `reports/oktyabrsky-2026-12-18.md` says it does.

| Side (OSM pts) | 1985 | 2005 | 2025 | Status | Evidence |
|---|---|---|---|---|---|
| W, Октябрьский пр. (22→23→24) | PO-2-type decorative panels, raw grey #c9c8bf, ~2.4 m | same, painted white #e4e4de | same, white, behind clipped hedge | 2005/2025 verified for 22→23; 1985 inferred from 1991 | fz-pv-974483 (1991), fz-pv-1554985 (1999–2000), fz-ya-2010-triniti-w, fz-ya-2025-triniti-w |
| NW/N (24→33), Зелёная/Садовая ends, Харитона | light panel fence near pt 28 (1979–80) | assumed same | assumed same | inferred | fz-pv-1226895; no panoramas exist there |
| NE corner (33→35) | – | – | – | inferred, unchecked | – |
| E, Калужское ш. (35→0→1) | unknown; PO-2 placeholder | **dark green metal bar panels** #2f4a3a, ~2.2 m, razor/barbed wire | same | 2005 (2010 proxy) and 2025 verified at one viewpoint | fz-ya-2010-triniti-e, fz-ya-2025-triniti-e |
| S, Пушковых (18→22) | plain smooth white rendered wall with coping, ~2.5 m, at Проходная №1 | hidden behind garages and parking | hidden | inferred | fz-pv-903706 (1976–79), fz-ya-2025-pushkovykh |
| Inner notch, Индустриальная (1→17) | – | – | – | inferred, unchecked | – |

- **Panel design (W side):**
  - a plain lower slab with faint vertical ribs, then a cornice, then an openwork band of round holes;
  - panels ~3.5–4 m long, with posts between them;
  - 3–4 strands of barbed wire on brackets on top (1999, 2010, 2025).
- **Street edge (2010/2025):** a slab sidewalk, a clipped hedge and young trees.
- **Gates:** Проходная №1 (927,1062), №2 (914,1383, vehicles), N3 (907,1606) and №4 (1747,2030). The fence lines leave 6–8 m gaps at N3, №4 and №1.
- **Recommendation:** model everything as PO-2 except the E side. The E side is metal bars in 2005 and 2025 and is not concrete.

## 2. ИЗМИРАН ЦКИТ (OSM 138973018)

**Address confirmed.** Yandex geocodes «Юбилейная улица, 7» to (432,613). That is the beige two-storey building `osm-way-44104675` inside ЦКИТ, which the panorama labels "7" (with "7с1" next to it).

| Side | 1985 | 2005 | 2025 | Status | Evidence |
|---|---|---|---|---|---|
| NE street side + SE corner (393.6,679.4)→(513.9,577.1)→(497.4,556.9) | no photo; keep PO-2 per owner statement | welded vertical round-bar panels, unpainted grey/galvanised #9a9c98, 2.0 m, round-pipe posts | same type painted **teal-green #2f8a6a**, ~2.0 m, ~3 m bays, square posts, top and bottom rails, ~4 m from the kerb | 2025 verified; 2005 inferred (2010 proxy); 1985 inferred | fz-ya-2025-ckit-1/2, fz-ya-2010-ckit |
| SE (garage side), S, W | PO-2 (owner) | not seen | not seen: no fence visible at the NW corner through undergrowth; dark green profiled sheet at the garage-lane entrance | inferred placeholder | fz-ya-2025-ckit-nw, fz-ya-2025-gsk |

- **Vehicle gate:** double-leaf, in the same bars, centred at about (435,644) and about 6 m wide (2010 and 2025).
- **What to change:** for 2005 and 2025, replace the street side of `po2-fence-138973018` with a `picket` fence. Keep PO-2 for 1985 only, because no photo exists for 1985.

## 3. School 5 fence (osm-relation-2611805, Октябрьский пр. 6)

| Era | Look | Status | Evidence |
|---|---|---|---|
| 1985 | Same construction as 2005, as the owner states: welded vertical round rods ~12–15 cm apart, top rail just below the rod tops, bottom rail ~15 cm above ground, square posts every ~2.5–3 m, **1.7 m**. Colour pale grey-green #9eab98 (the older coat visible in 1998–2000). | inferred (owner) | fz-pv-1079402, fz-pv-1572065 |
| 2005 | The same rod fence. In 2000 its sections were alternately pale grey-green and dark brown #3d332c; by 2012 it was near-black #2b2e2c, ~1.7–1.8 m, with a pedestrian gate and a row of limes outside. | verified (bracketed by the 2000 photo and the 2012 panorama) | fz-pv-1079402, fz-ya-2012-school5 |
| 2025 (for reference) | The black rod fence still runs along the field; a taller light grey panel or mesh fence stands at the SE corner. | verified | fz-ya-2025-school5 |

- **No photo from 1978 to 1991 shows a perimeter fence.** I viewed 6. The 1981 view of the W entrance shows none there, so keep the entrance gap. The 1978–80 photo shows only temporary wooden construction hoarding.
- **The owner's 1985 = 2005 statement is therefore not contradicted, but it is also not confirmed for 1985.**
- **Recommendation:** use the existing school fence line and its gaps for both eras, with style `picket` and height 1.7. If the owner wants the two eras literally identical, use one colour for both.

## 4. ГСК-3 garages between Юбилейная 5 and 7: two rows

| Row | 1985 | 2005 | 2025 | Status | Evidence |
|---|---|---|---|---|---|
| SE row = `osm-way-44104662` (existing) | complete: whitewashed render #e6e2d6, grey plinth #6b6b66, low mono-pitch/flat roof #5a5a55, blank SE rear wall with drain spouts, gates face NW | complete, graffiti | complete | 1985 verified; 2005 inferred (2012 proxy); 2025 verified | fz-etomesto-1984, fz-pv-810903/810904/693475/693474/1298722/1289801/1318450, fz-ya-2012-gsk, fz-sat-google |
| **NW row (new)** `[[408.1,428.2],[506.7,547.7],[501.7,551.8],[403.1,432.3]]` | complete: same build, gates face SE onto the lane | complete; a green sheet-metal box at the NE end (2012) | probably still there, mostly under tree canopy | **1985 verified** (1984 satellite shows two rows clearly); 2005/2025 inferred | fz-etomesto-1984, fz-ya-2012-gsk, fz-sat-google |

- **Geometry:**
  - lane 5.5 m, dirt, starting at the OSM row's NW edge;
  - NW row 6.5 m deep, about 155 m long, so about 44–45 boxes per row at ~3.4 m each;
  - both rows ~2.8 m high, so lower the existing row from 3.1 m;
  - the NW row's NE end may stop up to ~10 m short of the SE row's;
  - the NW row stays ~9 m clear of the ЦКИТ fence line.
- **Gates:**
  - mixed steel colours: green #3f6b45, grey #7d8082, brown #6b4a32;
  - S gate in 1988: double-leaf, solid lower half, bars above, 2.2 m, dark;
  - 2025: a green bar gate across the NE lane entrance at about (521.6,561.4).
- **Which row is older:** both rows are already on the 1984 image, so the evidence cannot say which is older. Treat them as the same age.
- **Also:** a ~2 m slab sidewalk along the SE wall (1985) and the lane polyline are given under `paths`.

## Photo counts (images actually viewed)

| Item | 1985 bucket (1976–91) | 2005 bucket (1995–2012; 2010/12 panoramas = proxy) | 2025 |
|---|---|---|---|
| ТРИНИТИ | 3 | 3 | 4 |
| ЦКИТ | 0 | 1 | 3 |
| School 5 | 6 (none shows a fence) | 8 | 1 |
| Garages | 9 (1984 satellite + 8 PastVu) | 1 | 3 (panorama + 2 satellite) |
| **Total** | **18** | **13** | **11** |

No item reaches 10 photos per era. These objects have little coverage on PastVu and in panoramas.

## Unknowns
- **ТРИНИТИ:**
  - N side (Харитона), Зелёная and Садовая ends, the notch around Индустриальная, and the NE corner: no panoramas and no photos;
  - the E side in 1985;
  - whether the S wall still exists behind the garages and parking on Пушковых;
  - the exact panel height (estimated 2.3–2.5 m).
- **ЦКИТ:** any 1985 evidence (PastVu 660139, 1975–85, was not viewed); the SE, S and W sides in all eras.
- **School 5:** the fence in 1985 (owner statement only); the 2005 colour (mixed in 2000, black in 2012).
- **Garages:**
  - the NW row's presence after 1984 (hidden by trees);
  - the exact box counts;
  - the NW row's depth and offset (±5–10 m, from the etomesto georeference);
  - whether the 2012 sheet-metal box replaced masonry boxes.

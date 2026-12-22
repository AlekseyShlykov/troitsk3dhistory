# Forest between мкр В and the old map: research report (2026-12-22)

All coordinates are game x/z. Accuracy is about ±20-30 m for features read off the 1984 and 2004-07 images, and about ±10-15 m for Esri 2024. The machine-readable results are in `findings.json`.

## Main findings

### Forest outline: the same in all three eras
- The old forest north of road 486394290 has the same outline on every image:
  - USGS 1984-10-03;
  - etomesto satellite 2004-07;
  - Esri WV02 2011-08-08;
  - Esri 2014;
  - Esri WV02/WV03 September 2024;
  - Yandex.
- This applies to the part west of the plots and garages of мкр В and south of the old field edge.
- The OSM relation 1639716 outline holds for 1985, 2005 and 2025. The zig-zag northern edge and the eastern edge against the plots match within the georeference error.
- Stand type: mature mixed forest.
  - Spruce and pine dominate, with birch and aspen.
  - Near the road there is lime, oak, maple and a dense hazel/maple understorey.
  - Seen on panoramas from 2021-2025 and on photos from 2023-2025.
- A strip south of the field (about x −370..80, z 2320..2560) was a young row-planted stand in 1984; the rows are visible.
  - 1985: render it as young plantation.
  - 2005: pole-stage forest.
  - 2025: closed forest.

### The field north of the forest edge
North of the zig-zag edge (z ≈ 2450-2560 up to the AOI limit of 2720, x −410..90):
- **1985:** a cultivated field, ploughed and striped.
- **2005:** open grass or hay field with the 110 kV pylons in it. The 2004-07 image shows this; on the 2011 and 2014 images it is still open meadow.
- **2025:**
  - The southern belt is young regrowth, plus a planted young conifer strip in the NW.
  - A new wide (~6 m) dirt road runs along the 110 kV line, from (−516,2716) to a fenced construction site at x ~6..195, z ~2504..2569. This site is on former garage and quarry ground.
  - North of that road it is overgrown meadow with scattered young trees.
- It is not wood in OSM. I give it as an opening for 1985 and 2005, and as a `north-field-regrowth` wood for 2025.

### Other openings
- **Ski base «Лесная» clearing** (OSM 97003373):
  - The cleared strip is already on the 1984 aerial.
  - An old timber lodge is seen in 2017-2018 photos; that it also existed in 2005 is inferred.
  - A new pavilion was in use by January 2024. Around it now are a pitch, a rope park, a fitness station, a climbing wall and a sledging area.
- **Plots west of Курочкина** (x 0..300, z 2020..2290):
  - Allotments with sheds in 1985, then plots and houses.
  - Never forest; keep this area open in every era.
- **School «hollow»** (about x 300..570, z 1500..1870):
  - This is the new school campus: a large building and a stadium.
  - Closed forest in 1984 and in 2004-07. It is open in 2025 only.
- **Летохова strip**:
  - 2004-07: a dirt track lined with sheds and garages, with forest on both sides.
  - 1985: forest, with an open fringe near the town end.
  - 2025: the street and construction.
  - The existing game wood for 1985/2005 is consistent. Leave a ~25 m corridor open for 2005.

### Trails: 26 OSM ways classified, 3 new
- **Ski loops:**
  - '2 км' (96992619) and '3 км' (96992664): main legs verified as rides on the 1984 aerial.
  - '5 км' (147614224): only a short piece is inside the AOI.
  - Surface: dirt, about 4 m wide, in all eras. The 1/3/5 км start sign is on a November 2025 photo.
- **Lit loop (2025):** the base advertises a lit ski track. A June 2024 photo shows a ~3 m trail with a reddish fine-crumb surface and lamp posts. Its exact alignment is unknown; the candidates are 553210863, 553210862 and part of the 3 km loop.
- **Footway 82303086:** the asphalt footway along the road, with lamps, benches and bins, is verified for 2025 and was already there in October 2021. On the 2011 image only a grass verge is visible, so I infer it was absent in 2005 and 1985.
- **Path 553210764:** a straight N–S ride, probably a forestry quarter line. Compacted gravel in 2025; inferred dirt earlier.
- **Field tracks** (430415384, 553210779, 136309225, 363627216, 363627219): absent in 1985 (ploughed field), dirt in 2005 and 2025.
- **New, unmapped trails:**
  - the power-line dirt road (2025, verified);
  - two meadow tracks seen on the 2011 image (2005 and 2025, inferred).
- I skipped the мкр В yard and service roads.

### Objects
- The 110 kV/35 kV power-line corridor, with towers at (−420,2646), (−217,2574), (−10,2519), (177,2454) and (337,2400). Pylons are on the 2004-07 image; for 1985 the line is unknown.
- The intermittent stream «Троицкий» in a shallow ravine at z ≈ 2300-2350.
- The ski base items listed above.
- Benches and lamps along the footway.
- The 2024 construction-site fence.

### A 1984 artefact
A perfectly straight thin line on the 1984 frame runs from (−620,2410) to (400,2220). It crosses roofs without any clearing, so it is most likely a film scratch. Do not model it.

## Images examined (photoCounts)
- **1985:** 1. Only one dated image exists: the USGS frame of 1984-10-03, inspected in several views. PastVu has 0 photos for the area, and Commons has 0 in the forest. **The target of 10 per era is not reachable for 1985.**
- **2005:** 2. These are the etomesto 2004-07 satellite and Esri WV02 2011-08-08. Further intermediate images, not counted in any era:
  - Esri WV02 2014-04-20;
  - Yandex photos from 2017 and 2018.
  - No Yandex panoramas older than 2021 exist on road 486394290.
  - Google Earth historical imagery needs a paid plan.
- **2025:** 13:
  - 3 Yandex panoramas (2021-10, 2025, 2025);
  - 7 dated user photos of the base (2023-06 to 2025-11);
  - 3 satellite images (Esri 2024-09-17, Esri 2024-09-14, Yandex).

## Unknowns
- The exact alignment of the lit loop, and which segments carry lamps and the reddish surface.
- Bridges or culverts where the trails cross the Троицкий stream; none were visible.
- Whether the 110 kV line existed in 1985.
- What the ski-base clearing held in 1985, and when the old lodge was built.
- Whether the base access path 96992615 is paved near the new pavilion in 2025. OSM says ground; a photo suggests paving on the last stretch.
- Trail surfaces for 1985 and 2005 are inferred as dirt from rides visible under the canopy. Narrow paths cannot be seen on any aerial, so the minor paths are dated by inference only.
- Positions taken from the 1984 and 2004-07 images carry ±20-30 m error.

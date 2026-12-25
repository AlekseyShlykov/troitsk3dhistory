# Territory between the houses as data

One JSON file per part in `data/overrides/mkr-v-fabrika-2026-12-23/` and `gorodskaya-2026-12-24/` (same format as `academic-2026-12-23/`, which
holds five finished examples). Generator: `scripts/generators/quarter_site.py`; planting: `five_streets.py`, `greenery_1985.py`.

Coordinates are local metres `[x east, z north]`. Eras are 1985, 2005 and 2025; every row lists the ones it is valid for.
`yaw` is in radians; an object's width axis points along `(cos yaw, -sin yaw)`.

```json
{"id": "mv-north", "tag": "north", "street": "Микрорайон В, дома 49–57",
 "notes": {"2025": "…", "2005": "…", "1985": "…"},
 "refs": {"2025": ["mv-ya25-…"], "2005": ["mv-ya12-…", "mv-pv-…"], "1985": ["mv-pv-…"]},
 "greenery": {"2025": {…}, "2005": {…}, "1985": {…}},
 "roads": [], "routes": [], "lots": [], "spaces": [], "fences": [], "hedges": [], "objects": [], "landmarks": [], "beds": [],
 "stops": [], "sports": [], "land": [], "landHoles": [], "clearings": [], "remove": [], "blindAreas": [], "markings": [],
 "crossings": [], "lights": [], "ponds": [], "porchBenches": []}
```

`notes` and `refs` are the defaults of the file; any row may carry its own `refs` (list of evidence ids) and `note` (Russian).

## Roads and walks

- `roads` edits routes that exist: `{"ids": ["osm-way-123"], "eras": [2005, 1985], "points": […], "width": 6, "surface": "asphalt", "kerbs": "road"}`.
  A route imported from OSM has only the 2025 period. **Listing an earlier era gives it to that era**; `"remove": true` takes it away.
  `points`, `width`, `surface` are optional; give `points` when the line differs in that era. `name` replaces the name of the route in every era.
- `routes` adds new ones: `{"key": "yard-9", "kind": "footway", "eras": […], "width": 1.8, "surface": "asphalt", "points": […]}`.
  `kind`: carriageways `secondary tertiary residential service`; walks `footway pedestrian steps path track cycleway`.
- `surface`: `asphalt paving_stones concrete concrete:plates gravel compacted dirt ground`.
- `kerbs`: `"road"` (raised kerb), `"walk"` (low edging), `"none"` (no raised kerb: the last pass, `scripts/generators/kerbs.py`, lays a stone almost level with the asphalt, and nothing on dirt); `kerbSides: [1]` / `[-1]` for the side whose kerb was seen (the last pass adds the other one, unless a house wall stands there): 1 (or `"left"`) is the left edge seen from the first point of the route, -1 (or `"right"`) the right one. In `routes` also per era: `{"2005": "road"}`.
- Junctions: end a line **on** the axis of the other road, or within 7 m of it (the build closes gaps up to 7.5 m, `reach` extends that).
  A walk may not cross a house, and should run 1–3 m from its wall.

## Surfaces

- `lots` parking: `{"key": "…", "name": "…", "eras": […], "points": polygon, "kerbs": [[0,1,2,3]], "rows": [[[x,z],[x,z], inset, count]]}`.
  Cars stand along the line from→to, moved `inset` metres to its left (negative = right); 2.6 m per car; add a 5th element `1` for parallel parking (6.3 m per car).
  `kerbs` lists chains of polygon vertices with a raised kerb. A lot overlaps the edge of its road by ~.7 m so that no grass strip remains.
- `spaces`: `style` = `slabs worn-slabs red-paving grey-pavers asphalt sand field rubber` (`sand` = bare trodden ground; `field` = ploughed land, flush with the grass and without a kerb; `rubber` with `rubberColor` `red blue dark`).
- `sports`: `{"key","name","kind": "football basketball tennis volleyball","eras","points": 4 corners}`; the goals stand on sides 0–1 and 2–3. `"historic": true` = a trodden field with old goals and no lines.
- `blindAreas`: `{"ids": ["osm-way-…"], "eras": […], "width": 1}` paved strip round houses.
- `land`: `{"key","kind": "wood grass park","eras","points"}`; `clearings` `{"eras","points"}` keep trees out of a polygon; `landHoles` cut an existing wood (`ids`, `key`, `eras`, `holes`, `note`).
- `ponds`: see `academic-2026-12-23/kurochkina.json`.

## Things

- `fences`: `{"key","eras","style","height","color","points","gaps": [[segment, start, end]]}`; `style` = `picket` (metal or wooden pickets), `rail` (two horizontal tubes or planks between posts), `guard` (steel road guard beam), `boards` (solid wooden boards),
  `solid-metal` (profiled sheet), `mesh` (welded panels), `chain-link` (рабица), `concrete` (flat slabs), `po2` (concrete with a diamond relief).
  `"openDrives": true` at the top of a file opens its fences wherever a drive or a street crosses them, or a route only touches the line; without it only walks do. `gaps` stay for gates that nothing leads through.
  `pillars` (a colour) sets brick or stone pillars between the panels; `smooth: true` turns `concrete` into a plain wall without panel frames.
  The build opens a gate where a walk or road of the same era crosses the line.
- `hedges`: `{"key","eras","kind": "hedge"/"shrubs","height","width","points"}`.
- `objects`: `{"key","kind","eras","at": [[x, z, yaw], …],"width","depth","height","color"}` (`width`/`height`/`color` of a `sign-board` are of its board); `kind` = `bench bin lamp exercise outdoor-gym playground play-surface play-complex play-tower play-swing play-rocker play-ring play-arch play-climber play-carousel sign-board trail-barrier forest-swing monument`.
- `landmarks`: `planter square-fountain plaza-bench round-bench globe-lamp banner terrace`; `beds`: round raised beds `{"key","eras","radius","sides","height","at"}`.
- `stops`: bus stops `{"key","eras","name","position","yaw","shelter": "pole metal glass","platformWidth","platformDepth","yellowBay"}`; the back of the shelter is away from the road.
- `porchBenches`: ids of houses with a bench beside every porch.
- `remove`: `{"collection": "parkingAreas fences spaces objects hedges sports busStops land","ids": […],"eras": […]}` when an object of the base world is wrong or replaced.

## Road paint and light

- `markings`: `{"route": id,"eras","center": "dashed solid double median none","edges": true,"lanes": 4}` for one route (a new route is `quarter-<tag>-<key>`).
- `crossings`: `{"key","route": id,"at": [x, z],"eras"}` a zebra across that road.
- `lights`: `{"route": id,"eras","style": "avenue road twin globe paired lantern oval reverse","sides": "left right both","start": 8,"step": 28,"offset": 1.2}`.

## Planting (`greenery`)

Per era: `{"refs": […], "note": "", "groves": [[x, z, rx, rz, count, mix, height]], "rows": [[x0, z0, x1, z1, step, mix, height, jitter]], "shrubs": [[x0, z0, x1, z1, height, dense 0/1, "shrubs"/"hedge"]], "singles": [{"position": [x, z], "species": "spruce birch broadleaf", "height": 12}]}`.
`mix`: `yard lime wood fir birch birchwood poplar orchard` (`yard` = mixed yard trees, `orchard` = fruit trees 3–5 m). A row may carry a ninth number: its own trunk spacing in metres, for dense lines such as clipped firs (4.25 m by default). Trees keep clear of walls, walks and fences by themselves. Trees grow: 4–7 m in 1985, 9–13 m in 2005 and 13–18 m in 2025 for the same yard.

Forests have their own files (`gap-forest-…`, `institutes-forest-…`). There `canopy` is `{"spruce": share of spruce 0–1, "height": factor on the crown height}` for the mature stands of the file, and `mixed` gives the same canopy to older woodland rows listed by id in `mixed.land`.

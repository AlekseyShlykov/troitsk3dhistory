# Facades as data

One JSON file per part of the town in `data/overrides/mkr-v-fabrika-houses-2026-12-23/`:

```json
{"refs": {"v3": ["mv-ya25-300-2310", "mv-pv-660137"]}, "houses": [ {…}, {…} ], "cottages": [ … ], "garageRows": [ … ], "drop": [ … ]}
```

`drop` lists mapped sheds and duplicates that leave the world altogether: only small things that nobody sees from a street, or a second outline of the same house. No row may describe a dropped house.

`refs` names groups of evidence ids; a row uses them as `"refs": ["v3"]` or lists ids directly.
Generator: `scripts/generators/facade_spec.py`. Everything is original geometry; photographs are viewed only.

## Coordinates

`edge i` runs from footprint vertex `i` to vertex `i+1`. `s` = metres along the edge from vertex `i`.
`y` = metres above the ground datum. `d` = metres outward from the wall (negative = into the house / onto the roof).
Storeys are counted from 0 (ground floor); `floors: [1, 9]` = second to ninth floor.
`python3 .local/mv/elev.py FILE ID YEAR out.png` prints and draws every edge with its length and compass side.

A **finish** is `["paint", "#rrggbb"]`, or per era `{"2025": ["paint", "#…"], "2005": […], "1985": […]}`.
Kinds: `paint brick siding ribs concrete metal stone glass`. Walls (`wall`, `wallEdges`) accept only
`paint brick aggregate mosaic cladding stucco metal` (`mosaic` = small ceramic tile panels, `aggregate` = exposed gravel panels).

## House row

| field | meaning |
|---|---|
| `id` | `osm-way-…` of the world, or a new id `mv-<area>-<name>` with `footprint`, `address`, `kind`, `floors`, `height` |
| `eras` | the years in which it stood: `[1985, 2005, 2025]` |
| `completed` | year of completion if a source gives it |
| `address` | set it when the world says "Unidentified building" |
| `floors`, `height` | storeys and height to the roof edge. Panel storey 2.8 m, brick 2.8–3.0 m; `height ≈ .6 + floors × storey` |
| `wall` | finish, or finish per era |
| `wallEdges` | `{"3": finish or per era}` for single edges |
| `base`, `baseHeight` | plinth finish and height (default .5) |
| `joints` | `{"color": "#…", "pitch": 3.2}` panel seams |
| `belts` | `{"color": finish, "h": .2, "d": .06, "floors": [1, 9]}` floor bands |
| `parapet` | `{"h": .4, "d": .1, "color": finish}` |
| `roof` | pitched roof: `{"form": "gable"/"hip", "rise": 2.4, "overhang": .4, "color": ["metal", "#…"]}`; ridge follows `edge` (default: longest) |
| `trim frame door step steel glass canopy pier rail` | finishes of the default materials (window frames, doors, porch steps, posts…); `trim frame door step steel glass` may be per era |
| `roofRooms` | `[{"edge": 0, "at": [12], "w": 5, "d": [-9, -4], "h": 2.6, "color": finish}]` lift rooms |
| `coolers` | share of windows with an outdoor AC unit in 2025, e.g. `.08` |
| `edges` | per edge (keys may be joined: `"1,3"`), see below |
| `refs`, `note` | evidence; one Russian sentence saying what was read from which photo and what is assumed |

## Edge contents (each value is a list)

- `windows`: `{"pitch": 3.2, "margin": 1.6, "w": 1.5, "h": 1.5, "sill": .75}` evenly spaced, or `{"at": [2.1, 5.3]}`, or `{"from": a, "to": b, "pitch": p}`.
  Add `"skipGround": true` for stairwells, `"floors": [k0, k1]`, `"div"`, `"eras"`, `"frame"` for windows of only some storeys/eras.
- `balconies`: `{"at": [centres], "w": 3, "floors": [1, 9], "depth": 1.05, "screen": finish, "closed": true/false, "glazed": {"2005": .4, "2025": .8}}`.
  Not `closed` = open rail in the eras without glazing. `glazed` = share of glassed-in storeys.
- `loggias`: `{"s": [a, b], "floors": [1, 9], "color": finish, "div": 4, "eras": […]}` continuous glazed ribbon with a parapet.
- `galleries`: `{"s": [a, b], "floors": [1, 9], "color": finish}` open stair/loggia recess behind a parapet.
- `stripes`: `{"s": [a, b], "floors": [0, 9], "color": finish}` coloured vertical strip (leaves window openings free).
- `shops`: `{"s": [a, b], "color": finish, "bay": 3.6, "top": 3.1, "fascia": finish, "eras": […]}` ground-floor shop front.
- `panes`, `boxes`: free glazing and free blocks, `{"s": [a, b], "y": [y0, y1], …}`, boxes also `"d": [d0, d1]`, `"color"`, `"solid": true`, `"walk": true`, `"repeat": [{"count": 5, "ds": 3.2}, {"count": 8, "dy": 2.8}]`.
- `gables`: `{"form": "gable"/"hip", "s": […], "d": […], "y": …, "rise": …, "color": finish}`; `drums`: `{"s": c, "d": c, "y": […], "r": [r0, r1], "color": finish, "solid": true}` (chimneys, tanks, round towers).
- `porches`: `{"at": [8.2, 24.6], "w": 3.2, "depth": 1.9, "top": .32, "canopy": "slab"/"metal"/"brick"/"hung"/"none", "canopyColor": finish, "doorColor": finish, "door": 1.5, "ramp": -1/0/1, "rampLength": 4.5, "eras": […]}`.
  `top` = height of the landing (steps are made from it). The game paves the way from every porch to the nearest walk or drive.
- `doors`: `{"at": […], "w": 1, "h": 2.1, "color": finish}` plain doors and gates. `signs`: `{"s": centre, "w": 6, "y": 3.2, "text": "АПТЕКА", "bg": "#…", "ink": "#…", "eras": […]}` (board height = w/8).

## One-storey houses: `cottages`

`{"id": "osm-way-…" , "eras": [1985, 2005, 2025], "model": "A", "wall": ["boards", "#4f7d5a"], "roof": "#7a3b32", "trim": "#e8e6de", "refs": […]}`

- `A` old log/board house: gable to the street, three windows with carved frames, glazed veranda;
- `B` four-slope roof, square plan, corner porch;
- `C` mansard: broken roof with an attic window, brick or siding;
- `D` two-storey house of the 1990s–2020s, brick, gable or half-hip, balcony;
- `E` outbuilding: shed, garage, bathhouse with a single slope.

`wall` kinds: `boards logs siding brick render`. The model is scaled to the footprint of the house. New houses add `footprint` and `address`.

## Garages: `garageRows`

`{"key": "north", "from": [x, z], "to": [x, z], "depth": 6, "eras": [2005, 2025], "wall": "#a9a498", "door": "#5c6d61", "roof": "#6f6a62", "height": 2.5, "refs": […], "note": "…"}`.
Doors face the right-hand side of `from → to`; the row extends `depth` metres to the left.

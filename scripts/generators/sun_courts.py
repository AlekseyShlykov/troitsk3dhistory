"""Entrance axes, curb returns and planting on Solnechnaya. Coordinates are local metres."""
import json
import math

YEARS = (1985, 2005, 2025)
NOTE = "Реконструкция по снимкам соседних лет. Размеры, положение и сроки изменений оценочные."


def dated(refs, first=2025, last=2025):
    return {"from": first, "to": last, "confidence": "inferred", "evidence": refs, "note": NOTE}


def bay(number, spec, refs, half_width):
    """The edge shared with the drive is open. Splay the two short returns."""
    key, a, b, side, layout, count = spec
    length = math.dist(a, b)
    ux, uz = ((v-u)/length for u, v in zip(a, b))
    parallel = layout == "parallel"
    depth = 2.45 if parallel else 5.2

    def point(p, along, out):
        d = side * (half_width + out)
        return [round(p[0]+along*ux-uz*d, 3), round(p[1]+along*uz+ux*d, 3)]

    corners = [point(a, -.65, -.55), point(a, 0, .6), point(a, 0, depth-.5),
               point(a, .5, depth), point(b, -.5, depth), point(b, 0, depth-.5),
               point(b, 0, .6), point(b, .65, -.55)]
    row = dict(start=point(a, 0, depth/2), end=point(b, 0, depth/2), inset=0, count=count, parallel=parallel)
    return dict(id=f"yards-{number}-{key}", name=f"Солнечная, {number} · стоянка",
                style="asphalt", lift=.035, points=corners, rows=[row],
                kerbs=[list(range(len(corners)))], **dated(refs))


def reshape(route, points, widths, refs, entry=False):
    for p in route["periods"]:
        index = YEARS.index(p["year"])
        p.update(points=points, width=widths[index], confidence="inferred", note=NOTE,
                 evidence=list(dict.fromkeys(p["evidence"] + refs)))
        if entry:
            p["crossSection"].update(lift=.14, kerbWidth=.12, kerbLift=.16,
                                     endLift=.035, endKerbLift=.035, taperLength=4.8,
                                     flare=[.3, .72, 1.3][index])
        if index == 2:
            route.update(points=points, width=p["width"])


def apply_sun_courts(data, root):
    review = json.loads((root/"data/overrides/sun-courts.json").read_text())
    data["evidence"].extend(json.loads((root/"data/processed/evidence/sun-courts-2026-12-17.json").read_text()))
    env = data["environment"]
    routes = {r["id"]: r for r in data["roads"]+env["paths"]}
    buildings = {b["id"]: b for b in data["buildings"]}
    west = routes["era-review-2025-footway-1"]
    reshape(west, review["westWalk"], [2,2,2.4], ["yards-14north"])
    for number, h in review["houses"].items():
        refs, osm = h["refs"], h["id"]
        house = buildings[f"osm-way-{osm}"]
        if "walk" in h:
            reshape(routes[h["walk"]], h["line"], [1.65, 1.8, 2.05], refs)
        for i, door in enumerate(house["entrances"]["value"]):
            key = f"south-entry-{osm}-{i}" if number in ("2","4") else f"observed-entry-{osm}-{i+1}"
            design = door.get("design", house["entranceDesign"]["value"])
            run = design["landingDepth"] + design.get("straightRamp", {}).get("length", design["steps"] * design["tread"])
            foot = [round(x+run*n, 3) for x, n in zip(door["position"], door["normal"])]
            reshape(routes[key], [door["position"], foot, h["ends"][i]], h["width"], refs, True)
        drive = routes["osm-way-1431986892" if number=="14" else "osm-way-41817332"]
        width = next(p.get("width", drive["width"]) for p in drive["periods"] if p["year"]==2025)
        for spec in h["parking"]:
            env["parkingAreas"].append(bay(number, spec, refs, width/2))
        for i, line in enumerate(h["beds"]):
            env["hedges"].append(dict(id=f"yards-{number}-bed-{i}", kind="shrubs",
                points=line, width=1.48, height=[1.12, 1.92, 1.34, 2.15][i%4],
                dense=True, rail=i in h.get("rail", []), **dated(refs)))
        if "bench" in h:
            x, z, yaw = h["bench"]
            env["objects"].append(dict(id=f"yards-{number}-seat", kind="bench",
                                       position=[x,z], yaw=yaw, **dated(refs)))

    for hedge in env["hedges"]:
        if hedge["id"] == "hedge-osm-way-144315521-542-left-0":
            hedge["points"] = review["westHedge"]
            hedge["evidence"].append("yards-14north")
        if hedge["id"] in review["trimHedges"]:
            start, end = review["trimHedges"][hedge["id"]]
            hedge["points"] = hedge["points"][start:end]
            hedge["note"] += " Убраны ветви, перекрывавшие расширенный подход."
    for obj in env["trees"]+env["objects"]:
        if obj["id"] in review["relocate"]:
            obj.setdefault("sourcePosition", obj["position"])
            obj["position"] = review["relocate"][obj["id"]]
            obj["note"] += " Привязка уточнена относительно границы палисадника."
    for number, species, points in review["trees"]:
        refs = review["houses"][number]["refs"]
        for i, (x,z,height) in enumerate(points):
            # Sparse young plantings in the early courtyards. Do not assign a
            # planting date or an individual identity to a photograph of a group.
            for year, scale in [(1985,.32),(2005,.78),(2025,1)]:
                if year==1985 and (i or species=="broadleaf" or number=="14"):
                    continue
                if year==2005 and i%3==2:
                    continue
                env["trees"].append(dict(id=f"yards-{number}-{species}-{i}-{year}",
                    position=[x,z], species=species, height=round(height*scale,2),
                    crownRadius=round(height*scale*.236,2), **dated(refs, year, year)))
    return review["grading"]

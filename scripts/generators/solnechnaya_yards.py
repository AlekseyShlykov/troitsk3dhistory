"""Last-mile placement after chronology, route alignment and structure imports."""
import copy
import json
import math

YEARS = (1985, 2005, 2025)


def inferred(value, refs, note):
    return dict(value=value, confidence="inferred", evidence=refs, note=note)


def apply_house(b, spec):
    refs, note = spec["evidence"], spec["note"]
    doors = b["entrances"]["value"]
    b["entranceDesign"] = inferred(spec["west"], refs, note)
    b["entrances"].update(inferred(doors, list(dict.fromkeys(b["entrances"]["evidence"] + refs)), note))
    if "east" in spec:
        doors[1]["design"] = spec["east"]
        detail = b["towerDetail"]["value"]
        detail["loggias"].update(
            depth=1.02, panels=4, openWindows=True, claddingColor="#a6a8a6",
            periods={"2005": dict(openShare=.4, woodShare=.35, claddingColor="#b5b2a7"),
                     "2025": dict(openShare=.105, woodShare=.21, claddingColor="#b0b3b0")})
        detail["groundFloors"] = []
        detail["plinths"] = []
        for door, edge, fraction, design in zip(doors, (4, 0), spec["fractions"], [spec["west"], spec["east"]]):
            a, end = b["footprint"][edge:edge+2]
            length = math.dist(a, end)
            door["position"] = [round(x+(y-x)*fraction, 3) for x,y in zip(a,end)]
            gap = (design["width"]/2+.16)/length
            for lo,hi in ((.012, fraction-gap), (fraction+gap, .988)):
                detail["groundFloors"].append(dict(edge=edge, start=round(lo,5), end=round(hi,5),
                    kind="ribbon", sill=1.66, height=1.95))
            detail["plinths"].append(dict(edge=edge,height=1.67,color="#ae6a4d"))
        for edge in (1, 3, 5, 7):
            detail["plinths"].append(dict(edge=edge,height=3.12,color="#b86e4a"))
        b["towerDetail"].update(inferred(detail, list(dict.fromkeys(b["towerDetail"]["evidence"] + refs)), note))

    for era in spec["eras"]:
        # Keep the two sides, doorstep and wall axes. Avoid dating the current
        # accessibility kit, planted pots or shop signs from an oblique view.
        west, old_doors = copy.deepcopy(spec["west"]), copy.deepcopy(doors)
        for key in ("serviceDoor","sideRamp","paintedRails","front"):
            west.pop(key, None)
        west["canopy"].pop("sign", None)
        if "accent" in era:
            west["canopy"]["accent"] = era["accent"]
        if "east" in spec:
            east = old_doors[1]["design"]
            east.update(rampSide=0, canopy=dict(width=4.2,depth=3.7,thickness=.28))
            east.pop("paintedRails", None)
        else:
            west.update(depth=.38, landingHeight=.18, steps=1, canopy=dict(width=2.65,depth=1.35,thickness=.16))
            west.pop("railings", None)
        appearance = dict(b["appearance"]["value"], facadeColor=era["facade"])
        model = {k: inferred(v,era["evidence"],era["note"]) for k,v in
                 (("entrances",old_doors),("entranceDesign",west),("appearance",appearance))}
        b.setdefault("presentationPeriods",[]).append(dict(year=era["year"], observedYear=era["observedYear"],
            confidence="inferred", evidence=era["evidence"], note=era["note"],model=model))


def apply_solnechnaya_yards(data, root):
    review = json.loads((root/"data/overrides/solnechnaya-yards.json").read_text())
    data["evidence"].extend(json.loads((root/"data/processed/evidence/solnechnaya-yards.json").read_text()))
    env = data["environment"]
    entries = {}
    for b in data["buildings"]:
        if b["id"] not in review["buildings"]:
            continue
        apply_house(b, review["buildings"][b["id"]])
        for i, door in enumerate(b["entrances"]["value"],1):
            entries[f'observed-entry-{b["id"].split("-")[-1]}-{i}'] = door,door.get("design",b["entranceDesign"]["value"])

    route_note = "Контуры оценены по панорамам 2025 года. Ранние подходы условны и сохранены по правилу преемственности дорожек."
    for road in data["roads"]+env["paths"]:
        r = review["routes"].get(road["id"])
        if not r:
            continue
        if "end" in r:
            d,style = entries[road["id"]]
            length = style["landingDepth"] + style["steps"] * style["tread"]
            foot = [round(x+n*length,3) for x,n in zip(d["position"],d["normal"])]
            r["points"] = [d["position"],foot]+r.get("via",[])+[r["end"]]
        for period in road["periods"]:
            y = period["year"]
            period.update(width=r["width"][YEARS.index(y)], surface="paving_stones" if r.get("paved") and y==2025 else "asphalt",
                          confidence="inferred",note=route_note)
            if "points" in r:
                period["points"] = r["points"]
            if "end" in r:
                period["crossSection"].update(taperLength=3.55)
            period["evidence"] = list(dict.fromkeys(period["evidence"]+[r["ref"]]))
            if y == 2025:
                road.update({k:period[k] for k in ("points","width","surface") if k in period})
    for key,group in (("courts","parkingAreas"),("walks","spaces")):
        for record in review[key]:
            o = dict(record)
            y = o.pop("year",2025)
            o.update(name="Солнечная · двор",style="asphalt",lift=.035 if key=="courts" else .13,
                     confidence="inferred",evidence=[o.pop("ref")],note=route_note)
            env[group].append({**o,"from":y,"to":y})
    for item in env["objects"]+env["trees"]:
        if item["id"] in review["relocate"]:
            item["position"] = review["relocate"][item["id"]]
            item["note"] += " Привязка уточнена относительно границы проезда и дорожек."
    for i,(ref,x,z,height) in enumerate(review["trees"]):
        env["trees"].append(dict(id=f"sun-tree-{i}",position=[x,z],height=height,
            species="broadleaf" if ref.startswith("sun-12") else "birch", crownRadius=2.15,confidence="inferred",
            evidence=[ref],note="Группа деревьев по панораме, вид и координаты приблизительны.",
            **{"from":2005 if ref.endswith("2010") else 2025,"to":2025}))
    for hedge in env["hedges"]:
        if hedge["id"] in review["hedgeAlignment"]:
            hedge["points"] = review["hedgeAlignment"][hedge["id"]]
            hedge["evidence"].append("sun-10-e")
    for i,(ref,*points) in enumerate(review["beds"]):
        env["hedges"].append(dict(id=f"sun-bed-{i}",kind="hedge",points=points,width=.81,height=.82,
            confidence="inferred",evidence=[ref],note="Контур палисадника оценочный.",**{"from":2025,"to":2025}))

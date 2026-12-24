"""Deterministic local planting, after the dated street and site corrections."""
import json
import math
import random

from five_streets import street_zones
from network_backfill import _Grid, _inside, _poly_dist, _seg_dist
from walks_1985 import active as _active, buildings, join_paths, network, write_audit


class Clearances:
    def __init__(self, data, roads, year=1985):
        env = data['environment']
        def active(items):
            return _active(items, year)
        self.areas = data['meta']['playableAreas']
        self.sites = _Grid([(3.8, fp) for _, fp in buildings(data, year)] + [
            (8 if s.get('track') else 1.8, s['points'])
            for k in ('spaces','parkingAreas','courts','sports','landmarks')
            for s in active(env[k]) if s.get('points')])
        self.lines = _Grid([(r['width']/2, [a,b]) for r in roads.values()
                            for a,b in zip(r['points'],r['points'][1:])] +
                           [(0, [a,b]) for f in active(env['fences'])
                            for a,b in zip(f['points'],f['points'][1:])])
        self.fixed = _Grid([(radius, [s['position']])
                            for k,radius in [('busStops',7),('objects',2),('landmarks',6)]
                            for s in active(env[k]) if s.get('position')] +
                           [(5.5,[p['position']]) for b in data['buildings']
                            for p in (b.get('entrances') or {}).get('value',[]) if p.get('position')])
        # 2005/2025 woodland is already filled procedurally; the 1985 plan
        # predates this check and keeps its reviewed counts.
        self.woods = [] if year == 1985 else [l for l in data['land'] if l['kind'] in ('wood', 'forest')
                                              and any(p['year'] == year for p in l.get('periods') or [])]
        self.cells = {}
        for tree in active(env['trees']):
            self.occupy(tree['position'])

    def occupy(self, p):
        self.cells.setdefault((p[0]//6,p[1]//6),[]).append(p)

    def clear(self, p, shrub=False, gap=4.25, anywhere=False):
        if not anywhere and not any(_inside(p, ring) for ring in self.areas):
            return False
        if not shrub and any(_inside(p, l['points']) and not any(_inside(p, h) for h in l.get('holes') or []) for l in self.woods):
            return False
        for i in range(-1,2):
            for j in range(-1,2):
                if any(math.dist(p,q) < (1.15 if shrub else gap)
                       for q in self.cells.get((p[0]//6+i,p[1]//6+j),())):
                    return False
        return (all(_seg_dist(p,a,b) >= half+1.55 for half,(a,b) in self.lines.near(p,14))
                and all(math.dist(p,q) >= radius for radius,(q,) in self.fixed.near(p,8))
                and all(_poly_dist(p,fp) >= margin for margin,fp in self.sites.near(p,8)))


# Narrow row poplars; low, wide fruit trees.
FORMS = {'poplar': ['broadleaf'], 'orchard': ['broadleaf']}
CROWN = {'poplar': .72, 'orchard': 1.75}


def plant(data, roads, plan, year=1985, prefix='g85-'):
    env = data['environment']
    limits = Clearances(data, roads, year)
    for zone in plan['zones']:
        name = prefix+zone['id']
        dated = {'from':zone.get('from',year), 'to':zone.get('to',year), 'confidence':'inferred',
                 'evidence':zone['refs'], 'note':zone.get('plantNote',
                 'Примерное размещение по группе, без привязки отдельных стволов.')}

        def tree(key, point, species, size, rng, gap=4.25):
            p = [round(v,2) for v in point]
            if not limits.clear(p, gap=gap, anywhere=zone.get('anywhere')):
                return False
            limits.occupy(p)
            h = round(size*rng.uniform(.78,1.22),2)
            kind = rng.choice(FORMS.get(species) or plan['mix'][species])
            radius = round(min(3.9,h*rng.uniform(.15,.23)) * (.76 if kind=='spruce' else CROWN.get(species,1)),2)
            env['trees'].append(dict(id=key,position=p,height=h,species=kind,crownRadius=radius,**dated))
            return True

        for i,(x,z,rx,rz,count,species,height) in enumerate(zone.get('groves',[])):
            key = f'{name}-g{i}'
            rng = random.Random(key)
            n = 0
            for _ in range(count*8):
                angle, r = rng.random()*math.tau, math.sqrt(rng.random())
                p = [x+rx*r*math.cos(angle),z+rz*r*math.sin(angle)]
                if tree(f'{key}-{n}',p,species,height,rng):
                    n += 1
                    if n == count:
                        break
        # A ninth number allows a planted row closer trunks than the usual 4.25 m.
        for i,(x,z,x1,z1,step,species,height,jitter,*gap) in enumerate(zone.get('rows',[])):
            key = f'{name}-r{i}'
            rng = random.Random(key)
            n = max(1,round(math.hypot(x1-x,z1-z)/step))
            for j in range(n+1):
                p = [v+(w-v)*j/n+rng.uniform(-jitter,jitter) for v,w in ((x,x1),(z,z1))]
                tree(f'{key}-{j}',p,species,height,rng,*gap)
        for i,(x,z,species,height) in enumerate((s['position'][0],s['position'][1],s['species'],s['height']) for s in zone.get('singles',[])):
            key = f'{name}-t{i}'
            rng = random.Random(key)
            p = [round(x,2),round(z,2)]
            limits.occupy(p)
            env['trees'].append(dict(id=key,position=p,height=height,species=species if species in ('spruce','birch','broadleaf') else 'broadleaf',
                                     crownRadius=round(min(5.5,height*.24),2),**dated))
        # Sample the entire row, splitting it at walks, doors and existing trunks.
        # The longest distance from a sample to any point of the line is 25 cm.
        for i,(x,z,x1,z1,height,dense,*kind) in enumerate(zone.get('shrubs',[])):
            n = max(1,math.ceil(math.hypot(x1-x,z1-z)*2))
            run = []
            for j in range(n+2):
                p = [round(v+(w-v)*j/n,2) for v,w in ((x,x1),(z,z1))]
                if j<=n and limits.clear(p,shrub=True,anywhere=zone.get('anywhere')):
                    run.append(p)
                else:
                    if len(run)>=9:
                        env['hedges'].append(dict(id=f'{name}-s{i}-{j}',points=[run[0],run[-1]],
                            kind=kind[0] if kind else 'shrubs',height=height,width=1.35,dense=bool(dense),**dated))
                    run = []


def apply_1985(data, root):
    data['evidence'].extend(json.loads((root/'data/processed/evidence/greenery-1985-2026-12-17.json').read_text()))
    review = json.loads((root/'data/overrides/walks-1985.json').read_text())
    roads = join_paths(data, review)
    write_audit(data, roads, review, root)
    plan = json.loads((root/'data/overrides/greenery-1985.json').read_text())
    # Октябрьский проспект review 2026-12-18 (same planting rules).
    plan['zones'] += json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())['greenery1985']
    plan['zones'] += street_zones(root, 1985)
    plan['mix'] = {**json.loads((root/'data/overrides/greenery-2005.json').read_text())['mix'], **plan['mix']}
    plant(data, roads, plan)


def apply_2005(data, root):
    """Owner request 2026-12-18: 2005 trees and shrubs missing from the
    streets in play, from dated photographs, plans and imagery."""
    evidence = root/'data/processed/evidence/greenery-2005-2026-12-18.json'
    path = root/'data/overrides/greenery-2005.json'
    plan = json.loads(path.read_text()) if path.exists() else {'mix': {}, 'zones': []}
    if evidence.exists():
        data['evidence'].extend(json.loads(evidence.read_text()))
    # Woodland edges seen on the 2005/2011 imagery but absent from the 2005 land layer.
    for wood in plan.get('woodland', []):
        data['land'].append(dict(id=wood['id'], kind=wood['kind'], points=wood['points'],
                                 periods=[dict(year=2005, confidence='inferred', evidence=wood['refs'], note=wood['note'])]))
    hedge = json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())['hedge2005']
    spec = json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())
    plan['zones'].append(dict(id=hedge['id'], refs=hedge['refs'], note=hedge['note'],
                              shrubs=[row+['hedge'] for row in hedge['shrubs']]))
    plan['zones'] += spec['greenery2005'] + street_zones(root, 2005)
    plan['mix'] = plan.get('mix') or json.loads((root/'data/overrides/greenery-1985.json').read_text())['mix']
    plant(data, network(data, 2005), plan, 2005, 'g05-')


def apply_2025(data, root):
    """Октябрьский NE stretch 2026-12-18: modern hedges and tree rows."""
    spec = json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())
    plan = dict(mix={**json.loads((root/'data/overrides/greenery-2005.json').read_text())['mix'], **json.loads((root/'data/overrides/greenery-1985.json').read_text())['mix']}, zones=spec['greenery2025']+street_zones(root, 2025))
    plant(data, network(data, 2025), plan, 2025, 'g25-')

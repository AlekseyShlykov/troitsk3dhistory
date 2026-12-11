"""Read-only metric audit: source WGS84, local metres, footprints and scales.
No network, geography edits, date guesses or photogrammetric height claims.
"""
import csv,json,math,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def distance(p,a,b):
    u=[b[i]-a[i] for i in [0,1]];t=max(0,min(1,sum((p[i]-a[i])*u[i] for i in [0,1])/(sum(x*x for x in u) or 1)))
    return math.hypot(*(p[i]-a[i]-t*u[i] for i in [0,1]))
def crosses(a,b,c,d):
    u=[b[i]-a[i] for i in [0,1]];v=[d[i]-c[i] for i in [0,1]];den=u[0]*v[1]-u[1]*v[0]
    if abs(den)<1e-10:return False
    q=[c[i]-a[i] for i in [0,1]];return 0<=(q[0]*v[1]-q[1]*v[0])/den<=1 and 0<=(q[0]*u[1]-q[1]*u[0])/den<=1

def gap(a,b):
    ea=list(zip(a,a[1:]+a[:1]));eb=list(zip(b,b[1:]+b[:1]))
    if any(crosses(*p,*q) for p in ea for q in eb):return 0
    return min([distance(p,*q) for p in a for q in eb]+[distance(p,*q) for p in b for q in ea])
def haversine(a,b):
    lon1,lat1,lon2,lat2=map(math.radians,[a['lon'],a['lat'],b['lon'],b['lat']]);q=math.sin((lat2-lat1)/2)**2+math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 6371008.8*2*math.asin(math.sqrt(q))
def main():
    w=json.loads((ROOT/'public/data/world.json').read_text());review=json.loads((ROOT/'data/processed/evidence/three-streets-era-review-2026-12-10.json').read_text());byid={b['id']:b for b in w['buildings']};targets=[byid[b['id']] for b in review['buildings']];origin=w['meta']['origin'];r=6378137*math.pi/180
    local=lambda p:[(p['lon']-origin['lon'])*r*math.cos(math.radians(origin['lat'])),(p['lat']-origin['lat'])*r]
    raw={}
    for name in ['2025','expansion-2025','yubileynaya-2025','yubileynaya-east-2025','pushkovykh-2025','kaluzhskoe-2025']:
        f=ROOT/f'data/raw/osm/{name}.json'
        if f.exists():
            for e in json.loads(f.read_text())['elements']:
                if e['type']=='way':raw.setdefault('osm-way-'+str(e['id']),e)
    rows=[];ratios=[]
    for b in targets:
        fp=b['footprint'];rawgeo=raw.get(b['id'],{}).get('geometry',[]);source=[local(p) for p in rawgeo]
        dev=max((min(math.dist(p,q) for q in source) for p in fp),default=None) if source else None
        if rawgeo:
            for p,q in zip(rawgeo,rawgeo[1:]):
                d=haversine(p,q)
                if d>5:ratios.append(math.dist(local(p),local(q))/d)
        floor=b.get('verticalProfile',{}).get('value',{});heights=floor.get('floorHeights',[]);h=sum(heights)+floor.get('plinth',0)+floor.get('roofSlab',0) if heights else b['height']['value']
        rows.append(dict(id=b['id'],address=b['address'],floors=b['floors']['value'],bodyHeightMetres=round(h,3),bodyToAvatarRatio=round(h/1.75,3),floorPitchesMetres=heights or ['unprofiled'],heightConfidence=b['height']['confidence'],maxVertexDeviationFromRawMetres=round(dev,4) if dev is not None else None,geography='manual/inferred frontage' if b['id'] in ['manual-pushkovykh-8','osm-way-144287596'] else 'source outline; see any attributed override',longestEdgeMetres=round(max(math.dist(p,fp[(i+1)%len(fp)]) for i,p in enumerate(fp)),3)))
    pairs=[]
    for a,b in [('osm-way-39621940','osm-way-27950159'),('osm-way-27950159','osm-way-44104667'),('osm-way-27950159','osm-way-40478057'),('osm-way-137989346','osm-way-137989347'),('osm-way-144287596','manual-pushkovykh-8'),('osm-way-83914108','osm-way-44104661'),('osm-way-83914108','osm-way-83914104'),('osm-way-44104661','osm-way-44104674'),('osm-way-83914104','osm-way-44104674'),('osm-way-137447157','osm-way-520811701')]:
        x,y=byid[a],byid[b];pairs.append(dict(a=a,b=b,addressA=x['address'],addressB=y['address'],minimumFootprintGapMetres=round(gap(x['footprint'],y['footprint']),3),note='Shortest plan gap between retained footprints, not centroid distance or a field survey; excludes projecting balconies/porches.'))
    roads=[r for r in w['roads'] if any(s in r.get('name','').lower() for s in ['юбилей','пушков','спортив'])]
    result=dict(units='One Babylon world unit = one local metre; no map/avatar scale multiplier.',method='Independent spherical geodesic comparison against raw WGS84 edges (mean Earth radius6371008.8), not a repeated projection roundtrip. Raw vertex deviations are independently reported. Heights except storey counts remain inferred; uncalibrated panorama vertical angles are not used.',projection=dict(origin=origin,sampleEdges=len(ratios),localToGeodesicRatioMin=min(ratios),localToGeodesicRatioMax=max(ratios),note='Small radius/projection difference; no order-of-magnitude scaling error. Source-map accuracy and manual6/8 envelopes remain separate limitations.'),avatar=dict(requestedHeightMetres=1.75,collisionRadiusMetres=.32,stepHeightMetres=.24),camera=dict(verticalFovDegrees=60,defaultDistanceMetres=4.8,targetHeightMetres=1.35,defaultPitchRadians=.18,note='Third-person perspective; human-eye reference QA uses fixed1.65m eye in a disposable page, without changing user controls.'),speeds=dict(walkMetresPerSecond=4.5,runMetresPerSecond=7,bikeMetresPerSecond=21,kmPerHour=[16.2,25.2,75.6],note='Previously explicit owner settings retained. These fast game speeds compress perceived travel time, not geographic distances.'),vehicles=dict(sedanMetres=[1.78,1.48,4.5],suvMetres=[1.88,1.76,4.65],source='src/environment/vehicles.ts; width,height,length; runtime geometry checked separately.'),doors=dict(defaultClearPanelHeightMetres=2.25,source='src/buildings/entrance.ts; authored glass groups may include transoms, not all are door leaves.'),roads=[dict(id=r['id'],name=r.get('name'),widthMetres=r['width']) for r in roads],buildings=rows,gaps=pairs)
    (ROOT/'reports/three-streets-scale-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    for name,rows in [('three-streets-scale-buildings',rows),('three-streets-scale-gaps',pairs)]:
        with (ROOT/f'reports/{name}.csv').open('w',newline='') as f:
            writer=csv.DictWriter(f,fieldnames=rows[0],lineterminator='\n');writer.writeheader();writer.writerows(rows)
    print('Scale audit:',len(targets),'buildings,',len(ratios),'raw geodesic edges,',len(pairs),'gaps; ratio',min(ratios),max(ratios))
if __name__=='__main__':main()

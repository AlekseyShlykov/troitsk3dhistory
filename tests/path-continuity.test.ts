import {describe,it,expect} from 'vitest';
import {designed} from './helpers/connectors';
import {execFileSync} from 'node:child_process';
import raw from '../public/data/world.json';
import edge from '../data/overrides/forest-2026-12-22.json';
import sites from '../data/overrides/sites-2026-12-21.json';
import paths from '../data/overrides/walks-1985.json';
import survey from '../reports/walks-1985.json';
import audit from '../reports/path-continuity-audit.json';
import corrections from '../data/overrides/path-continuity-2026-12-11.json';
import oktyabrsky from '../data/overrides/oktyabrsky-2026-12-18.json';
import {fencesAt,roadsAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import {fenceColliders} from '../src/environment/fences';
import {passageColliders} from '../src/buildings/passage';
import {CollisionWorld} from '../src/player/collision';
import {inPolygon} from '../src/world/math';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData,walking=new Set(['footway','path','pedestrian','steps','track','bridleway']);
describe('owner-requested1985/2005 path continuity',()=>{
 it('keeps later approaches and unsubstantiated return stubs out of 1985',()=>{
  const old=roadsAt(data,1985).filter(r=>walking.has(r.kind)),middle=roadsAt(data,2005),ids=new Set(old.map(r=>r.id));
  const later=[
   ...sites.trails2005.map(([key])=>'review21-trail-'+key),
   'observed-entry-44104622-1','observed-entry-44104622-2','observed-entry-44104623-1','observed-entry-44104623-2',
   'osm-way-1123917266','osm-way-1135652233','osm-way-1135652234','osm-way-691704719','osm-way-691704721',
   'pool17-gate-walk','s11a-entry-walk','school3-stadium-alley',...Object.keys(paths.withhold),
   // Courtyards of Октябрьский 19–31 (1996–2003) and the ТРИНИТИ/АТС grounds: forest or unproven in 1985 (2026-12-18).
   ...middle.filter(r=>walking.has(r.kind)&&oktyabrsky.network2005.ways.includes(r.id)&&!['osm-way-49055863','osm-way-553210730','osm-way-702236696'].includes(r.id)).map(r=>r.id),
   // Five-street review (2026-12-19): paths photographed only in 2005/2025 (st-<street>-path-*).
   ...middle.filter(r=>walking.has(r.kind)&&r.id.startsWith('st-')&&!ids.has(r.id)).map(r=>r.id),
   // Курочкина–Десна review (2026-12-22): northern extension routes dated one by one from photographs.
   ...middle.filter(r=>walking.has(r.kind)&&!ids.has(r.id)&&r.points.every(p=>p[1]>1780)).map(r=>r.id),
   // Академическая площадь (2026-12-23): the round square and the walk by the road came after 1985; so did the restaurant at Калужское, 12.
   // Three walks by the highway and the institutes are missing on the satellite image of 1984 (2026-12-24).
   ...middle.filter(r=>walking.has(r.kind)&&!ids.has(r.id)&&(r.id.startsWith('quarter-')||['osm-way-47291298','osm-way-694526067','osm-way-694526068','osm-way-170565944','osm-way-553210766','osm-way-854669670'].includes(r.id))&&!r.points.every(p=>p[1]>1780)).map(r=>r.id)
  ];
  expect(middle.filter(r=>walking.has(r.kind)&&!ids.has(r.id)).map(r=>r.id).sort()).toEqual([...new Set(later)].sort());
  expect(audit.added1985).toHaveLength(177+9+16+260+51); // +51 from Городская to the garages, ТРИНИТИ and Заречье (2026-12-24); +259 from мкр В to the Desna, by the highway, the institutes and in the forest (2026-12-23, 2026-12-24); +16 dated walks and dirt paths of the Академическая площадь quarter (2026-12-23); +15 forest trails and yard lines between мкр В and the old map (2026-12-22, evening); includes the 13 forest stretches added to 1985; +39 photographed 1985 routes and junction stubs of the 2026-12-22 review
  expect(old).toHaveLength(432+9+16+241+51); // +51 of the review of 2026-12-24, third part; +240 of the same two reviews; +15 between мкр В and the old map (2026-12-22, evening); including the new inferred woodland paths; +39 routes and junction stubs of the 2026-12-22 northern review
  expect(Object.keys(survey.endpoints).sort()).toEqual([...ids].sort());
  expect(Object.values(survey.endpoints).flat()).not.toContain('unresolved');
  expect(survey.walkingOnlyComponents).toEqual([]);
  expect(survey.endpoints['kg1-g3-walk']).toEqual(['route:osm-way-27945833','route:kg1-loop']);
  expect(survey.endpoints['osm-way-691939293']).toEqual(['route:osm-way-144338116','route:osm-way-144338109']);
  expect(middle.filter(r=>walking.has(r.kind))).toHaveLength(454+8+38+408+57+sites.trails2005.length); // +57 of the review of 2026-12-24, third part; the reviews of 2026-12-23 and 2026-12-24; +38 walks of the Академическая площадь quarter (2026-12-23); // +24 between мкр В and the old map (2026-12-22, evening); 11 previously unmapped forest sections; +30 northern routes (2026-12-22)
  expect(roadsAt(data,2025)).toHaveLength(1079+14+28+900+334); // +334 Городская, ТРИНИТИ and Заречье (2026-12-24); +900 of the same two reviews; +40 −12 replaced lines of the Академическая площадь quarter (2026-12-23); // +59 between мкр В and the old map (2026-12-22, evening); 11 forest sections and 6 local approaches; +250 northern extension routes (2026-12-22)
 });
 it('checks the full 1985 walk network against fences, buildings and open passages',()=>{
  const fences=new CollisionWorld(),houses=new CollisionWorld();
  fences.bounds=houses.bounds=[-3000,-3000,3000,4000]; // the map reaches z≈3775 at the Desna (2026-12-22)
  for(const f of fencesAt(data,1985))fences.colliders.push(...fenceColliders(f));
  for(const b of snapshot(data,1985)){
   for(const polygon of passageColliders(b,b.footprint)){
    houses.colliders.push({id:b.id,polygon,bottom:-50,top:50});
   }
  }
  for(const r of roadsAt(data,1985).filter(r=>walking.has(r.kind))){
   const points=r.points;
   for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.25));
    for(let j=0;j<=n;j++){
     const p:Point=[x+(u-x)*j/n,z+(v-z)*j/n];
     // Keep the last step to a building entrance, but never exempt a gate.
     const atDoor=[points[0],points.at(-1)!].some(([a,b])=>Math.hypot(a-p[0],b-p[1])<.9);
     if(!fences.isFree(p,.32)||(!atDoor&&!houses.isFree(p,.32))){
      throw new Error(`Blocked pedestrian route ${r.id} near ${p.join(', ')}`);
     }
    }
   }
  }
 });
 it('uses the 2005 base plus reviewed 1985 corrections and keeps modern cycleways separate',()=>{
  const middle=new Map(roadsAt(data,2005).map(r=>[r.id,r]));
  for(const r of roadsAt(data,1985).filter(r=>walking.has(r.kind)&&r.periods?.find(p=>p.year===1985)?.evidence.includes('owner-path-continuity-2026-12-11'))){
   const p=r.periods!.find(p=>p.year===1985)!;
   if(p.evidence.some(id=>/^(mv|in|gd)-/.test(id)))continue; // redrawn era by era with the highway, микрорайон В (2026-12-23) and the institutes (2026-12-24)
   const edit=paths.alignments[r.id as keyof typeof paths.alignments];
   const offset=edge.oldStart[r.id.slice('osm-way-'.length) as keyof typeof edge.oldStart]??0;
   expect(designed(r,1985),r.id).toEqual(edit?.points??designed(middle.get(r.id)!,2005).slice(offset));
   const trail=sites.groundWays2005.some(k=>r.id==='osm-way-'+k);
   expect(middle.get(r.id)!.width).toBe(trail?Math.min(r.width,1.38):r.width);expect(p.confidence).toBe('inferred');
  }
  expect(roadsAt(data,1985).some(r=>r.kind==='cycleway')).toBe(false);expect(roadsAt(data,2005).some(r=>r.kind==='cycleway')).toBe(false);
  expect(roadsAt(data,2025).filter(r=>r.kind==='cycleway')).toHaveLength(9); // + the highway cycleway and the one at the gate of ФИАН (2026-12-24); + Октябрьский NE (2026-12-18)
 });
 it('places both corrected lines through the same actual ground openings as runtime collision in all eras',()=>{
  for(const c of corrections.routeCorrections){const b=data.buildings.find(b=>b.id===c.referenceBuilding)!,collision=new CollisionWorld();
   collision.colliders.push(...passageColliders(b,b.footprint).map((polygon,i)=>({id:String(i),polygon,bottom:-20,top:40})));
   for(const y of [1985,2005,2025] as const){const r=roadsAt(data,y).find(r=>r.id===c.id)!;expect(designed(r,y)).toEqual(c.points);
    const [a,z]=r.points;for(let i=1;i<20;i++){const t=i/20,p:Point=[a[0]*(1-t)+z[0]*t,a[1]*(1-t)+z[1]*t];expect(collision.isFree(p,.32),c.id+' '+y+' '+t).toBe(true);}
   }
  }
 });
 it('does not drop a2005 through-path near later housing or merge parallel walks6m apart',()=>{
  const result=JSON.parse(execFileSync('python3',['-c',`
import sys,json,tempfile,pathlib
sys.path.insert(0,'scripts/generators')
from network_backfill import apply_era_1985_paths
spec=json.load(open('data/overrides/era-1985-paths.json'))
def route(id,kind,pts,years):return dict(id=id,kind=kind,points=pts,width=1.8,periods=[dict(year=y,confidence='inferred',evidence=['test'],points=pts) for y in years])
r=route('near-future','footway',[[0,0],[20,0]],[2005,2025]);r['periods'][1]['points']=[[0,10],[20,10]]
door=route('vehicle','service',[[0,2],[20,2]],[2005,2025]);parallel=route('parallel','footway',[[0,-5],[20,-5]],[1985,2005,2025])
attr=lambda v:dict(value=v,confidence='inferred',evidence=['test'])
b=dict(id='future',footprint=[[0,3],[20,3],[20,7],[0,7]],completed=attr(2000),started=attr(None),demolished=attr(None),states=[])
data=dict(buildings=[b],roads=[r,door,parallel],environment=dict(paths=[]))
with tempfile.TemporaryDirectory() as folder:
 root=pathlib.Path(folder);(root/'data/overrides').mkdir(parents=True);(root/'reports').mkdir();(root/'data/overrides/era-1985-paths.json').write_text(json.dumps(spec));apply_era_1985_paths(data,root)
print(json.dumps(data['roads']))
`],{encoding:'utf8'}));
  expect(result[0].periods.find((p:{year:number})=>p.year===1985).points).toEqual([[0,0],[20,0]]);
  expect(result[1].periods.some((p:{year:number})=>p.year===1985)).toBe(false);
 });
 it('opens the source-tagged tunnel without changing building chronology and clears the inferred planter',()=>{
  const b=data.buildings.find(b=>b.id==='osm-way-503248597')!,collision=new CollisionWorld();collision.bounds=[-2000,-2000,2000,2000];
  expect(b.passage!.evidence).toContain('osm-tunnel-525195669-2025');expect(b.completed.value).toBeNull();expect(b.observedPeriods).toEqual([2005,2025]);
  collision.colliders.push(...passageColliders(b,b.footprint).map((polygon,i)=>({id:String(i),polygon,bottom:-20,top:40})));
  const tunnel=roadsAt(data,2025).find(r=>r.id==='osm-way-525195669')!,[a,z]=tunnel.points;
  for(let i=1;i<20;i++){const t=i/20;expect(collision.isFree([a[0]*(1-t)+z[0]*t,a[1]*(1-t)+z[1]*t],.32)).toBe(true);}
  const bed=data.environment!.landmarks!.find(l=>l.id==='bookshop-planter-2')!,r=roadsAt(data,2025).find(r=>r.id==='osm-way-691939290')!;
  for(let i=0;i<=20;i++){const t=i/20,p:Point=[r.points[0][0]*(1-t)+r.points[1][0]*t,r.points[0][1]*(1-t)+r.points[1][1]*t];expect(inPolygon(p,bed.points!)).toBe(false);}
 });
});

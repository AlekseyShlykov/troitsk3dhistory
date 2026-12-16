import {describe,it,expect} from 'vitest';
import {designed} from './helpers/connectors';
import {execFileSync} from 'node:child_process';
import raw from '../public/data/world.json';
import audit from '../reports/path-continuity-audit.json';
import corrections from '../data/overrides/path-continuity-2026-12-11.json';
import {roadsAt} from '../src/timeline/environment';
import {passageColliders} from '../src/buildings/passage';
import {CollisionWorld} from '../src/player/collision';
import {inPolygon} from '../src/world/math';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData,walking=new Set(['footway','path','pedestrian','steps','track','bridleway']);
describe('owner-requested1985/2005 path continuity',()=>{
 it('retains the2005 pedestrian network in1985 except four future tower door approaches',()=>{
  const old=roadsAt(data,1985),middle=roadsAt(data,2005),ids=new Set(old.map(r=>r.id));
  expect(middle.filter(r=>walking.has(r.kind)&&!ids.has(r.id)).map(r=>r.id).sort()).toEqual(['observed-entry-44104622-1','observed-entry-44104622-2','observed-entry-44104623-1','observed-entry-44104623-2','osm-way-1123917266','osm-way-1135652233','osm-way-1135652234','osm-way-691704719','osm-way-691704721','pool17-gate-walk','s11a-entry-walk','school3-stadium-alley']);// + pool (1989) and Сиреневый 11А (1998) entrance walks (2026-12-16)// + two children's clinic walks over its 1984–85 construction site (2026-12-16)// + market walks (no market before ~1989) and the post-2000 stadium alley
  expect(audit.added1985).toHaveLength(106);// +Kindergarten 3 east gate walk, Kindergarten 6 loop and wicket path (2026-12-16)// −2 clinic walks over the 1984–85 site (2026-12-16)expect(old.filter(r=>walking.has(r.kind))).toHaveLength(361);expect(middle.filter(r=>walking.has(r.kind))).toHaveLength(368);expect(roadsAt(data,2025)).toHaveLength(647);// +3/+4 owner-review walks 2026-12-15
 });
 it('inherits actual2005 geometry and attribution while keeping modern cycleways separate',()=>{
  const middle=new Map(roadsAt(data,2005).map(r=>[r.id,r]));
  for(const r of roadsAt(data,1985).filter(r=>walking.has(r.kind)&&r.periods?.find(p=>p.year===1985)?.evidence.includes('owner-path-continuity-2026-12-11'))){
   const p=r.periods!.find(p=>p.year===1985)!;expect(designed(r,1985),r.id).toEqual(designed(middle.get(r.id)!,2005));expect(r.width).toBe(middle.get(r.id)!.width);expect(p.confidence).toBe('inferred');
  }
  expect(roadsAt(data,1985).some(r=>r.kind==='cycleway')).toBe(false);expect(roadsAt(data,2005).some(r=>r.kind==='cycleway')).toBe(false);
  expect(roadsAt(data,2025).filter(r=>r.kind==='cycleway')).toHaveLength(6);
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

import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {streetGround,vergeQuads} from '../src/environment/street-ground';
import {resolveSurfaces} from '../src/environment/surface-layout';
import {stripHeight,stripQuads} from '../src/environment/surfaces';
import {GroundIndex} from '../src/environment/ground-index';
import {installElevation,installTerrainCuts,groundHeight} from '../src/world/elevation';
import {surfaceMesh} from '../src/environment/generator';
import {roadsAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import {fleetLayout,vehiclePolygon,polygonsOverlap} from '../src/environment/vehicles';
import {parkingAt,parkingSlots} from '../src/environment/parking';
import {nearestOnSegment} from '../src/world/math';
import type {WorldData,Road} from '../src/world/types';
import raw from '../public/data/world.json';
const data=raw as unknown as WorldData;
const flat={source:'test',url:'',sourceResolutionMetres:10,verticalDatum:'test',x0:-1000,z0:-1000,step:1000,columns:3,rows:3,reference:0,min:0,max:0,heights:Array(9).fill(0)};
installElevation(flat);installTerrainCuts([]);
const road:Road={id:'drive',name:'',kind:'service',width:4,points:[[-15,0],[15,0]],crossSection:{kerbSides:['left','right'],kerbLift:.17,vergeWidth:2,vergeLift:.15,vergeBlend:2}};
describe('kerbs bound roads and retain raised soil',()=>{
 it('keeps a broad promenade continuous across minor drives and yields to the main street',()=>{
  const main:Road={id:'promenade',name:'Сиреневый бульвар',kind:'pedestrian',surface:'paving_stones',width:5,points:[[-15,0],[15,0]],crossSection:{lift:.15,kerbSides:['left','right']}},drive:Road={...road,id:'branch',width:3,points:[[0,-12],[0,12]]};
  const at=(ways:Road[])=>resolveSurfaces(streetGround(ways).layers).layers.filter(l=>l.quads.some(q=>stripHeight(q,.17,.13)!==null));
  expect(at([main,drive]).map(l=>l.material)).toEqual(['paving']);
  expect(at([main,{...drive,kind:'secondary',width:7}]).map(l=>l.material)).toEqual(['asphalt']);
 });
 it('shares road/kerb/soil heights and smoothly rejoins the original DEM on both sides',()=>{
  const layers=resolveSurfaces(streetGround([road]).layers).layers;
  const at=(x:number,z:number)=>layers.flatMap(l=>l.quads.map(q=>stripHeight(q,x,z))).filter((h):h is number=>h!==null);
  expect([...new Set(at(0,0))]).toEqual([.035]);expect(at(0,2.09)[0]).toBeCloseTo(.17);
  for(const side of [-1,1]){expect(at(0,side*3)[0]).toBeCloseTo(.15);expect(at(0,side*5.18)[0]).toBeCloseTo(.075);expect(at(0,side*6.18)[0]).toBeCloseTo(0);}
  expect(groundHeight(0,3)).toBe(0); // Soil grading cannot move house foundations.
 });
 it('cuts intersecting kerbs, raised walks and soil out of every carriageway',()=>{
  const cross:Road={...road,id:'branch',width:5,points:[[0,-12],[0,12]]};
  const layers=streetGround([road,cross]).layers;
  for(const l of layers.filter(l=>l.material==='curb'||l.material==='grass'))for(const q of l.quads){const x=q.points.reduce((n,p)=>n+p[0],0)/4,z=q.points.reduce((n,p)=>n+p[1],0)/4;expect(Math.abs(x)<2.5-1e-5&&Math.abs(z)<2-1e-5).toBe(false);}
  const crossingWalk:Road={id:'walk',name:'',kind:'footway',width:2,points:[[0,-10],[0,10]],crossSection:{lift:.15,kerbSides:['left','right']}};
  const resolved=resolveSurfaces(streetGround([road,crossingWalk]).layers).layers;
  expect(resolved.flatMap(l=>l.quads.map(q=>stripHeight(q,.1,.1))).filter(h=>h!==null)).toEqual([.035]);
 });
 it('keeps retained soil high where a neighbouring sidewalk blend overlaps it',()=>{
  const walk:Road={...road,id:'aaa-walk',kind:'footway',width:1.8,points:[[-15,7],[15,7]],crossSection:{lift:.15,kerbSides:['right'],vergeWidth:1.4,vergeLift:.15,vergeBlend:2}};
  const layers=resolveSurfaces(streetGround([road,walk]).layers).layers;
  const heights=layers.flatMap(l=>l.quads.map(q=>stripHeight(q,.1,3.8))).filter(h=>h!==null);
  expect(heights).toHaveLength(1);expect(heights[0]).toBeCloseTo(.15);
 });
 it('emits exposed vertical rims without duplicated internal one-metre skirts',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),mesh=surfaceMesh(scene,'probe',stripQuads([[0,0],[4,0]],2,.15),new StandardMaterial('probe',scene),true),ps=mesh.getVerticesData('position')!,idx=mesh.getIndices()!;
  for(let i=0;i<idx.length;i+=3){const tri=Array.from(idx).slice(i,i+3).map(v=>[ps[v*3],ps[v*3+1],ps[v*3+2]]);if(Math.max(...tri.map(v=>v[1]))-Math.min(...tri.map(v=>v[1]))>.05)expect([1,2,3].some(x=>tri.every(v=>v[0]===x))).toBe(false);}
  scene.dispose();engine.dispose();
 });
 it('indexes the same grounding triangles across cell boundaries and graded slopes',()=>{
  const strips=vergeQuads(road,'left'),index=new GroundIndex(strips);
  for(let x=-14.8;x<15;x+=.31)for(const z of [2.4,3.8,4.7,5.9])expect(index.at(x,z).some(q=>stripHeight(q,x,z)!==null)).toBe(strips.some(q=>stripHeight(q,x,z)!==null));
 });
 it('does not bridge the hard edge of a retained courtyard with triangular grass humps',()=>{
  installTerrainCuts([{id:'court',from:1985,to:2025,confidence:'inferred',evidence:['test'],note:'test',corridors:[{points:[[-20,0],[20,0]],depths:[1,1],halfWidth:15,blend:0}],exclusions:[[[.2,2],[10,2],[10,10],[.2,10]]]}]);
  try{
   const strips=vergeQuads(road,'left');
   for(const x of [-.8,-.1,.19,.21,.6,1.3])for(const z of [2.5,3.1,3.8]){
    const heights=strips.map(q=>stripHeight(q,x,z)).filter((h):h is number=>h!==null);
    expect(heights.length).toBeGreaterThan(0);
    for(const h of heights)expect(h-groundHeight(x,z)).toBeCloseTo(.15,4);
   }
  }finally{installTerrainCuts([]);}
 });
});
describe('dated reviewed gardens, paths, parking and fleet',()=>{
 it('connects the six mapped grove branches and explicitly marks their reuse in older eras',()=>{
  const routes=roadsAt(data,2025).filter(r=>r.id.startsWith('grove-october8-sirenevy15-'));
  expect(routes).toHaveLength(6);
  const reached=new Set([routes[0].id]);
  for(let i=0;i<routes.length;i++)for(const r of routes)if(routes.some(q=>reached.has(q.id)&&q.points.some(a=>r.points.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<.01))))reached.add(r.id);
  expect(reached.size).toBe(routes.length);
  for(const year of [1985,2005,2025] as const){
   const ways=roadsAt(data,year);expect(ways.some(r=>r.id==='osm-way-144338105')).toBe(true);
   for(const modern of routes){const r=ways.find(r=>r.id===modern.id)!;expect(r.points).toEqual(modern.points);expect(r.crossSection?.kerbSides).toEqual([]);
    const period=r.periods!.find(p=>p.year===year)!;expect(period.confidence).toBe('inferred');expect(period.evidence).toContain('yandex-grove-path-map-2026');expect(period.evidence).toContain('owner-era-ground-grove-2026');}
  }
 });
 it('retains the owner-selected1985 tower through-path convention without the towers and shares the requested kerbs',()=>{
  for(const y of [1985,2005,2025] as const){const paths=roadsAt(data,y).filter(r=>r.id.startsWith('street-review-'));expect(paths).toHaveLength(4);expect(paths.every(r=>r.periods?.find(p=>p.year===y)?.evidence.includes('owner-tower-path-continuity-2026'))).toBe(true);expect(paths.every(r=>r.crossSection?.vergeLift===.15&&r.crossSection?.kerbSides?.length===2)).toBe(true);}
  expect(snapshot(data,1985).some(b=>['osm-way-44104622','osm-way-44104623'].includes(b.id))).toBe(false);
 });
 it('uses the mapped modern car park, leaves its aisle open and does not invent an old completion date',()=>{
  expect(parkingAt(data,1985)).toEqual([]);expect(parkingAt(data,2005)[0].evidence).toContain('owner-era-ground-grove-2026');expect(parkingAt(data,2005)[0].points).toEqual(parkingAt(data,2025)[0].points);const p=parkingAt(data,2025)[0];expect(p.evidence).toContain('osm-october2-parking');expect(parkingSlots(p)).toHaveLength(18);
  expect(parkingSlots(p).every(s=>s.spacing>2.8)).toBe(true);
 });
 it('populates eras deterministically with increasing density and keeps entire cars out of pedestrian corridors',()=>{
  const counts=[];
  for(const y of [1985,2005,2025] as const){const houses=snapshot(data,y),cars=fleetLayout(data,houses,y);counts.push(cars.length);expect(cars).toEqual(fleetLayout(data,houses,y));expect(cars.length).toBeGreaterThan(0);
   const ped=roadsAt(data,y).filter(r=>['footway','path','pedestrian','cycleway','steps'].includes(r.kind));
   for(const c of cars){if(y===1985)expect(c.model).toBe('vaz-classic');for(const r of ped)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.001)continue;const poly=vehiclePolygon([(a[0]+b[0])/2,(a[1]+b[1])/2],Math.atan2(b[0]-a[0],b[1]-a[1]),r.width,len);expect(polygonsOverlap(c.polygon,poly),c.id+' intersects '+r.id).toBe(false);}}
  }
  expect(counts[0]).toBeLessThan(counts[1]);expect(counts[1]).toBeLessThan(counts[2]);console.log('Fleet counts',counts);
 },45000); // larger network after the Kaluzhskoe strip (2026-12-09)
 it('parks on one side of narrow courtyard drives to leave a continuous passage',()=>{
  const ways=roadsAt(data,2025),cars=fleetLayout(data,snapshot(data,2025),2025);
  for(const r of ways.filter(r=>r.width<6)){
   const signs=cars.filter(c=>c.road===r.id).map(c=>{
    let distance=Infinity,side=0;
    for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],p=nearestOnSegment(c.position,a,b),d=Math.hypot(c.position[0]-p[0],c.position[1]-p[1]);
     if(d<distance){distance=d;side=Math.sign((b[0]-a[0])*(c.position[1]-a[1])-(b[1]-a[1])*(c.position[0]-a[0]));}}
    return side;
   });
   expect(new Set(signs).size,r.id+' parks on both sides of a narrow way').toBeLessThanOrEqual(1);
  }
 });
});

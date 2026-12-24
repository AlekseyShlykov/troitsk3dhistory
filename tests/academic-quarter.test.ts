import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import raw from '../public/data/world.json';
import {standingNear} from './helpers/near';
import type {Building,Point,WorldData,Year} from '../src/world/types';
import {stageAt} from '../src/timeline/snapshot';
import {fencesAt,landAt,landmarksAt,parkingAt,roadsAt,spacesAt} from '../src/timeline/environment';
import {stopsAt} from '../src/environment/stops';
import {crossingsAt,markingsAt} from '../src/environment/road-markings';
import {eraBatches,eraGeometry,eraModelOf,eraPalette,expandParts,type EraPart} from '../src/buildings/era-model';
import {footprintMesh} from '../src/buildings/generator';
import {inPolygon,nearestOnSegment} from '../src/world/math';
import {SpatialIndex,type Bounds} from '../src/world/spatial-index';

// Owner request 2026-12-23: Академическая площадь 1–5, микрорайон В 16–23А and 37–42,
// Курочкина 15–19, Летохова 1 and all the ground between them in 1985, 2005 and 2025.
const data=raw as unknown as WorldData,years=[1985,2005,2025] as const;
const building=(id:string)=>data.buildings.find(b=>b.id===id)!;
const stages=(id:string)=>years.map(y=>stageAt(building(id),y));
const mine=(id:string)=>id.startsWith('quarter-');

describe('houses of the Академическая площадь quarter',()=>{
 it('shows each house only in the eras it stood',()=>{
  const always=['osm-way-39622052','osm-way-41902854','osm-way-41902855','osm-way-39622053','osm-way-39622060','osm-way-41902800','osm-way-40076858','osm-way-40076853','osm-way-47514304'];
  for(const id of always)expect(stages(id),id).toEqual(['complete','complete','complete']);
  for(const id of ['osm-way-391339149','osm-way-153024267','osm-way-229435662','osm-way-1451434237','osm-way-1151933975'])expect(stages(id),id).toEqual(['absent','absent','complete']);
  for(const id of ['osm-way-39622049','osm-way-39947278','osm-way-40077205','osm-way-40077053'])expect(stages(id)[0],id).toBe('absent');
  expect(stages('osm-way-48491197')).toEqual(['absent','construction','complete']);
  expect(stages('quarter-kns-old')).toEqual(['complete','complete','absent']);
  expect(stages('quarter-kns-new')).toEqual(['absent','absent','complete']);
 });
 it('counts the storeys seen on the photographs',()=>{
  const floors=(id:string)=>building(id).floors.value;
  for(const id of ['osm-way-39622052','osm-way-41902854','osm-way-41902855','osm-way-39622053','osm-way-39622060','osm-way-41902800'])expect(floors(id)).toBe(12);
  expect(floors('osm-way-40076853')).toBe(2);
  expect(floors('quarter-42b')).toBe(3);
 });
 it('keeps the library a low wing of its own beside the tower В-38',()=>{
  const tower=building('osm-way-287962980'),wing=data.buildings.find(b=>b.address.includes('иблиотека')&&b.id!==tower.id)!;
  expect(wing).toBeTruthy();
  expect(wing.height.value).toBeLessThan(tower.height.value/2);
 });
 it('cites registered evidence and never claims more than an inference',()=>{
  const known=new Set(data.evidence.map(e=>e.id)),e=data.environment!;
  const items=[...e.spaces!,...e.parkingAreas!,...e.fences!,...e.hedges!,...e.objects,...e.landmarks!,...e.busStops!,...e.sports!,...e.terrainCuts!,...e.crossings!].filter(o=>mine(o.id));
  expect(items.length).toBeGreaterThan(200);
  for(const o of items){
   expect(o.confidence,o.id).toBe('inferred');
   expect(o.evidence!.length,o.id).toBeGreaterThan(0);
   for(const id of o.evidence!)expect(known.has(id),o.id+' '+id).toBe(true);
  }
  for(const r of e.paths.filter(r=>mine(r.id)))for(const p of r.periods!){expect(p.confidence).toBe('inferred');for(const id of p.evidence)expect(known.has(id),r.id+' '+id).toBe(true);}
 });
});

describe('ground between the houses by era',()=>{
 const has=(y:Year,id:string)=>roadsAt(data,y).some(r=>r.id===id);
 it('lays the round square after 1985 and replaces it by the present plaza',()=>{
  expect(years.map(y=>has(y,'quarter-square-ring-out'))).toEqual([false,true,false]);
  const slabs=(y:Year)=>spacesAt(data,y).some(s=>inPolygon([842,1850],s.points)&&s.style==='slabs');
  expect(years.map(slabs)).toEqual([false,false,true]);
 });
 it('opens улица Летохова only after 2005, over the garages and the forest',()=>{
  const street=(y:Year)=>roadsAt(data,y).some(r=>r.id==='osm-way-1318907467');
  expect(years.map(street)).toEqual([false,false,true]);
  const wooded=(y:Year,p:Point)=>landAt(data,y).some(l=>l.kind==='wood'&&inPolygon(p,l.points)&&!(l.holes??[]).some(h=>inPolygon(p,h)));
  expect(wooded(2005,[340,1890])).toBe(false); // the glade south of the later Курочкина 17
  expect(wooded(2005,[425,1884])).toBe(false); // the pump station yard
  expect(wooded(2005,[350,1840])).toBe(true);
  expect(wooded(2005,[470,1850])).toBe(true);
  expect(wooded(2025,[640,1753.6])).toBe(false);
  expect(data.buildings.filter(b=>b.id.startsWith('quarter-garages-')).length).toBeGreaterThan(5);
  expect(data.buildings.filter(b=>b.id.startsWith('quarter-garages-')).every(b=>stageAt(b,2025)==='absent')).toBe(true);
 });
 it('keeps a pond by the towers in 1985 only, in a dug hollow',()=>{
  const pond=(y:Year)=>landmarksAt(data,y).filter(l=>l.kind==='pond'&&l.id.startsWith('quarter-kur-'));
  expect(years.map(y=>pond(y).length)).toEqual([1,0,0]);
  expect(data.environment!.terrainCuts!.filter(c=>c.id.startsWith('quarter-kur-')).map(c=>[c.from,c.to])).toEqual([[1985,1985]]);
 });
 it('gives the 2025 drives between the houses kerbs',()=>{
  for(const id of ['osm-way-49054697','osm-way-28042518','osm-way-40422159','osm-way-47651698','osm-way-47651704','osm-way-46876798','osm-way-28069232','osm-way-48491196','osm-way-27945813']){
   const r=roadsAt(data,2025).find(r=>r.id===id)!;
   expect(r.crossSection?.kerbSides?.length,id).toBeGreaterThan(0);
  }
 });
 it('leaves a crossing gap in every fence a walk of that era meets',()=>{
  const cross=(a:Point,b:Point,c:Point,d:Point)=>{
   const den=(b[0]-a[0])*(d[1]-c[1])-(b[1]-a[1])*(d[0]-c[0]);if(Math.abs(den)<1e-9)return;
   const t=((c[0]-a[0])*(d[1]-c[1])-(c[1]-a[1])*(d[0]-c[0]))/den,u=((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/den;
   return t>0&&t<1&&u>0&&u<1?t:undefined;
  };
  const box=(a:Point,b:Point):Bounds=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],shut:string[]=[];
  for(const y of years){
   const pieces=new SpatialIndex<{id:string;a:Point;b:Point}>();
   for(const r of roadsAt(data,y))for(let j=0;j+1<r.points.length;j++)pieces.add({id:r.id,a:r.points[j],b:r.points[j+1]},box(r.points[j],r.points[j+1]));
   for(const f of fencesAt(data,y).filter(f=>mine(f.id)))for(let i=0;i+1<f.points.length;i++)for(const r of pieces.query(box(f.points[i],f.points[i+1]))){
    const t=cross(f.points[i],f.points[i+1],r.a,r.b);if(t===undefined)continue;
    const s=t*Math.hypot(f.points[i+1][0]-f.points[i][0],f.points[i+1][1]-f.points[i][1]);
    if(!f.gaps?.some(g=>g.segment===i&&g.start-1<=s&&s<=g.end+1))shut.push(y+' '+f.id+' '+r.id);
   }
  }
  expect(shut).toEqual([]);
 });
 it('keeps walks out of houses and off the parked cars',()=>{
  for(const y of years){
   const houses=standingNear(data.buildings,y),lots=parkingAt(data,y).filter(p=>mine(p.id)),inside:string[]=[];
   for(const r of roadsAt(data,y).filter(r=>mine(r.id)))for(let i=0;i+1<r.points.length;i++){
    const a=r.points[i],b=r.points[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));
    for(let k=0;k<=n;k++){
     const p:Point=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];
     const home=houses(p).find(h=>inPolygon(p,h.footprint));
     if(home)inside.push(y+' '+r.id+' '+p.map(Math.round)+' '+home.id);
    }
   }
   for(const lot of lots)for(const p of lot.points)for(const h of houses(p))if(inPolygon(p,h.footprint))inside.push(y+' '+lot.id+' '+h.id);
   expect(inside).toEqual([]);
  }
 });
 it('paints the zebras on their streets and stops the buses beside them',()=>{
  const list=crossingsAt(data,2025).filter(c=>mine(c.id));
  expect(list.length).toBeGreaterThan(8);
  for(const c of list){
   const d=Math.min(...roadsAt(data,2025).flatMap(r=>r.points.slice(1).map((b,i)=>{const p=nearestOnSegment(c.position,r.points[i],b);return Math.hypot(p[0]-c.position[0],p[1]-c.position[1]);})));
   expect(d,c.id).toBeLessThan(.1);
  }
  expect(crossingsAt(data,1985).some(c=>mine(c.id))).toBe(false);
  expect(markingsAt(data,2025).find(m=>m.route==='osm-way-1318907467')?.center).toBe('double');
  expect(stopsAt(data,2025).filter(s=>s.id.startsWith('quarter-let-stop')).length).toBe(2);
 });
});

describe('façade helpers',()=>{
 it('repeats a part by storey and by bay',()=>{
  const part={kind:'box',edge:0,mat:'trim',s:[1,2],d:[0,.1],y:[3,4],repeat:[{count:3,dy:2.8},{count:2,ds:5}]} as unknown as EraPart;
  const all=expandParts([part]) as unknown as {s:number[];y:number[];repeat?:unknown}[];
  expect(all.length).toBe(6);
  expect(all.every(p=>!p.repeat)).toBe(true);
  expect(new Set(all.map(p=>p.y[0].toFixed(1)))).toEqual(new Set(['3.0','5.8','8.6']));
  expect(new Set(all.map(p=>p.s[0]))).toEqual(new Set([1,6]));
  expect(()=>expandParts([{...part,kind:'hip'} as unknown as EraPart])).toThrow();
 });
 it('lights the street side of the walls for both windings of a footprint',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),ring:Point[]=[[0,0],[20,0],[20,10],[0,10]];
  const base=data.buildings[0] as Building;
  try{
   for(const footprint of [ring,[...ring].reverse()]){
    const b:Building={...base,id:'winding-'+footprint[1][0],footprint,floors:{...base.floors,value:3},height:{...base.height,value:9},verticalProfile:undefined,civic:undefined,facadeWindows:undefined,panelDetail:undefined,wallFinishes:undefined,eraModel:undefined,siteModel:undefined};
    const {walls}=footprintMesh(scene,b,new StandardMaterial('wall',scene),new StandardMaterial('roof',scene));
    let faces=0;
    for(const wall of walls){
     const p=wall.getVerticesData('position')!,n=wall.getVerticesData('normal')!;
     for(let i=0;i<p.length;i+=3){
      if(Math.abs(n[i+1])>.5)continue;
      // Any wall vertex seen from the middle of the house: the normal points away from it.
      expect((p[i]-10)*n[i]+(p[i+2]-5)*n[i+2]).toBeGreaterThan(0);faces++;
     }
    }
    expect(faces).toBeGreaterThan(8);
   }
  }finally{scene.dispose();engine.dispose();}
 });
 it('letters every shop sign so that it reads from the street',()=>{
  // Seen from outside, an edge of a counter-clockwise footprint runs left to right.
  let boards=0;
  for(const b of data.buildings){
   const flip=b.footprint.reduce((sum,p,i)=>{const q=b.footprint[(i+1)%b.footprint.length];return sum+p[0]*q[1]-q[0]*p[1];},0)<0;
   const visit=(node:unknown):void=>{
    if(!node||typeof node!=='object')return;
    const f=node as {finish?:string;legend?:string[][];flipU?:boolean};
    if(f.finish==='sign'&&f.legend){expect(Boolean(f.flipU),b.id+' '+f.legend[0]).toBe(flip);boards++;return;}
    Object.values(node).forEach(visit);
   };
   visit(b.eraModel?.value);visit(b.siteModel?.value);
  }
  expect(boards).toBeGreaterThan(60);
 });
 it('draws a house in a few batches without losing a triangle or a tint',()=>{
  for(const id of ['osm-way-153024267','osm-way-40076853','osm-way-39947278']){
   const b=building(id),geometry=eraGeometry(b,2025)!,palette=eraPalette(eraModelOf(b)!,2025),batches=eraBatches(geometry,palette,id);
   const before=[...geometry.buffers.values()];
   expect(batches.reduce((n,x)=>n+x.g.i.length,0)).toBe(before.reduce((n,g)=>n+g.i.length,0));
   expect(new Set(batches.map(x=>JSON.stringify(x.finish)+x.thin)).size).toBeLessThan(before.length);
   for(const {g,tint,finish} of batches){
    expect(Math.max(...[0].concat(g.i.slice(0,9000)))).toBeLessThan(g.p.length/3);
    if(tint)expect(finish.color).toBe('#ffffff');
   }
  }
 });
});

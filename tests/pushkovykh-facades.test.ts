import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import review from '../data/processed/evidence/pushkovykh-facades-2026-12-10.json';
import models from '../data/overrides/pushkovykh-facades.json';
import type {Building,WorldData,Point} from '../src/world/types';
import {installElevation} from '../src/world/elevation';
import {inPolygon,center,outwardNormal} from '../src/world/math';
import {buildingProfile,buildingDatum} from '../src/buildings/profile';
import {eraGeometry} from '../src/buildings/era-model';
import {stageAt} from '../src/timeline/snapshot';

installElevation(dem as never);
const data=raw as unknown as WorldData,get=(id:string)=>data.buildings.find(b=>b.id===id)!;
describe('Pushkovykh facade review on both sides',()=>{
 it('covers every address while explicitly retaining obscured and unavailable targets',()=>{
  const addresses=data.buildings.filter(b=>b.address.startsWith('улица Пушковых,')&&!/, 12(с\d+)?$/.test(b.address)).map(b=>b.id).sort();
  // No 12 is the ТРИНИТИ estate, reviewed as a whole on 2026-12-24.
  expect(review.buildings.map(b=>b.id).filter(id=>id!=='osm-way-214641261'&&id!=='osm-way-214641255').sort()).toEqual(addresses);
  expect(addresses).toHaveLength(13);
  for(const row of review.buildings){
   expect(row.exactAllSideCountsVerified).toBe(false);
   for(const v of row.views){
    expect(new Date(v.captured!*1000).getUTCFullYear()).toBe(v.year);
    expect(v.url).toContain(v.oid);
   }
  }
  expect(review.buildings.find(b=>b.id==='osm-way-138003855')!.status).toBe('occluded');
  expect(review.buildings.find(b=>b.id==='osm-way-214641261')!.status).toBe('unavailable');
 });
 it('keeps attic rows out of house4 and restores the garage/social-centre heights without inventing dates',()=>{
  for(const [id,floors] of [['osm-way-503252563',2],['osm-way-144287601',1],['osm-way-1067985353',6]] as const){
   const b=get(id);expect(b.floors.value).toBe(floors);expect(buildingProfile(b).levels).toHaveLength(floors+1);
  }
  const b=get('osm-way-1067985353');expect(b.height.value).toBeGreaterThan(19);
  expect(b.completed.value).toBeNull();expect(stageAt(b,2005)).toBe('absent');expect(stageAt(b,2025)).toBe('complete');
 });
 it('separates the manually located8 envelope from the coarse source6 row with separately attributed later2005 proxy',()=>{
  const b=get('manual-pushkovykh-8'),six=get('osm-way-144287596');
  for(const p of [...b.footprint,center(b.footprint)])expect(inPolygon(p,six.footprint)).toBe(false);
  for(const p of six.footprint)expect(inPolygon(p,b.footprint)).toBe(false);
  expect(stageAt(b,1985)).toBe('absent');expect(stageAt(b,2005)).toBe('complete');expect(b.completed.value).toBeNull();expect(b.presencePeriods?.find(p=>p.year===2005)?.evidence).toContain('three-streets-era-review-2026-12-10');
  for(const p of [...b.footprint,[969.731,1016.998] as Point])expect(data.meta.playableAreas!.some(area=>inPolygon(p,area))).toBe(true);
 });
 it('builds finite nonempty facade geometry with upward walkable landings in every present era',()=>{
  for(const id of Object.keys(models.buildings))for(const year of [1985,2005,2025] as const){
   const b=get(id);if(stageAt(b,year)==='absent'||!b.eraModel)continue;
   const geometry=eraGeometry(b,year)!;
   expect(geometry.buffers.size,id).toBeGreaterThan(0);
   for(const g of geometry.buffers.values()){
    expect(g.p.length,id).toBeGreaterThan(0);expect(g.p.every(Number.isFinite),id).toBe(true);
    expect(g.n.every(Number.isFinite),id).toBe(true);expect(g.uv.every(Number.isFinite),id).toBe(true);
    expect(Math.max(...g.i),id).toBeLessThan(g.p.length/3);
   }
   for(const s of geometry.surfaces)expect(s.heights.every(Number.isFinite),id).toBe(true);
  }
 });
 it('restores7 two balconies and keeps9 balconies on the observed short end',()=>{
  const b=get('osm-way-137989346'),parts=b.eraModel!.value.parts;
  const rails=parts.filter(p=>p.kind==='rail');expect(rails).toHaveLength(2);
  expect(rails.every(p=>p.edge===3)).toBe(true);
  expect(parts.some(p=>p.kind==='profile-wall'&&Math.max(...p.outline.map(q=>q[1]))>buildingProfile(b).bodyHeight+1.4)).toBe(true);
  const nine=get('osm-way-137989347');expect(nine.appearance!.value.balconyEdges).toEqual([2]);
 });
});

describe('ornamental profile extrusion',()=>{
 for(const reversed of [false,true])it('triangulates concave fronts and lights both footprint windings correctly: '+reversed,()=>{
  const footprint:Point[]=[[0,0],[12,0],[12,8],[0,8]];if(reversed)footprint.reverse();
  const outline:[number,number][]=[[1,7],[9,7],[9,8],[7,8],[6,9],[5,8],[1,8]];
  const b:Building={...get('osm-way-137989346'),footprint,eraModel:{value:{basis:'profile-test',palettes:{'2025':{wall:{finish:'paint',color:'#ffffff'}}},parts:[{kind:'profile-wall',edge:0,outline,d:[-.1,.2],mat:'wall'}]},confidence:'inferred',evidence:[]}};
  const g=eraGeometry(b,2025)!.buffers.get('wall')!,[nx,nz]=outwardNormal(footprint,0),base=buildingDatum(b).base;
  let area=0,frontArea=0;
  for(let i=0;i<outline.length;i++){const a=outline[i],q=outline[(i+1)%outline.length];area+=a[0]*q[1]-q[0]*a[1];}
  for(let i=0;i<g.i.length;i+=3){
   const p=g.i.slice(i,i+3).map(j=>g.p.slice(j*3,j*3+3));
   const distance=(v:number[])=>((v[0]-footprint[0][0])*nx+(v[2]-footprint[0][1])*nz);
   if(!p.every(v=>Math.abs(distance(v)-.2)<1e-5))continue;
   const j=g.i[i];expect(g.n[j*3]*nx+g.n[j*3+2]*nz).toBeGreaterThan(.99);
   const a=p[0],u=p[1].map((x,k)=>x-a[k]),v=p[2].map((x,k)=>x-a[k]);
   frontArea+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
  }
  expect(frontArea).toBeCloseTo(Math.abs(area)/2,4);
  expect(Math.max(...g.p.filter((_,i)=>i%3===1))-base).toBeCloseTo(9,4);
 });
});

describe('pitched townhouse roofs',()=>{
 for(const reversed of [false,true])it('lights every outer roof plane from above for either footprint winding: '+reversed,()=>{
  const footprint:Point[]=[[0,0],[22,0],[22,14],[0,14]];if(reversed)footprint.reverse();
  const b:Building={...get('osm-way-144287596'),footprint,eraModel:{value:{basis:'roof-test',palettes:{'2025':{roof:{finish:'metal',color:'#496951'}}},parts:[{kind:'hip',edge:0,s:[0,14],d:[-14,0],y:7,rise:3,overhang:.3,mat:'roof',solid:true}]},confidence:'inferred',evidence:[]}};
  const geometry=eraGeometry(b,2025)!,g=geometry.buffers.get('roof')!,base=buildingDatum(b).base;
  let outer=0;
  for(let i=0;i<g.i.length;i+=3){
   const ids=g.i.slice(i,i+3);if(ids.every(j=>g.p[j*3+1]<=base+7.00001))continue;
   expect(g.n[ids[0]*3+1]).toBeGreaterThan(.1);outer++;
  }
  expect(outer).toBeGreaterThanOrEqual(4);
  expect(geometry.colliders.at(-1)!.top).toBeCloseTo(base+10,5);
 });
});

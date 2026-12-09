import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {installElevation,installTerrainCuts,cutDepth,terrainCutBounds} from '../src/world/elevation';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {makeTerrain} from '../src/environment/generator';
import {originalTerrainHeight,terrainHeight} from '../src/world/math';
import {roadsAt,terrainCutsAt} from '../src/timeline/environment';
import {inPolygon} from '../src/world/math';
import {entranceColliders,entranceDesign,entryRise} from '../src/buildings/entrance';
import {towerColliders,towerDetailAt,wallPieces} from '../src/buildings/tower';
import {buildingProfile} from '../src/buildings/profile';
import type {WorldData} from '../src/world/types';
const data=raw as unknown as WorldData;
installElevation(dem);
const house=data.buildings.find(b=>b.id==='osm-way-44104640')!;
const entries=house.entrances!.value;

describe('October 4 tower from 2025 panoramas',()=>{
 it('keeps sixteen floors and derives height from the raised-ground profile',()=>{
  expect(house.floors.value).toBe(16);
  expect(buildingProfile(house).totalHeight).toBeCloseTo(house.height.value,2);
  expect(house.verticalProfile!.value.plinth).toBeGreaterThan(1.15);
 });
 it('has the courtyard подъезд and the street clinic entrance on opposite long facades',()=>{
  const courtyard=entries.find(e=>e.side==='courtyard')!,street=entries.find(e=>e.side==='street')!;
  expect(courtyard.label).toBe('1');
  expect(courtyard.normal[0]*street.normal[0]+courtyard.normal[1]*street.normal[1]).toBeCloseTo(-1,3);
  expect(courtyard.design!.vestibule).toBeDefined();expect(courtyard.design!.canopy!.cladding).toBe('siding');
  expect(street.design!.steps).toBeGreaterThanOrEqual(10);expect(street.design!.canopy!.posts).toBe(true);
 });
 it('makes the street side ramp walkable from ground to landing, but only from 2025',()=>{
  const street=entries.find(e=>e.side==='street')!,modern=entranceDesign(house,street,2025),old=entranceDesign(house,street,1985);
  const r=modern.sideRamp!,s0=-(modern.width/2),gap=r.gap??.2;
  expect(entryRise(modern,s0-.05,gap+r.width/2)).toBeCloseTo(modern.landingHeight,1);
  expect(entryRise(modern,s0-r.length+.05,gap+r.width/2)).toBeLessThan(.05);
  expect(entryRise(modern,s0-r.length/2,gap+r.width/2)).toBeCloseTo(modern.landingHeight/2,1);
  expect(old.sideRamp).toBeUndefined();expect(old.canopy!.sign).toBeUndefined();
  expect(entryRise(old,s0-r.length/2,gap+r.width/2)).toBeNull();
 });
 it('disables the return ramp of a round-opening porch when rampSide is 0',()=>{
  const porch=entries.find(e=>e.design?.roundOpening)!,design=entranceDesign(house,porch,2025);
  expect(design.rampSide).toBe(0);expect(entryRise(design,-5,1.6)).toBeNull();expect(entryRise(design,5,1.6)).toBeNull();
 });
 it('blocks the closed vestibule while keeping its stair walkable',()=>{
  const courtyard=entries.find(e=>e.side==='courtyard')!,solids=entranceColliders(house,courtyard,2025),[x,z]=courtyard.position,[nx,nz]=courtyard.normal;
  const v=courtyard.design!.vestibule!,inside:[number,number]=[x+nz*(v.offset??0)+nx*v.depth/2,z-nx*(v.offset??0)+nz*v.depth/2];
  expect(solids.some(s=>inPolygon(inside,s.polygon))).toBe(true);
  const stair:[number,number]=[x+nx*(courtyard.design!.landingDepth+.5),z+nz*(courtyard.design!.landingDepth+.5)];
  expect(solids.some(s=>inPolygon(stair,s.polygon))).toBe(false);
  expect(entryRise(entranceDesign(house,courtyard,2025),0,courtyard.design!.landingDepth+.5)).toBeGreaterThan(0);
 });
 it('renders observed annex, site walls and finishes only in 2025',()=>{
  expect(towerDetailAt(house,2025)?.loggias?.bays).toBe(5);
  expect(towerDetailAt(house,2005)).toBeUndefined();expect(towerColliders(house,1985)).toEqual([]);
  expect(towerColliders(house,2025).length).toBeGreaterThanOrEqual(3);
  const ends=house.wallFinishes!.value.filter(f=>f.finish==='mosaic');
  expect(new Set(ends.flatMap(f=>f.edges))).toEqual(new Set([0,1,3,4,5,7]));
  expect(ends.every(f=>f.from===2025&&f.brickBase!>3)).toBe(true);
 });
 it('keeps modern clinic alterations separate from the reconstructed residential entrance',()=>{
  const paths=data.environment!.paths;
  expect(paths.filter(p=>p.id.startsWith('october-entry-'))).toHaveLength(8);
  const mine=paths.filter(p=>p.id.startsWith('october4-approach-')||p.id.startsWith('october-entry-44104640'));
  expect(mine.length).toBe(5);
  expect(mine.filter(p=>p.id!=='october-entry-44104640-1').every(p=>p.periods!.length===1&&p.periods![0].year===2025)).toBe(true);
  expect(mine.find(p=>p.id==='october-entry-44104640-1')!.periods!.filter(p=>p.year!==2025).every(p=>p.confidence==='inferred')).toBe(true);
 });

 it('cuts the walled north drive ~1.25 m below the street while keeping the house strip and house base',()=>{
  const U=[0.578,0.816],V=[0.816,-0.578],P=(u:number,v:number):[number,number]=>[u*U[0]+v*V[0],u*U[1]+v*V[1]];
  // October4's walled drive is 2025-only; other addresses may carry their own cuts.
  const own=(year:1985|2025)=>terrainCutsAt(data,year).filter(c=>c.id.startsWith('october4'));
  expect(own(1985)).toEqual([]);expect(own(2025)).toHaveLength(1);
  installTerrainCuts(terrainCutsAt(data,2025));
  try{
   expect(cutDepth(...P(288.7,-197.5))).toBeLessThan(.02);
   expect(cutDepth(...P(288.7,-175))).toBeGreaterThan(1.1);
   const top=terrainHeight(...P(288.7,-197)),bottom=terrainHeight(...P(288.7,-175));expect(top-bottom).toBeGreaterThan(.9);
   expect(cutDepth(...P(284.5,-185))).toBe(0);
   for(const p of house.footprint)expect(originalTerrainHeight(...p)).toBeCloseTo(terrainHeight(...p)+cutDepth(...p),6);
   const walls=house.towerDetail!.value.siteWalls!;
   for(const w of walls){const start=w.points[0];expect(cutDepth(...start)).toBeLessThan(.05);}
   const tallest=Math.max(...wallPieces(walls[0]).map(p=>p.top-terrainHeight((p.a[0]+p.b[0])/2+p.nx*.5,(p.a[1]+p.b[1])/2+p.nz*.5)));
   expect(tallest).toBeGreaterThan(1.9);expect(tallest).toBeLessThan(2.4);
   const drive=roadsAt(data,2025).find(r=>r.id==='osm-way-1139282784')!;
   expect(drive.points.some(p=>cutDepth(...p)>1)).toBe(true);
  } finally {installTerrainCuts([]);}
  expect(cutDepth(...P(288.7,-175))).toBe(0);
 });
 it('gives подъезд 1 a walkable switchback ramp with railings, modern-only',()=>{
  const e=entries.find(e=>e.side==='courtyard')!,d=entranceDesign(house,e,2025),r=d.returnRamp!,outer=r.inner+r.width+r.gap,g=r.side;
  expect(entryRise(d,g*outer,r.outerEnd-.05)).toBeLessThan(.05);
  const turn=entryRise(d,g*outer,r.d0+r.turn/2)!;expect(turn).toBeGreaterThan(.3);expect(turn).toBeLessThan(d.landingHeight);
  expect(entryRise(d,g*r.inner,r.innerEnd-.05)).toBeCloseTo(d.landingHeight,1);
  expect(entranceColliders(house,e,2025).length).toBeGreaterThanOrEqual(4);
  expect(entranceDesign(house,e,1985).returnRamp).toBeUndefined();
 });
 it('replaces the axis-aligned courtyard rectangle with the observed fenced playground',()=>{
  const objects=data.environment!.objects;
  expect(objects.some(o=>o.id.startsWith('october-fence-4-8')||o.id==='october-playground-4-8')).toBe(false);
  const fences=objects.filter(o=>o.id.startsWith('october4-play-fence'));expect(fences).toHaveLength(4);expect(fences.every(f=>f.color==='green'&&f.from===2025)).toBe(true);
  expect(objects.filter(o=>o.id.startsWith('october4-play-')&&o.kind!=='fence').length).toBeGreaterThanOrEqual(12);
  expect(data.environment!.paths.find(p=>p.id==='october4-playground-path')!.surface).toBe('paving_stones');
 });

 it('renders the cut with a fine ground patch whose triangles match physics away from wall lines',()=>{
  installTerrainCuts(terrainCutsAt(data,2025));
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
   const mesh=makeTerrain(scene,data.meta.bounds,new StandardMaterial('ground',scene)),pos=mesh.getVerticesData('position')!,idx=mesh.getIndices()!;
   const [x0,z0,x1,z1]=terrainCutBounds()[0];let checked=0,deep=0,worst=0,over=0;
   for(let t=0;t<idx.length;t+=3){
    const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3,x=(pos[a]+pos[b]+pos[c])/3,z=(pos[a+2]+pos[b+2]+pos[c+2])/3;
    if(x<x0||x>x1||z<z0||z>z1)continue;
    const corners=[a,b,c].map(i=>cutDepth(pos[i],pos[i+2]));
    if(Math.max(...corners)-Math.min(...corners)>.05)continue; // wall lines, hidden by brick walls
    checked++;if(cutDepth(x,z)>.5)deep++;
    // Smooth blends are drawn as 0.5 m linear facets: centimetre-level deviation only.
    const err=Math.abs(terrainHeight(x,z)-(pos[a+1]+pos[b+1]+pos[c+1])/3);worst=Math.max(worst,err);if(err>.02)over++;
   }
   expect(checked).toBeGreaterThan(1000);expect(deep).toBeGreaterThan(50);expect(worst).toBeLessThan(.06);expect(over/checked).toBeLessThan(.01);
  } finally {scene.dispose();engine.dispose();installTerrainCuts([]);}
 },45000); // ground generation over the larger map
});

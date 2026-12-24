import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import raw from '../public/data/world.json';
import type {WorldData,Building} from '../src/world/types';
import {lowPanelFor,lowPanelGeometry,type LowPanelAsset} from '../src/buildings/imported-low-panel';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {towerDetailAt} from '../src/buildings/tower';
import {outwardNormal} from '../src/world/math';
import {buildingHTML} from '../src/historical-inspector/inspector';
import {entranceDesign} from '../src/buildings/entrance';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Batches} from '../src/environment/batch';
const data=raw as unknown as WorldData;
const asset=JSON.parse(readFileSync('public/assets/buildings/low-panel/five-floors.json','utf8')) as LowPanelAsset;
const houses=data.buildings.filter(b=>b.lowPanelAsset);
// Pushkovykh extension: five-storey panel blocks seen in 2025 panoramas.
const EXTENSION_LOW=['Школьная улица, 3','Школьная улица, 5','Школьная улица, 7','Школьная улица, 8','Спортивная улица, 3 (пятиэтажка 1-515, снесена)','Спортивная улица, 5 (пятиэтажка 1-515, снесена)'];
describe('October4-derived towers and supplied low panel model',()=>{
 it('does not backdate the newly observed Sirenevy10 porch geometry',()=>{
  const b=data.buildings.find(b=>b.id==='osm-way-44104643')!,e=b.entrances!.value[0];
  const baseline=structuredClone(b);delete baseline.entrances!.value[0].design;
  expect(entranceDesign(b,e,2005)).toEqual(entranceDesign(baseline,baseline.entrances!.value[0],2005));
  expect(entranceDesign(b,e,2025).canopy?.cladding).toBe('siding');expect(entranceDesign(b,e,2025).kind).toBe('tower-brick');
 });
 it('avoids unstable shadow comparison on thin tower facades while keeping site-wall shadows',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:import('@babylonjs/core/Meshes/mesh').Mesh[]=[];
  try{
   const batch=new Batches(scene,meshes),mat=new StandardMaterial('test',scene);
   batch.add('tower-loggia-parapets','box',mat,Vector3.Zero(),Vector3.One());
   batch.add('tower-site-walls','box',mat,Vector3.Zero(),Vector3.One());
   batch.finish();
   expect(meshes[0].receiveShadows).toBe(false);expect(meshes[1].receiveShadows).toBe(true);
  }finally{scene.dispose();engine.dispose();}
 });
 it('uses the existing October4 generator for every modern16-floor tower without backdating it',()=>{
  // В‑37 and В‑38 carry their own façades (2026-12-23).
  const towers=data.buildings.filter(b=>b.floors.value===16&&b.appearance&&!b.address.startsWith('микрорайон В'));expect(towers).toHaveLength(11);
  for(const b of towers){
   const detail=towerDetailAt(b,2025)!;expect(detail.basis).toBe('october4');expect(detail.loggias!.bays).toBe(5);
   expect(detail.loggias!.edges).toEqual(b.appearance!.value.balconyEdges);
   expect(towerDetailAt(b,1985)).toBeUndefined();expect(towerDetailAt(b,2005)).toBeUndefined();expect(b.modelAsset).toBeUndefined();
   expect(buildingHTML(b,data.evidence,2025)).toContain('Наша модель Октябрьского');
  }
  for(const id of ['osm-way-44104622','osm-way-44104623'])expect(data.buildings.find(b=>b.id===id)!.entrances!.value).toHaveLength(2);
  // October4 commercial/terrain additions are not cloned to other addresses.
  expect(towers.filter(b=>b.towerDetail!.value.annexes?.length).map(b=>b.id)).toEqual(['osm-way-44104640']);
 });
 it('binds only the two attributed residential panel five-storey addresses, preserving historic fallback',()=>{
  expect(houses.map(b=>b.address).sort()).toEqual(['Спортивная улица, 7','Спортивная улица, 9',...EXTENSION_LOW].sort());
  for(const b of data.buildings){
   expect(!!lowPanelFor(b,2025,asset)).toBe(houses.includes(b));expect(lowPanelFor(b,2005,asset)).toBeUndefined();expect(lowPanelFor(b,1985,asset)).toBeUndefined();expect(lowPanelFor(b,2025)).toBeUndefined();
  }
  const broken=structuredClone(houses[0]);broken.lowPanelAsset!.value.stairFractions.reverse();expect(lowPanelFor(broken,2025,asset)).toBeUndefined();
 });
 it('fits all original corners, mapped staircase bays and the existing vertical profile',()=>{
  // Source porch envelope centres, measured before clipping; not idealised quarters.
  expect(asset.doors[0]).toBeCloseTo(.2887235,6);expect(asset.doors[1]).toBeCloseTo(.7818967,6);
  for(const b of houses){
   const v=b.lowPanelAsset!.value,[a,p,r,q]=v.corners.map(i=>b.footprint[i]);
   const probe=(x:number,y:number,z:number,block:number)=>lowPanelGeometry(b,asset,{material:1,positions:[x,y,z,x+.00001,y,z,x,y+.00001,z],uvs:[0,0,1,0,0,1],indices:[0,1,2]},block).positions.slice(0,3);
   for(const [x,z,block,corner] of [[0,0,0,a],[50,0,1,p],[0,12,0,q],[50,12,1,r]] as [number,number,number,number[]][]){const got=probe(x,0,z,block);expect(got[0]).toBeCloseTo(corner[0],5);expect(got[2]).toBeCloseTo(corner[1],5);}
   for(let block=0;block<2;block++)for(let j=0;j<2;j++){
    const got=probe(asset.doors[j]*asset.width,0,0,block),fraction=v.stairFractions[block*2+j];
    expect(got[0]).toBeCloseTo(a[0]+(p[0]-a[0])*fraction,5);expect(got[2]).toBeCloseTo(a[1]+(p[1]-a[1])*fraction,5);
    expect(Math.min(...b.entrances!.value.map(e=>Math.hypot(got[0]-e.position[0],got[2]-e.position[1])))).toBeLessThan(.02);
   }
   expect(probe(10,15,0,0)[1]).toBeCloseTo(buildingDatum(b).base+buildingProfile(b).bodyHeight,5);
  }
 });
 it('has outward facade normals and removes original entry projections, keeping balconies above ground',()=>{
  const b=houses[0],n=outwardNormal(b.footprint,3);let checked=0;
  for(const part of asset.parts){
   for(let i=0;i<part.positions.length;i+=3)if(part.positions[i+1]<3.599)expect(part.positions[i+2]).toBeGreaterThanOrEqual(-.000011);
   const g=lowPanelGeometry(b,asset,part,0);
   for(let i=0;i<g.indices.length;i+=3){
    const ids=g.indices.slice(i,i+3),ns=ids.map(i=>g.normals.slice(i*3,i*3+3));
    if(part.material===1&&ns.every(v=>Math.abs(v[1])<.001)&&ns[0][0]*n[0]+ns[0][2]*n[1]>.99)checked++;
   }
  }
  expect(checked).toBeGreaterThan(10);
 });
 it('preserves licensed source bytes, author/source credits and evidence links',()=>{
  const source=readFileSync('assets/buildings/low-panel/source.glb');expect(createHash('sha256').update(source).digest('hex')).toBe('67f79fdf3c3a482ef635aa260fd9ea278c05f5abcee8f7aa017fdfed72c41877');
  for(const b of houses){const html=buildingHTML(b,data.evidence,2025);expect(html).toContain('input_render.png');expect(html).toContain('creativecommons.org/licenses/by/4.0/');expect(data.evidence.some(e=>e.id==='input-render-low-panel-asset')).toBe(true);}
  expect(readFileSync('public/assets/buildings/low-panel/ATTRIBUTION.txt','utf8')).toContain('Changes:');
 });
});

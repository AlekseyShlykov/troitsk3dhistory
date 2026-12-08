import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {towerDetailAt} from '../src/buildings/tower';
import {entranceDesign} from '../src/buildings/entrance';
import {inPolygon} from '../src/world/math';
import {terrainHeight} from '../src/world/math';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {installElevation} from '../src/world/elevation';
import dem from '../public/data/elevation.json';
installElevation(dem);
const data=raw as unknown as WorldData;
const ids=['osm-relation-9604729','osm-way-44104643','osm-way-44104627','osm-way-44104628','osm-way-44104629','osm-way-44104665','osm-way-44104664'];
describe('seven tower panorama review',()=>{
 it('keeps new canopy caps below the first balcony slab at the actual terrain datum',()=>{
  for(const id of ids){const b=data.buildings.find(b=>b.id===id)!;
   // Authored site models replace the parametric porch; their canopies are checked in sirenevy15-site.test.ts.
   if(b.siteModel)continue;
   for(const e of b.entrances!.value){const c=e.design?.canopy;if(!c||!e.design?.modernOnly)continue;
    const top=terrainHeight(...e.position)+(c.height??e.design.landingHeight+2.5)+c.thickness+.08;
    expect(top,`${b.address} ${e.side}`).toBeLessThanOrEqual(buildingDatum(b).base+buildingProfile(b).levels[1]+.05);
   }
  }
 });
 it('keeps the October4 basis for every requested address without substituting a slab GLB',()=>{
  for(const id of ids){const b=data.buildings.find(b=>b.id===id)!;expect(towerDetailAt(b,2025)?.basis).toBe('october4');expect(b.floors.value).toBe(16);expect(b.modelAsset).toBeUndefined();expect(b.lowPanelAsset).toBeUndefined();expect(towerDetailAt(b,2005)).toBeUndefined();}
 });
 it('separates renovated Central20/22 bands from the original ribbed tower surfaces',()=>{
  for(const id of ids){const b=data.buildings.find(b=>b.id===id)!,lg=b.towerDetail!.value.loggias!;expect(!!lg.accentColors?.length).toBe(['osm-way-44104665','osm-way-44104664'].includes(id));}
 });
 it('adds only the observed Sirenevy5 arched commercial elevation',()=>{
  const b=data.buildings.find(b=>b.id==='osm-way-44104627')!;
  expect(b.towerDetail!.value.groundFloors!.filter(g=>g.kind==='arched-windows').reduce((n,g)=>n+g.count!,0)).toBe(4);
  expect(b.towerDetail!.value.groundFloors!.filter(g=>g.kind==='arched-windows').every(g=>g.edge===0)).toBe(true);
 });
 it('retains historic neutral entry geometry and places the photographed Central22 door on the northwest wall',()=>{
  const b=data.buildings.find(b=>b.id==='osm-way-44104664')!,e=b.entrances!.value.find(e=>e.side==='northwest-observed')!;
  expect(b.stairwells!.value).toBe(1);expect(e.label).toBe('');expect(e.noPlate).toBe(true);
  expect(inPolygon([e.position[0]+e.normal[0]*.3,e.position[1]+e.normal[1]*.3],b.footprint)).toBe(false);
  expect(inPolygon([e.position[0]-e.normal[0]*.3,e.position[1]-e.normal[1]*.3],b.footprint)).toBe(true);
  expect(entranceDesign(b,e,2025).wallColor).toBe('#a7b2b5');expect(entranceDesign(b,e,2005).wallColor).toBeUndefined();
  for(const id of ['osm-relation-9604729','osm-way-44104628']){const house=data.buildings.find(b=>b.id===id)!,entry=house.entrances!.value[0];expect(entranceDesign(house,entry,2025).vestibule).toBeDefined();expect(entranceDesign(house,entry,2005).vestibule).toBeUndefined();}
  expect(data.buildings.find(b=>b.id==='osm-relation-9604729')!.siteModel?.value.basis).toBe('sirenevy15-access-review-2026');
 });
});

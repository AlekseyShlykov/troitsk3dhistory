import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import source from '../data/raw/osm/entrance-nodes-2025.json';
import {snapshot,stageAt} from '../src/timeline/snapshot';
import {inPolygon} from '../src/world/math';
import {entranceDesign} from '../src/buildings/entrance';
import type {WorldData} from '../src/world/types';
const data=raw as unknown as WorldData;
describe('operator chronology and mapped staircase entrances',()=>{
 it('restores the seven evidenced older blocks without backdating modern renovation blocks',()=>{
  for(const [id,date,floors] of [[40478057,1967,5],[44104661,1966,5],[44104663,1966,5],[44104672,1968,9],[44104673,1967,9],[44104674,1967,5],[44104676,1968,9]]){
   const b=data.buildings.find(b=>b.osmId===id)!;expect(b.completed.value).toBe(date);expect(b.floors.value).toBe(floors);expect(b.floors.confidence).toBe('verified');
   for(const y of [1985,2005,2025])expect(stageAt(b,y)).toBe('complete');
   expect(b.appearance!.value.from).toBe(2025);expect(b.facadeWindows!.value.every(f=>f.from===2025)).toBe(true);
  }
  for(const id of [44104660,44104681])for(const y of [1985,2005])expect(stageAt(data.buildings.find(b=>b.osmId===id)!,y)).toBe('absent');
  expect(data.buildings.find(b=>b.osmId===44104663)!.stairwells).toBeUndefined(); // Passport contradicts itself:7/8.
 });
 it('uses the13 source nodes on the correct outward facade without inventing numbers or steps',()=>{
  for(const r of source.nodes){
   const b=data.buildings.find(b=>b.id===r.building)!,e=b.entrances!.value.find(e=>e.sourceNodeId===r.nodeId)!;
   expect(e.position).toEqual(r.position);expect(Math.hypot(...e.normal)).toBeCloseTo(1,5);
   expect(inPolygon([e.position[0]+e.normal[0],e.position[1]+e.normal[1]],b.footprint)).toBe(false);
   expect(inPolygon([e.position[0]-e.normal[0],e.position[1]-e.normal[1]],b.footprint)).toBe(true);
   expect(e.label).toBe('');expect(e.noPlate).toBe(true);expect(entranceDesign(b,e,2025).steps).toBe(0);
  }
  for(const [id,count] of [[40478057,6],[44104674,4],[44104672,1],[44104673,1],[44104676,1]]){const b=data.buildings.find(b=>b.osmId===id)!;expect(b.entrances!.value).toHaveLength(count);expect(b.stairwells!.value).toBe(count);}
 });
 it('preserves each sourced door position across all present periods',()=>{
  for(const year of [1985,2005,2025] as const)for(const b of snapshot(data,year))if(b.entrances?.value.some(e=>e.sourceNodeId))expect(b.entrances.value).toEqual(data.buildings.find(x=>x.id===b.id)!.entrances!.value);
 });
});

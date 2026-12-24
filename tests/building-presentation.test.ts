import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {buildingModelsAt,BUILDING_MODEL_YEAR,presentationAt} from '../src/buildings/presentation';
import {snapshot,stageAt} from '../src/timeline/snapshot';
import {lowPanelFor,type LowPanelAsset} from '../src/buildings/imported-low-panel';
import {towerDetailAt} from '../src/buildings/tower';
import {entranceDesign} from '../src/buildings/entrance';
import {buildingHTML} from '../src/historical-inspector/inspector';
const data=raw as unknown as WorldData;
const low=JSON.parse(readFileSync('public/assets/buildings/low-panel/five-floors.json','utf8')) as LowPanelAsset;

describe('shared2025 building appearance with independent historical presence',()=>{
 it('preserves dated inventories, footprints, completion stages and source attributes',()=>{
  const original=JSON.stringify(data);
  for(const [year,count] of [[1985,923],[2005,2157],[2025,2723]] as const){
   const historic=snapshot(data,year),models=buildingModelsAt(data,year);
   expect(models).toHaveLength(count);expect(models.map(b=>b.id)).toEqual(historic.map(b=>b.id));
   for(const [i,b] of models.entries()){
    expect(b.footprint).toEqual(historic[i].footprint);expect(b.completed).toEqual(historic[i].completed);
    expect(stageAt(b,year)).toBe(stageAt(historic[i],year));
   }
  }
  expect(JSON.stringify(data)).toBe(original);
  expect(buildingModelsAt(data,2005).some(b=>b.id==='osm-way-138973020')).toBe(false);
 });
 it('uses the same imported low model, tower details and porches at surviving old houses',()=>{
  const modern=new Map(buildingModelsAt(data,2025).map(b=>[b.id,b]));
  for(const year of [1985,2005] as const){
   const models=buildingModelsAt(data,year);
   for(const b of models){
    const source=modern.get(b.id);if(!source||presentationAt(b,year))continue;
    expect(b.facade).toEqual(source.facade);
    const tower=towerDetailAt(source,2025),period=tower?.loggias?.periods?.[year];
    const expected=period?{...tower,loggias:{...tower!.loggias,...period}}:tower;
    expect(towerDetailAt(b,BUILDING_MODEL_YEAR)).toEqual(expected);
    for(const entry of b.entrances?.value??[])expect(entranceDesign(b,entry,BUILDING_MODEL_YEAR)).toEqual(entranceDesign(source,entry,2025));
    if(b.lowPanelAsset)expect(lowPanelFor(b,BUILDING_MODEL_YEAR,low)).toBe(low);
   }
   // Shkolnaya 3/5/7/8 are dated 1968-69 (registry); former Sportivnaya 3/5 stood until about 2024.
   expect(models.filter(b=>lowPanelFor(b,BUILDING_MODEL_YEAR,low)).map(b=>b.address).sort()).toEqual(['Спортивная улица, 7','Спортивная улица, 9','Школьная улица, 3','Школьная улица, 5','Школьная улица, 7','Школьная улица, 8','Спортивная улица, 3 (пятиэтажка 1-515, снесена)','Спортивная улица, 5 (пятиэтажка 1-515, снесена)'].sort());
  }
 });
 it('shows author credits and explains the visual convention in historical inspectors',()=>{
  const b=buildingModelsAt(data,1985).find(b=>b.lowPanelAsset)!;
  const html=buildingHTML(b,data.evidence,1985);
  expect(html).toContain('input_render.png');expect(html).toContain('creativecommons.org/licenses/by/4.0/');
  expect(html).toContain('Модель 2025 года применяется во всех эпохах');
  expect(html).toContain('историческая отделка этим не подтверждается');
 });
});

import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import type {WorldData} from '../src/world/types';
import {about,lean} from '../scripts/city/lean.mjs';
import {buildingModelsAt} from '../src/buildings/presentation';
import {buildingHTML} from '../src/historical-inspector/inspector';
import {HouseSources} from '../src/historical-inspector/sources';
import {recorded} from '../src/world/contents';
import {lampLayout} from '../src/environment/lamp-layout';
import {roadsAt} from '../src/timeline/environment';

const read=():WorldData=>JSON.parse(readFileSync('public/data/world.json','utf8')),whole=read(),slim=lean(whole),apart=JSON.parse(JSON.stringify(about(whole)));
/** Without notes, and with sources only counted as there or not there. */
const bare=(v:unknown)=>JSON.stringify(v,(k,x)=>['note','geometryNote'].includes(k)?undefined:k==='evidence'&&Array.isArray(x)?x.length>0:x);
describe('city data without its notes',()=>{
  it('is half as long and leaves the data itself as it was',()=>{
    expect(JSON.stringify(slim).length).toBeLessThan(JSON.stringify(whole).length*.72);
    expect(JSON.stringify(whole)).toBe(JSON.stringify(read()));expect(slim.evidence).toEqual([]);
    expect(JSON.stringify(slim)).not.toContain('"note"');
  });
  for(const year of [1985,2005,2025] as const)it('shows the same city in '+year,()=>{
    const houses=buildingModelsAt(whole,year),same=buildingModelsAt(slim,year);
    expect(same.map(b=>b.id)).toEqual(houses.map(b=>b.id));expect(bare(same)).toBe(bare(houses));
    expect(bare(recorded(slim,year,[]))).toBe(bare(recorded(whole,year,[])));
    expect(bare(roadsAt(slim,year))).toBe(bare(roadsAt(whole,year)));
    expect(JSON.stringify(lampLayout(slim,year,()=>true))).toBe(JSON.stringify(lampLayout(whole,year,()=>true)));
  });
  it('tells about a house what the whole data tell',async()=>{
    let loads=0;const sources=new HouseSources(slim,async()=>{loads++;return apart;});
    for(const year of [1985,2005,2025] as const){
      const full=buildingModelsAt(whole,year),short=buildingModelsAt(slim,year);
      for(let i=0;i<full.length;i+=year===2025?9:23){const {house,evidence}=await sources.of(short[i],year);expect(buildingHTML(house,evidence,year)).toBe(buildingHTML(full[i],whole.evidence,year));}
    }
    expect(loads).toBe(1);
  });
  it('asks again after the connection was lost',async()=>{
    let loads=0;const sources=new HouseSources(slim,async()=>{if(!loads++)throw Error('offline');return apart;}),b=buildingModelsAt(slim,2025)[0];
    await expect(sources.of(b,2025)).rejects.toThrow('offline');expect((await sources.of(b,2025)).evidence.length).toBeGreaterThan(1000);
    // With the whole data at hand nothing is loaded.
    expect(await new HouseSources(whole).of(b,2025)).toEqual({house:b,evidence:whole.evidence});
  });
});

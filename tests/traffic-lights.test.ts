import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {trafficLightsAt} from '../src/environment/traffic-lights';
import {isFramed} from '../src/environment/fences';
import {roadDistance} from '../src/environment/generator';
import {roadsAt} from '../src/timeline/environment';
import {roadsNear} from './helpers/near';
import type {Fence,WorldData} from '../src/world/types';

const data=JSON.parse(readFileSync('public/data/world.json','utf8')) as WorldData;
const carriageways=['trunk','primary','secondary','tertiary','residential','unclassified','service','living_street'];

describe('traffic lights',()=>{
  it('stand only at signals that a dated panorama confirms',()=>{
    const known=new Map(data.evidence.map(e=>[e.id,e]));
    expect(trafficLightsAt(data,1985)).toEqual([]);
    for(const y of [2005,2025] as const){
      const list=trafficLightsAt(data,y);
      expect(new Set(list.map(t=>t.id.replace(/-\d+-\d+$/,''))).size,String(y)).toBe(y===2025?7:6);
      for(const t of list){expect(t.confidence).toBe('inferred');expect(t.evidence.some(id=>known.get(id)?.kind==='panorama'),t.id).toBe(true);}
    }
  });
  it('keep every post off the carriageway, within reach of the road it serves and facing along it',()=>{
    for(const y of [2005,2025] as const){
      const near=roadsNear(roadsAt(data,y).filter(r=>carriageways.includes(r.kind)),16);
      for(const t of trafficLightsAt(data,y)){
        const d=roadDistance(t.position,near(t.position));
        expect(d,t.id).toBeGreaterThan(.2);expect(d,t.id).toBeLessThan(6);
        // Stepping from the post to the driver's left leads onto the road.
        const across=[1,2,3,4,5,6,7,8].map(step=>[t.position[0]+Math.cos(t.yaw)*step,t.position[1]-Math.sin(t.yaw)*step] as [number,number]);
        expect(Math.min(...across.map(p=>roadDistance(p,near(p)))),t.id).toBeLessThan(0);
      }
    }
  });
});
describe('concrete fences',()=>{
  it('draws tall grey panels with frames and leaves parapets, brick and retaining walls plain',()=>{
    const f=(p:Partial<Fence>)=>isFramed({style:'concrete',height:2.2,color:'#aaa599',...p} as Fence);
    expect([f({}),f({color:'#a9cdc8'}),f({height:.9}),f({color:'#8f5540'}),f({smooth:true})]).toEqual([true,true,false,false,false]);
  });
});

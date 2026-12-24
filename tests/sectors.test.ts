import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {boxOf,recorded,share,type Contents} from '../src/world/contents';
import {openLayout,packLayout,type Layout} from '../src/world/layout';
import {grow,rectDistance,sectorKey,sectorRect,sectorsTouching,SECTOR,type Rect} from '../src/environment/sector';
import {buildingModelsAt} from '../src/buildings/presentation';
import type {WorldData,Year} from '../src/world/types';

const data:WorldData=JSON.parse(readFileSync('public/data/world.json','utf8'));
describe('the city by sectors',()=>{
  it('finds the sector of a point and every sector that a box touches',()=>{
    for(const [x,z] of [[0,0],[-.1,287.9],[288,-288],[1234.5,-4321]]){
      const box=sectorRect(sectorKey(x,z));
      expect(rectDistance(box,x,z)).toBe(0);expect(box[2]-box[0]).toBe(SECTOR);
      expect(sectorsTouching([x,z,x,z])).toEqual([sectorKey(x,z)]);
    }
    expect(sectorsTouching([-1,-1,1,1]).sort()).toEqual(['-1:-1','-1:0','0:-1','0:0'].sort());
    expect(rectDistance([0,0,10,10],13,14)).toBe(5);
    const box:Rect=[Infinity,Infinity,-Infinity,-Infinity];
    grow(box,[3,4]);expect(box).toEqual([3,4,3,4]);grow(box,[1,6,2,9]);expect(box).toEqual([1,4,3,9]);
  });
  for(const year of [1985,2005,2025] as Year[])it('gives every recorded thing of '+year+' to exactly one part, which reaches all of it',()=>{
    const all=recorded(data,year,buildingModelsAt(data,year)),parts=share(all);
    let shared=0;
    for(const kind of Object.keys(all) as (keyof Contents)[]){
      const given=[...parts.values()].flatMap(p=>p.contents[kind] as unknown[]);
      expect(given.length,kind).toBe(all[kind].length);expect(new Set(given)).toEqual(new Set(all[kind] as unknown[]));shared+=given.length;
    }
    expect(shared).toBeGreaterThan(1500);
    const loose:string[]=[];
    for(const {reach} of parts.values())expect(reach.every(Number.isFinite)).toBe(true);
    for(const [key,{contents,reach}] of parts)for(const kind of Object.keys(contents) as (keyof Contents)[])for(const item of contents[kind]){
      const b=boxOf(kind,item as never);
      if(b[0]<reach[0]||b[1]<reach[1]||b[2]>reach[2]||b[3]>reach[3])loose.push(key+' '+kind);
      // What is not a part of its own never sticks out by more than half its own size.
      if(!key.startsWith('long:')&&rectDistance(sectorRect(key),(b[0]+b[2])/2,(b[1]+b[3])/2)>0)loose.push('away '+key+' '+kind);
    }
    expect(loose).toEqual([]);
  });
  it('writes and reads back where trees, lamps and cars stand',()=>{
    const layout:Layout={trees:{at:[3,4,9,120],kind:[0,2,1,2],height:[1,1.15,.9,1],withheld:['tree-1']},
      lamps:[{id:'lamp-1',position:[12.345,-6.5],yaw:1.571,style:'slim',basis:'observed',y:.25}],
      globes:[{x:1,y:2.5,z:-3,radius:9}],
      cars:[{id:'car-1',model:'sedan',texture:'red',position:[5,6.25],yaw:-.70711,road:'r1'},{id:'car-2',model:'van',texture:'blue',position:[7,8],yaw:0,parking:'p1'}] as Layout['cars']};
    expect(openLayout(packLayout(layout))).toEqual(layout);
  });
});

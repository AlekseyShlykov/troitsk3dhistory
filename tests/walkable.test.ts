import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import {inPolygon} from '../src/world/math';
import type {WorldData,Point} from '../src/world/types';

const data=raw as unknown as WorldData;
const areas=data.meta.playableAreas!;
const b=data.meta.bounds;
const inBounds=([x,z]:Point)=>x>b[0]+1&&x<b[2]-1&&z>b[1]+1&&z<b[3]-1;
const covered=(p:Point)=>!inBounds(p)||areas.some(a=>inPolygon(p,a));

describe('доступная территория',()=>{
 it('покрывает каждый дом и двор вокруг него в 15 м',()=>{
  const out:string[]=[];
  for(const h of data.buildings){
   const c=h.footprint.reduce((s,p)=>[s[0]+p[0]/h.footprint.length,s[1]+p[1]/h.footprint.length],[0,0]) as Point;
   for(const p of h.footprint){
    const d=Math.hypot(p[0]-c[0],p[1]-c[1])||1;
    if(!covered(p)||!covered([p[0]+(p[0]-c[0])/d*15,p[1]+(p[1]-c[1])/d*15]))out.push(h.id);
   }
  }
  expect([...new Set(out)]).toEqual([]);
 });
 it('покрывает лес, тропы и дороги',()=>{
  const out:string[]=[];
  for(const l of data.land)if(['wood','forest'].includes(l.kind))for(const p of l.points)if(!covered(p))out.push(l.id);
  for(const r of data.roads)for(const p of r.points)if(!covered(p))out.push(r.id);
  expect([...new Set(out)]).toEqual([]);
 });
 it('не оставляет закрытых мест между городом и Калужским шоссе',()=>{
  // The grounds of ТРИНИТИ and the woods around them were closed until they were built (2026-12-24).
  const out:string[]=[];
  for(let x=700;x<1700;x+=50)for(let z=1200;z<2300;z+=50)if(!covered([x,z]))out.push(x+','+z);
  expect(out).toEqual([]);
 });
});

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
 it('оставляет закрытой территорию ТРИНИТИ к востоку от Октябрьского',()=>{
  // (1200,1900) opened with the Садовая and Вишнёвая houses (2026-12-23).
  for(const p of [[850,1400],[1000,1500],[1150,1650]] as Point[])expect(covered(p),String(p)).toBe(false);
 });
});

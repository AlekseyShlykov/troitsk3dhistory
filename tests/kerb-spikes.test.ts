import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {roadsAt} from '../src/timeline/environment';
import {stripQuads} from '../src/environment/surfaces';

const data=raw as unknown as WorldData;
const segDist=(p:number[],a:number[],b:number[])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz)||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
describe('kerb strips stay along their route',()=>{
 it('no kerb vertex spikes more than 1 m beyond the kerb line at sharp joins',()=>{
  let bad=0,total=0;
  for(const y of [1985,2005,2025] as const)for(const r of roadsAt(data,y)){
   const s=r.crossSection;if(!s?.kerbSides?.length)continue;
   const kw=s.kerbWidth??.18;
   for(const side of s.kerbSides){
    for(const q of stripQuads(r.points,kw,0,(side==='left'?1:-1)*(r.width/2+kw/2)))for(const p of q.points){
     total++;const d=Math.min(...r.points.slice(1).map((b,i)=>segDist(p,r.points[i],b)));if(d>r.width/2+kw+1)bad++;
    }
   }
  }
  expect(total).toBeGreaterThan(1000);expect(bad).toBe(0);
 },60000);
});

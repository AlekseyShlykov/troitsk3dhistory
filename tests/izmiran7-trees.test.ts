import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import type {Batches} from '../src/environment/batch';
import type {Point,WorldData,Year} from '../src/world/types';
import {vegetation} from '../src/environment/generator';
import {snapshot} from '../src/timeline/snapshot';
import {CollisionWorld} from '../src/player/collision';
import {inPolygon} from '../src/world/math';

const data=raw as unknown as WorldData,fence=data.land.find(l=>l.id==='osm-way-138973018')!.points;
const house=data.buildings.find(b=>b.id==='osm-way-44104675')!;
describe('the wood on the ИЗМИРАН ground, Юбилейная 7 (owner 2026-12-31)',()=>{
  for(const year of [1985,2005,2025] as Year[])it('fills the ground from fence to fence in '+year,()=>{
    const trees=vegetation(data,snapshot(data,year),year,.6,{add:()=>{}} as unknown as Batches,{},new CollisionWorld()).filter(t=>inPolygon(t.position,fence));
    expect(trees.length).toBeGreaterThan(440);
    expect(trees.reduce((sum,t)=>sum+t.size,0)/trees.length).toBeGreaterThan(14);
    // No opening wider than about 20 m, but for the yard of the house and, in 1985, the grass by the street.
    const middle:Point=[house.footprint.reduce((s,p)=>s+p[0],0)/4,house.footprint.reduce((s,p)=>s+p[1],0)/4];
    for(let x=320;x<510;x+=6)for(let z=445;z<676;z+=6){
      const p:Point=[x,z];if(!inPolygon(p,fence)||Math.hypot(x-middle[0],z-middle[1])<36||year===1985&&x>455&&z>560)continue;
      expect(trees.some(t=>Math.hypot(t.position[0]-x,t.position[1]-z)<10),p.join()).toBe(true);
    }
    // This wood leaves the drive from the gate and the yard open (a few trees of the 2010 panorama stand there in 2005); the house stands free.
    for(const p of [[462,614],[452,604],[440,597]] as Point[])expect(trees.some(t=>!t.id.startsWith('g05-')&&Math.hypot(t.position[0]-p[0],t.position[1]-p[1])<2),p.join()).toBe(false);
    expect(trees.some(t=>inPolygon(t.position,house.footprint))).toBe(false);
  });
  it('is recorded as an inference with its sources',()=>{
    const land=data.land.filter(l=>l.id.startsWith('izmiran7-')),trees=data.environment!.trees!.filter(t=>t.id.startsWith('izmiran7-'));
    expect(land).toHaveLength(3);expect(trees.length).toBeGreaterThan(800);
    const known=new Set(data.evidence.map(e=>e.id));
    for(const e of [...land.flatMap(l=>l.periods!),...trees]){expect(e.confidence).toBe('inferred');for(const id of e.evidence!)expect(known.has(id),id).toBe(true);}
  });
});

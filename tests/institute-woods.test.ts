import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import grounds from '../data/overrides/institute-woods-2026-12-25.json';
import type {Point,WorldData,Year} from '../src/world/types';
import {landAt} from '../src/timeline/environment';
import {inPolygon} from '../src/world/math';

const data=raw as unknown as WorldData;
/** Hectares under wood inside an outline, counted on a grid of eight metres; also what of `than` is missing. */
function wood(ring:Point[],year:Year,than?:Year){
  const list=(y:Year)=>landAt(data,y).filter(l=>['wood','forest'].includes(l.kind)).map(l=>({l,b:[Math.min(...l.points.map(p=>p[0])),Math.min(...l.points.map(p=>p[1])),Math.max(...l.points.map(p=>p[0])),Math.max(...l.points.map(p=>p[1]))]}));
  const own=list(year),other=than?list(than):[],covered=(set:typeof own,p:Point)=>set.some(({l,b})=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&inPolygon(p,l.points)&&!l.holes?.some(h=>inPolygon(p,h)));
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);let area=0,lost=0;
  for(let x=Math.min(...xs)+4;x<Math.max(...xs);x+=8)for(let z=Math.min(...zs)+4;z<Math.max(...zs);z+=8){
    if(!inPolygon([x,z],ring))continue;const here=covered(own,[x,z]);
    if(here)area++;else if(than&&covered(other,[x,z]))lost++;
  }
  return {area:area*.0064,lost:lost*.0064};
}
describe('woods on the grounds of ТРИНИТИ, ФИАН and ИЯИ (owner 2026-12-25)',()=>{
  for(const [key,{points}] of Object.entries(grounds.territories))it(key+' has the more wood the earlier the year',()=>{
    const ring=points as Point[],now=wood(ring,2025),then=wood(ring,2005,2025),before=wood(ring,1985,2005);
    expect(then.area).toBeGreaterThan(now.area);expect(before.area).toBeGreaterThan(then.area*1.05);
    // What stands later stood already, but for the places that are known to have been built on, dug up or fenced.
    expect(then.lost).toBeLessThan(now.area*.09);expect(before.lost).toBeLessThan(then.area*.09);
  });
  it('is recorded as an inference from the owner',()=>{
    const added=data.land.filter(l=>l.id.startsWith('institute-wood-'));expect(added.length).toBeGreaterThan(20);
    for(const l of added)for(const p of l.periods!){expect(p.confidence).toBe('inferred');expect(p.evidence).toContain('institute-woods-owner-2026-12-25');expect(p.year).not.toBe(2025);}
  });
});

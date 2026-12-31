import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import {eraGeometry} from '../src/buildings/era-model';
import type {Point,WorldData} from '../src/world/types';

const data=raw as unknown as WorldData,house=(id:string)=>data.buildings.find(b=>b.id===id)!;
const segment=(p:Point,a:Point,b:Point)=>{const x=b[0]-a[0],z=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)));return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-z*t);};
const toLine=(p:Point,line:Point[])=>Math.min(...line.slice(1).map((b,i)=>segment(p,line[i],b)));
const inside=(p:Point,ring:Point[])=>ring.reduce((r,a,i)=>{const b=ring.at(i-1)!;return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!r:r;},false);

describe('residents\' remarks on GitHub',()=>{
  it('issue 2: Центральная 5 stands in every era on dated photographs',()=>{
    const b=house('osm-way-92370796');
    expect(b.observedPeriods).toEqual([1985,2005,2025]);
    const early=b.presencePeriods!.find(p=>p.year===1985)!;
    expect(early.confidence).toBe('inferred');expect(early.evidence).toContain('pastvu-central5-1955-2000');
  });
  it('issue 1: the kindergarten fence follows the path by the White House and the store stands inside along it',()=>{
    const shed=house('reference-kg1-shed'),white=house('osm-way-27950159');
    expect(shed.observedPeriods).toEqual([1985,2005,2025]);
    const angle=(a:Point,b:Point)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
    expect(Math.abs(angle(shed.footprint[0],shed.footprint[1])-angle(white.footprint[2],white.footprint[3]))).toBeLessThan(3);
    for(const year of [1985,2005,2025]){
      const fences=data.environment!.fences!.filter(f=>/^kg1-fence|44104667/.test(f.id)&&f.from<=year&&f.to>=year);
      expect(fences).toHaveLength(1);
      const ring=fences[0].points,path=data.roads.find(r=>r.id==='osm-way-144324775')!,line=path.periods!.find(p=>p.year===year)!.points??path.points;
      for(const p of shed.footprint){expect(inside(p,ring)).toBe(true);expect(toLine(p,ring)).toBeGreaterThan(3);}
      // Only a strip with trees fits between the path and the fence, along the whole White House.
      const [a,b]=[white.footprint[2],white.footprint[3]];
      for(const k of [.2,.5,.8]){
        const p:Point=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
        expect(toLine(p,ring)).toBeLessThan(18);expect(toLine(p,ring)-toLine(p,line)).toBeLessThan(5);expect(toLine(p,ring)).toBeGreaterThan(toLine(p,line));
      }
    }
  });
  it('lights the upper side of pitched roofs: the underside is drawn first and lower',()=>{
    for(const id of ['osm-way-92370796','osm-way-27950159']){
      const {p,n,i}=eraGeometry(house(id),2025)!.buffers.get('roof')!;let up=0;
      for(let k=0;k<i.length;k+=6){ // pairs: underside, then the same plane from above
        const under=[i[k],i[k+1],i[k+2]],over=[i[k+3],i[k+4],i[k+5]],mean=(v:number[])=>v.reduce((s,j)=>s+p[j*3+1],0)/3;
        expect(n[under[0]*3+1]).toBeLessThan(0);expect(n[over[0]*3+1]).toBeGreaterThan(0);
        expect(mean(over)).toBeGreaterThan(mean(under));up++;
      }
      expect(up).toBeGreaterThan(3);
    }
  });
});

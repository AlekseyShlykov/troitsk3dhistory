import {describe,expect,it} from 'vitest';
import {cottageBlocks,cottageGeometry,cottageLook,type Cottage,type CottageModel} from '../src/buildings/cottage';
import type {Building,Point} from '../src/world/types';

const look={wall:['boards','#5d7f66'] as ['boards',string],roof:'#7a4336',trim:'#e6e3da'};
const L:Point[]=[[0,0],[9,0],[9,3],[12,3],[12,7],[9,7],[9,8],[0,8]];
const turned=(ring:Point[],a:number):Point[]=>ring.map(([x,z])=>[x*Math.cos(a)-z*Math.sin(a)+40,x*Math.sin(a)+z*Math.cos(a)-25]);
const house=(ring:Point[],model:CottageModel,looks:Cottage['looks']={'2025':look})=>({id:'c-'+model,footprint:ring,height:{value:4.6},floors:{value:1},
  cottage:{value:{model,looks,street:[0,-1]},confidence:'inferred',evidence:['t']}}) as unknown as Building;

describe('small-house models',()=>{
  it('splits an outline into the main block and its veranda',()=>{
    for(const a of [0,.6,2.1])for(const ring of [turned(L,a),turned(L,a).reverse()]){
      const blocks=cottageBlocks(ring),size=blocks.map(b=>[b.u[1]-b.u[0],b.v[1]-b.v[0]].sort((p,q)=>q-p));
      expect(blocks).toHaveLength(2);
      expect(size[0][0]).toBeCloseTo(9,5);expect(size[0][1]).toBeCloseTo(8,5);
      expect(size[1][0]).toBeCloseTo(4,5);expect(size[1][1]).toBeCloseTo(3,5);
    }
  });
  it('keeps every model closed, finite, near its outline and facing outward',()=>{
    for(const model of ['A','B','C','D','E'] as const)for(const kind of ['boards','logs','siding','brick','render'] as const)for(const ring of [turned(L,.7),turned(L,.7).reverse(),turned([[0,0],[6,0],[6,5],[0,5]],2)]){
      const g=cottageGeometry(house(ring,model,{'2025':{...look,wall:[kind,'#aa8866']}}),2025);
      for(const b of [g.lines,g.brick]){
        expect(b.p.every(Number.isFinite)&&b.uv.every(Number.isFinite)&&b.n.every(Number.isFinite)).toBe(true);
        expect(b.uv.length/2).toBe(b.p.length/3);expect(b.c.length/4).toBe(b.p.length/3);
        const [x0,x1]=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0]))];
        let stray=0,turnedIn=0;
        for(let i=0;i<b.p.length;i+=3)if(!(b.p[i]>x0-2&&b.p[i]<x1+2&&b.p[i+1]<11.5))stray++;
        for(let i=0;i<b.i.length;i+=3){
          const [p,q,r]=b.i.slice(i,i+3).map(k=>b.p.slice(k*3,k*3+3)),n=b.n.slice(b.i[i]*3,b.i[i]*3+3);
          const u=q.map((v,k)=>v-p[k]),w=r.map((v,k)=>v-p[k]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...c);
          if(l<1e-6)continue;
          // Babylon's left-handed front faces run against the algebraic normal.
          if(!((c[0]*n[0]+c[1]*n[1]+c[2]*n[2])/l<-.98))turnedIn++;
        }
        expect([stray,turnedIn],model+' '+kind).toEqual([0,0]);
      }
      expect(g.brick.i.length>0).toBe(kind==='brick');
    }
  });
  it('dates the colours only',()=>{
    const c=house(L,'A',{'1985':{...look,roof:'#444444'},'2025':look}).cottage!.value;
    expect(cottageLook(c,1985).roof).toBe('#444444');expect(cottageLook(c,2005)).toBe(c.looks['2025']);
    const b=house(L,'A',c.looks);
    expect(cottageGeometry(b,1985).lines.p).toEqual(cottageGeometry(b,2025).lines.p);
  });
});

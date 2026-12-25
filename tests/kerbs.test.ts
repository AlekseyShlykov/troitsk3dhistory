import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import type {Road,WorldData} from '../src/world/types';
import {roadsAt} from '../src/timeline/environment';
import {crossSection,isPedestrian,isUnpaved,stripHeight} from '../src/environment/surfaces';
import {streetGround} from '../src/environment/street-ground';
import {resolveSurfaces} from '../src/environment/surface-layout';

const data=raw as unknown as WorldData;
/** Lines that only carry road paint have no paving of their own. */
const helper=(r:Road,year:number)=>r.width<.8||(r.periods?.find(p=>p.year===year)?.note??'').includes('без своего покрытия');
describe('kerbs of the hard-surfaced ways (owner 2026-12-25)',()=>{
  for(const year of [1985,2005,2025] as const)it('edges every paved road and walk and no dirt road in '+year,()=>{
    const ways=roadsAt(data,year);expect(ways.length).toBeGreaterThan(1000);
    const paved=ways.filter(r=>r.kind!=='steps'&&!isUnpaved(r)),bare=paved.filter(r=>!crossSection(r).kerbSides?.length&&!helper(r,year));
    expect(bare.map(r=>r.id)).toEqual([]);
    expect(paved.filter(r=>crossSection(r).kerbSides?.length===1).map(r=>r.id)).toEqual([]);
    expect(ways.filter(r=>isUnpaved(r)&&crossSection(r).kerbSides?.length).map(r=>r.id)).toEqual([]);
    expect(paved.filter(r=>helper(r,year)&&crossSection(r).kerbSides?.length).map(r=>r.id)).toEqual([]);
    // The stone stands above the asphalt, if only by a finger where photographs show no raised kerb.
    for(const r of paved)if(!isPedestrian(r)&&!helper(r,year)){const s=crossSection(r);expect(s.kerbLift-s.lift,r.id).toBeGreaterThan(.02);}
  });
  it('says where the stone is the rule and not an observation',()=>{
    for(const r of [...data.roads,...data.environment!.paths])for(const p of r.periods??[])if(p.evidence.includes('kerbs-owner-2026-12-25')){
      expect(p.confidence).not.toBe('verified');expect(p.note).toMatch(/по правилу автора проекта/i);
    }
  });
  it('shows the stone between the asphalt and a sandy shoulder, and leaves it out where a paved walk comes in',()=>{
    const road={id:'r',name:'',kind:'trunk',width:8,surface:'asphalt',points:[[0,0],[60,0]],crossSection:{lift:.035,kerbSides:['left','right'],kerbWidth:.16,kerbLift:.065,kerbsYield:true}} as unknown as Road;
    const covered=(surface:string,points:Road['points'],width:number)=>{
      const kerbs=resolveSurfaces(streetGround([road,{id:'w',name:'',kind:'path',width,surface,points} as Road]).layers).layers.filter(l=>l.material==='curb'&&l.id.startsWith('r-')).flatMap(l=>l.quads);
      return Array.from({length:59},(_,i)=>i+.5).filter(x=>kerbs.some(q=>stripHeight(q,x,4.08)!==null)).length;
    };
    expect(covered('sand',[[0,5],[60,5]],2.2)).toBe(59);
    expect(covered('asphalt',[[30,1],[30,20]],2)).toBeLessThan(59);
  });
  it('leaves the stone that was seen and drops only the added one beside a car park',()=>{
    const park=(z:number)=>({points:[[0,z],[40,z],[0,z+3],[40,z+3]] as Road['points'],y:[.03,.03,.03,.03],bounds:[0,z,40,z+3]}) as never;
    const road={id:'r',name:'',kind:'secondary',width:8,surface:'asphalt',points:[[0,0],[40,0]],crossSection:{lift:.035,kerbSides:['left','right'],kerbWidth:.18,kerbLift:.17,kerbsYield:'right'}} as unknown as Road;
    const sides=streetGround([road],[park(4.3),park(-7.3)]).layers.filter(l=>l.material==='curb'&&l.quads.length).map(l=>l.id);
    expect(sides).toEqual(['r-curb-left']);
  });
  it('puts no stone between two lanes, but along their outer edges',()=>{
    const lane=(id:string,z:number):Road=>({id,name:'',kind:'residential',width:4,surface:'asphalt',points:[[0,z],[40,z]],crossSection:{lift:.035,kerbSides:['left','right'],kerbWidth:.18,kerbLift:.17,kerbsYield:true}} as Road);
    for(const gap of [0,.1,.3]){
      const kerbs=streetGround([lane('a',0),lane('b',4+gap)]).layers.filter(l=>l.material==='curb').flatMap(l=>l.quads);
      const at=kerbs.map(q=>(q.bounds[1]+q.bounds[3])/2);
      expect(at.filter(z=>z>1.9&&z<2.2+gap),String(gap)).toEqual([]);
      expect(at.some(z=>z<-2)).toBe(true);expect(at.some(z=>z>6)).toBe(true);
    }
  });
});

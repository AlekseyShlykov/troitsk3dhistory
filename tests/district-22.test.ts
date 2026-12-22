import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData,Road,Point} from '../src/world/types';
import {inPolygon,nearestOnSegment} from '../src/world/math';
import {roadsAt,fencesAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import {streetGround} from '../src/environment/street-ground';
import {resolveSurfaces} from '../src/environment/surface-layout';
import {stripHeight} from '../src/environment/surfaces';
import {stopPoint,stopsAt} from '../src/environment/stops';
import {eraGeometry,eraPalette} from '../src/buildings/era-model';
import {groundPlan} from '../src/environment/ground-plan';

const data=raw as unknown as WorldData;
const years=[1985,2005,2025] as const;
function clearance(p:Point,r:Road){
  return Math.min(...r.points.slice(1).map((b,i)=>{
    const q=nearestOnSegment(p,r.points[i],b);
    return Math.hypot(p[0]-q[0],p[1]-q[1])-r.width/2;
  }));
}

describe('Дворовые покрытия и примыкания',()=>{
  it('сводит короткий подход к отметке тротуара независимо от порядка загрузки',()=>{
    const through:Road={id:'main',kind:'footway',surface:'asphalt',name:'',width:3,
      points:[[-48,0],[48,0]],crossSection:{lift:.055,kerbSides:['left','right']}};
    const spur:Road={...through,id:'branch',width:1.75,points:[[-.4,-5],[.4,0]],
      crossSection:{lift:.15,kerbSides:['left','right']}};
    for(const input of [[spur,through],[through,spur]]){
      const {layers}=resolveSurfaces(streetGround(input).layers);
      const at=(p:Point)=>layers.filter(l=>l.quads.some(q=>stripHeight(q,...p)!==null)).map(l=>l.id);
      expect(at([.22,-.44])).toEqual(['main']);
      expect(at([.11,-1.57])).toEqual(['branch']);
      const joins=layers.find(l=>l.id==='branch')!.quads.flatMap(q=>
        q.heights.filter((_,i)=>Math.abs(q.points[i][1]+1.5)<.00001));
      expect(joins.length).toBeGreaterThan(1);
      for(const h of joins)expect(h).toBeCloseTo(.055,4);
    }
  });
  it('не прерывает дорожку плитой, песком или бордюром у входа',()=>{
    const road:Road={id:'walk',kind:'footway',name:'',points:[[-41,0],[40,0]],width:3,surface:'asphalt',
      periods:[{year:2025,confidence:'inferred',evidence:['test'],note:'probe'}]};
    for(const style of ['slabs','sand','rubber','asphalt']){
      const test={...data,roads:[road],environment:{paths:[],removed_ids:[],objects:[],spaces:[{
        id:'other',name:'',style,from:2025,to:2025,lift:.15,points:[[-2,-10],[1,-10],[3,.7],[0,.7]]
      }]}} as unknown as WorldData;
      const {layers}=groundPlan(test,2025,[],new Map(),{layers:[],parts:[],decks:[],colliders:[]});
      expect(layers.filter(l=>l.quads.some(q=>stripHeight(q,.31,-.27)!==null)).map(l=>l.id)).toEqual(['walk']);
    }
  });
  it('держит игровые комплексы внутри ограды, а ограду в стороне от дорог',()=>{
    const ways=roadsAt(data,2025);
    for(const [street,index] of [['shkolnaya',3],['lesnaya',0]] as const){
      const f=fencesAt(data,2025).find(r=>r.id==='st-'+street+'-fence-'+index+'-2025')!;
      expect(f.gaps).toHaveLength(1);
      expect(f.gaps![0].end-f.gaps![0].start).toBeCloseTo(3);
      const items=data.environment!.objects.filter(o=>o.id.startsWith('st-'+street+'-play-2-2025'));
      const s=items.find(r=>r.kind==='play-surface')!;
      for(const o of items)expect(inPolygon(o.position,f.points),o.id).toBe(true);
      const [x,z]=f.points[0],[u,v]=f.points[1];
      expect(Math.atan2(z-v,u-x)).toBeCloseTo(s.yaw!,3);
      expect(Math.hypot(x-u,z-v)).toBeCloseTo(s.width!,2);
      for(let i=1;i<f.points.length;i++)for(let j=0;j<=20;j++){
        const [x,z]=f.points[i-1],[u,v]=f.points[i];
        const p:Point=[x+(u-x)*j/20,z+(v-z)*j/20];
        expect(ways.every(r=>clearance(p,r)>.1),street+' '+p).toBe(true);
      }
    }
  });
  it('не возвращает велосипедные дорожки к прежней границе карты',()=>{
    for(const id of ['520796550','521736541']){
      const {points}=roadsAt(data,2025).find(r=>r.id==='osm-way-'+id)!;
      expect(points.at(-1)![1]).toBeGreaterThan(1400);
      expect(points.at(-1)![1]).toBeGreaterThan(points.at(-2)![1]);
    }
  });
  for(const year of years)it('проверяет остановки, дворец и здания у площади '+year,()=>{
    const roads=roadsAt(data,year).filter(r=>r.kind==='secondary');
    for(const stop of stopsAt(data,year).filter(s=>s.id.startsWith('bus-stop-')||s.id.startsWith('okt-ne-stop-'))){
      const point=stopPoint(stop,0,stop.platformOffset!+stop.platformDepth/2);
      const d=Math.min(...roads.map(r=>clearance(point,r)));
      expect(d,stop.id).toBeLessThanOrEqual(.02);
      expect(d,stop.id).toBeGreaterThan(-.2);
    }
    const buildings=snapshot(data,year);
    for(const id of ['144276424','153024267','391339151'])
      expect(buildings.some(b=>b.id==='osm-way-'+id)).toBe(year===2025);
    expect(buildings.filter(b=>b.id.startsWith('district22-kiosk-'))).toHaveLength(year===2005?2:0);
    for(const b of buildings.filter(b=>/^(academic-|kvant|motor-pool)/.test(b.eraModel?.value.basis??''))){
      const model=b.eraModel!.value,geometry=eraGeometry(b,year)!,palette=eraPalette(model,year);
      for(const [key,buffer] of geometry.buffers){
        expect(palette[key],b.id+' '+key).toBeDefined();
        expect(buffer.p.every(Number.isFinite)).toBe(true);
      }
    }
  });
});

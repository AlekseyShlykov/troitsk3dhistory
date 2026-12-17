import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import type {WorldData,Year,Point} from '../src/world/types';
import {installElevation} from '../src/world/elevation';
import {inPolygon,nearestOnSegment} from '../src/world/math';
import {buildingModelsAt} from '../src/buildings/presentation';
import {buildingProfile} from '../src/buildings/profile';
import {eraGeometry,eraPalette,eraModelOf} from '../src/buildings/era-model';
import {CollisionWorld} from '../src/player/collision';
import {stopsAt,stopPoint} from '../src/environment/stops';
import {fenceColliders} from '../src/environment/fences';
import {roadsAt,spacesAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
installElevation(dem);
const models=(y:Year)=>buildingModelsAt(data,y);
const source=new Set(data.evidence.map(e=>e.id));

describe('Центральная и Сиреневый бульвар',()=>{
  it('keeps the lower stair, terrace and exit connected and distinct from the upper stair',()=>{
    for(const y of [2005,2025] as const){
      const b=models(y).find(b=>b.osmId===44104629)!;
      const g=eraGeometry(b,y)!,collision=new CollisionWorld();
      collision.colliders.push(...g.colliders);
      const [x,z]=b.footprint[7],[u,v]=b.footprint[0],length=Math.hypot(u-x,v-z);
      const check=(s:number,d:number)=>{
        const p:Point=[x+((u-x)*s+(v-z)*d)/length,z+((v-z)*s-(u-x)*d)/length];
        expect(collision.isFree(p,.4),s+' '+d).toBe(true);
        const q=g.surfaces.find(q=>inPolygon(p,[q.points[0],q.points[1],q.points[3],q.points[2]]));
        expect(q,s+' '+d).toBeDefined();
        return q!.heights[0];
      };
      const run=Array.from({length:7},(_,i)=>check(14.45-(i+.5)*3.45/7,5.6));
      const exit=Array.from({length:7},(_,i)=>check(2.2,10+(i+.5)*2.95/7));
      expect(new Set(run).size).toBe(7);
      expect(run).toEqual([...run].sort((a,b)=>a-b));
      expect(exit).toEqual([...exit].sort((a,b)=>b-a));
      expect(exit[0]).toBeCloseTo(run[6]);
      for(let s=2.2;s<11;s+=.2)expect(check(s,5.6)).toBeCloseTo(run[6]);
      for(let d=5.6;d<10;d+=.22)expect(check(2.2,d)).toBeCloseTo(run[6]);
    }
  });
  it('preserves both gates and the pedestrian route between the play and exercise areas',()=>{
    const fences=data.environment!.fences!.filter(f=>f.id.startsWith('c17-'));
    const collision=new CollisionWorld();
    collision.colliders.push(...fences.flatMap(fenceColliders));
    expect(fences).toHaveLength(2);
    for(let i=-4;i<4;i+=.12)expect(collision.isFree([203+.78*i,-136.5+.625*i],.4)).toBe(true);
    for(const y of [1985,2005,2025] as const){
      expect(spacesAt(data,y).some(s=>s.id==='c17-slide')).toBe(y===2025);
      expect(spacesAt(data,y).some(s=>s.id==='c17-old-yard')).toBe(y===2005);
    }
  });
  it('locates entrances on the long courtyard elevations, with access to the drive',()=>{
    for(const y of [1985,2005,2025] as const){
      const spaces=spacesAt(data,y);
      for(const [osm,count,edge] of [[44104615,6,3],[44104666,2,3],[44104670,2,1],[44104671,1,1]]){
        const house=models(y).find(b=>b.osmId===osm)!;
        const doors=house.entrances!.value;
        expect(doors).toHaveLength(count);
        for(const e of doors){
          const p=e.position,q=nearestOnSegment(p,house.footprint[edge],house.footprint[(edge+1)%house.footprint.length]);
          expect(Math.hypot(p[0]-q[0],p[1]-q[1])).toBeLessThan(.02);
          const step:Point=[p[0]+e.normal[0]*2,p[1]+e.normal[1]*2];
          expect(spaces.some(s=>s.id.startsWith('c17-')&&inPolygon(step,s.points)),house.address).toBe(true);
        }
      }
    }
  });
  it('uses valid floor profiles, era palettes and attributed evidence for the two shopping sites',()=>{
    for(const year of [1985,2005,2025] as const){
      const buildings=models(year);
      const corner=buildings.find(b=>b.osmId===44104669)!;
      expect(buildingProfile(corner).levels).toHaveLength(year===1985?2:4);
      const b=buildings.find(b=>b.osmId===144329570)!;
      const palette=eraPalette(eraModelOf(b)!,year);
      const parts=eraGeometry(b,year)!.buffers;
      expect(parts.has(year===1985?'grocery':year===2025?'magnet':'yellow')).toBe(true);
      for(const key of parts.keys())expect(palette[key]).toBeDefined();
      for(const feature of [...spacesAt(data,year),...stopsAt(data,year)].filter(s=>s.id.startsWith('c17-'))){
        expect(feature.confidence).toBe('inferred');
        for(const id of feature.evidence)expect(source.has(id),id).toBe(true);
      }
    }
  });
  it('reads shop and children’s clinic lettering left to right on both footprint windings',()=>{
    for(const [osm,key,y,flip] of [[46597334,'signOld',2005,false],[46597334,'signNew',2025,false],
      [144329570,'grocery',1985,false],[702237241,'market',2005,false],
      [702237241,'magnet',2025,false],[44104627,'baytik',2005,false],[44104669,'shop',1985,true]] as const){
      const b=models(y).find(b=>b.osmId===osm)!;
      expect(eraPalette(eraModelOf(b)!,y)[key].flipU).toBe(flip);
    }
  });
  it('leaves courtyards, new parking pockets and walkways clear of hedge rows',()=>{
    const spaces=[...spacesAt(data,2025),...data.environment!.parkingAreas!].filter(s=>s.id.startsWith('c17-'));
    for(const row of data.environment!.hedges!.filter(h=>h.to===2025)){
      for(const p of row.points)expect(spaces.some(s=>inPolygon(p,s.points)),row.id).toBe(false);
    }
    const bed=data.environment!.landmarks!.find(l=>l.id==='c17-bed-baytik')!;
    expect(bed.flowers).toBe(true);
    expect(bed.treeHeight).toBeGreaterThan(5);
  });
  it('meets the actual carriageway edge in each year and confines zigzags to modern platforms',()=>{
    for(const year of [1985,2005,2025] as const){
      const street=roadsAt(data,year).filter(r=>['osm-way-27945831','osm-way-1163613384'].includes(r.id));
      for(const stop of stopsAt(data,year).filter(s=>s.id.startsWith('c17-'))){
        const p=stopPoint(stop,0,stop.platformOffset!+stop.platformDepth/2);
        const gap=Math.min(...street.flatMap(r=>r.points.slice(1).map((b,i)=>{
          const a=nearestOnSegment(p,r.points[i],b);
          return Math.hypot(a[0]-p[0],a[1]-p[1])-r.width/2;
        })));
        expect(Math.abs(gap),stop.name).toBeLessThan(.06);
        if(stop.yellowBay)expect(year).toBe(2025);
      }
    }
  });
});

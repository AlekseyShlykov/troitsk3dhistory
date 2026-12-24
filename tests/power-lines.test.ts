import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import {installElevation,installTerrainCuts} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {powerLinesAt,towersAt,towerSteel} from '../src/environment/power-lines';
import {roadDistance} from '../src/environment/generator';
import {roadsAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import {roadsNear,standingNear} from './helpers/near';
import {nearestOnSegment} from '../src/world/math';
import type {Elevation,Point,WorldData} from '../src/world/types';

const data=JSON.parse(readFileSync('public/data/world.json','utf8')) as WorldData,dem=JSON.parse(readFileSync('public/data/elevation.json','utf8')) as Elevation;
const years=[1985,2005,2025] as const;
beforeAll(()=>{installElevation(dem);installTerrainCuts([]);});

describe('the lines along the Desna',()=>{
  it('stand in every era on registered evidence',()=>{
    const known=new Set(data.evidence.map(e=>e.id));
    for(const y of years)expect(powerLinesAt(data,y).map(l=>l.id)).toEqual(['power-110-a','power-110-b','power-35-a','power-35-b']);
    for(const l of data.environment!.powerLines!){expect(l.confidence).toBe('inferred');expect(l.evidence.filter(id=>!known.has(id))).toEqual([]);}
  });
  it('keeps the feet off the roads, walks and houses',()=>{
    for(const y of years){
      const near=roadsNear(roadsAt(data,y),3),houses=standingNear(data.buildings,y);
      const feet=powerLinesAt(data,y).flatMap(l=>towersAt(l,y).flatMap(t=>towerSteel(l,y,t.i).colliders)).map(c=>[(c.polygon[0][0]+c.polygon[2][0])/2,(c.polygon[0][1]+c.polygon[2][1])/2] as Point);
      expect(feet.length).toBeGreaterThan(50);
      expect(feet.filter(p=>roadDistance(p,near(p))<.3)).toEqual([]);
      expect(feet.filter(p=>houses(p).some(b=>b.footprint.some((a,i)=>{const q=nearestOnSegment(p,a,b.footprint[(i+1)%b.footprint.length]);return Math.hypot(p[0]-q[0],p[1]-q[1])<.4;})))).toEqual([]);
    }
  });
  it('stand only in fields and woods, away from the houses of the era',()=>{
    for(const y of years){
      const houses=snapshot(data,y).map(b=>b.footprint);
      for(const line of powerLinesAt(data,y))for(const {tower:t} of towersAt(line,y))
        expect(houses.filter(f=>Math.hypot(f[0][0]-t.at[0],f[0][1]-t.at[1])<60).length,line.id+' '+t.at).toBe(0);
    }
  });
  it('draws finite steel without wires',()=>{
    const names:string[]=[];
    for(const line of powerLinesAt(data,2025))for(const {i} of towersAt(line,2025)){
      const {steel}=towerSteel(line,2025,i);names.push(line.id);
      expect(steel.positions.every(Number.isFinite)&&steel.normals.every(Number.isFinite)).toBe(true);
      expect(steel.indices.length/3).toBeLessThan(4000);
    }
    expect(names.length).toBeGreaterThan(10);
  });
});

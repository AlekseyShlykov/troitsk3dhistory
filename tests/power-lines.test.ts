import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import {installElevation,installTerrainCuts} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {powerLinesAt,spanWires,towerSteel} from '../src/environment/power-lines';
import {roadDistance} from '../src/environment/generator';
import {roadsAt} from '../src/timeline/environment';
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
      const feet=powerLinesAt(data,y).flatMap(l=>towerSteel(l,y).colliders).map(c=>[(c.polygon[0][0]+c.polygon[2][0])/2,(c.polygon[0][1]+c.polygon[2][1])/2] as Point);
      expect(feet.length).toBeGreaterThan(100);
      expect(feet.filter(p=>roadDistance(p,near(p))<.3)).toEqual([]);
      expect(feet.filter(p=>houses(p).some(b=>b.footprint.some((a,i)=>{const q=nearestOnSegment(p,a,b.footprint[(i+1)%b.footprint.length]);return Math.hypot(p[0]-q[0],p[1]-q[1])<.4;})))).toEqual([]);
    }
  });
  it('hangs the wires well above the ground and draws finite steel',()=>{
    for(const line of powerLinesAt(data,2025)){
      let low=Infinity;
      for(const wire of spanWires(line))for(const [x,y,z] of wire)low=Math.min(low,y-terrainHeight(x,z));
      expect(low,line.id).toBeGreaterThan(5);
      const {steel}=towerSteel(line,2025);
      expect(steel.positions.every(Number.isFinite)&&steel.normals.every(Number.isFinite)).toBe(true);
      expect(steel.indices.length/3).toBeLessThan(40000);
    }
  });
});

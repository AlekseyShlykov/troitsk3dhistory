import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {OrbitCamera} from '../src/camera/orbit';
import {defaults} from '../src/ui/settings';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../src/player/collision';
import { angleDifference, damp, geoToLocal, inPolygon, localToGeo, seeded,outwardNormal } from '../src/world/math';
import { dateBounds, deepMerge, snapshot, stageAt } from '../src/timeline/snapshot';
import { gaitSpeed, locomotionWeights } from '../src/player/animation';
import world from '../public/data/world.json';
import type { Building, WorldData } from '../src/world/types';
const data=world as unknown as WorldData;
const building=(patch:Partial<Building>={})=>({...data.buildings[0],observedPeriods:undefined,presencePeriods:undefined,completed:{value:1986,confidence:'inferred',evidence:['test']},started:{value:null,confidence:'unknown',evidence:[]},demolished:{value:null,confidence:'unknown',evidence:[]},states:[],...patch}) as Building;

describe('geography and reproducibility',()=>{
  it('projects facade details outward on concave building wings in either winding',()=>{
    const ring:[number,number][]=[[0,0],[8,0],[8,2],[2,2],[2,8],[0,8]];
    for(const points of [ring,[...ring].reverse()])for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],[nx,nz]=outwardNormal(points,i);
      expect(inPolygon([(a[0]+b[0])/2+nx*.05,(a[1]+b[1])/2+nz*.05],points)).toBe(false);
    }
  });
  it('uses a shared metric origin at the Moscow Troitsk street',()=>{
    expect(geoToLocal(37.2921,55.4686,data.meta.origin)).toEqual([0,0]);
    const local=geoToLocal(37.293,55.47,data.meta.origin),roundtrip=localToGeo(...local,data.meta.origin);
    expect(roundtrip[0]).toBeCloseTo(37.293,9);expect(roundtrip[1]).toBeCloseTo(55.47,9);
    expect(local[1]).toBeCloseTo(155.847,1);
  });
  it('reproduces vegetation from a fixed seed',()=>{
    const a=seeded(1985),b=seeded(1985),c=seeded(2005);
    const first=Array.from({length:100},a);expect(first).toEqual(Array.from({length:100},b));expect(first).not.toEqual(Array.from({length:100},c));
  });
  it('retains real footprints, levels and stable way IDs',()=>{
    const b=data.buildings.find(b=>b.id==='osm-way-44104622')!;
    expect(b.address).toContain('10');expect(b.floors.value).toBe(16);expect(b.footprint.length).toBeGreaterThanOrEqual(4);
    expect(new Set(data.buildings.map(b=>b.id)).size).toBe(data.buildings.length);
    expect(data.roads.some(r=>r.name==='Солнечная улица')).toBe(true);
  });
});
describe('temporal evidence and durable corrections',()=>{
  it('omits a future tower without inventing its construction stage',()=>{expect(stageAt(building(),1985)).toBe('absent');expect(stageAt(building(),1986)).toBe('complete');});
  it('supports known construction, demolition, and dated geometry changes',()=>{
    const b=building({started:{value:1984,confidence:'verified',evidence:['test']},demolished:{value:2010,confidence:'verified',evidence:['test']}});
    expect(stageAt(b,1983)).toBe('absent');expect(stageAt(b,1985)).toBe('construction');expect(stageAt(b,2005)).toBe('complete');expect(stageAt(b,2010)).toBe('absent');
    const geometry:[[number,number],[number,number],[number,number]]=[[0,0],[3,0],[3,3]];
    const changed=building({states:[{from:2000,to:2010,geometry,confidence:'verified',evidence:['test']}]});
    expect(snapshot({...data,buildings:[changed]},2005)[0].footprint).toEqual(geometry);
  });
  it('handles ranges, approximate and unknown dates without false precision',()=>{
    expect(dateBounds({earliest:1983,latest:1987})).toEqual([1983,1987]);expect(dateBounds({approximate:1985})).toEqual([1984,1986]);expect(dateBounds(null)).toBeNull();
  });
  it('changes the actual building inventory between years',()=>{
    const old=snapshot(data,1985),middle=snapshot(data,2005),modern=snapshot(data,2025);
    expect(old.some(b=>b.id==='osm-way-44104622')).toBe(false);expect(middle.some(b=>b.id==='osm-way-44104622')).toBe(true);
    expect(middle.some(b=>b.id==='osm-way-503221002')).toBe(false);expect(modern.some(b=>b.id==='osm-way-503221002')).toBe(true);
    expect(modern.length).toBeGreaterThan(middle.length);expect(middle.length).toBeGreaterThan(old.length);
  });
  it('merges overrides without destroying unrelated provenance or the source',()=>{
    const base=building(),patch={completed:{value:1984,note:'Corrected from original record'}};
    const corrected=deepMerge(base,patch);expect(corrected.completed.value).toBe(1984);expect(corrected.completed.confidence).toBe('inferred');expect(base.completed.value).toBe(1986);
  });
});
describe('collision, relocation and camera clearance',()=>{
  const collision=()=>{const w=new CollisionWorld();w.colliders=[{id:'house',polygon:[[0,0],[10,0],[10,10],[0,10]],bottom:0,top:30}];return w;};
  it('prevents fast movement through walls and permits sliding',()=>{
    const w=collision(),p=w.move([-2,5],[20,3]);expect(p[0]).toBeLessThan(0);expect(p[1]).toBeGreaterThan(7);expect(w.isFree(p)).toBe(true);
  });
  it('finds nearby safe ground when a new period occupies the current location',()=>{
    const w=collision(),p=w.safePosition([5,5]);expect(inPolygon(p,w.colliders[0].polygon)).toBe(false);expect(w.isFree(p,.5)).toBe(true);expect(Math.hypot(p[0]-5,p[1]-5)).toBeLessThan(6);
  });
  it('retracts the camera for a wall, but allows looking above a building',()=>{
    const w=collision();expect(w.cameraDistance([-3,1.4,5],[5,1.4,5])).toBeCloseTo(2.75,2);expect(w.cameraDistance([-3,40,5],[5,40,5])).toBeCloseTo(8,2);
  });
  it('keeps an aerial camera above roofs and below bridge undersides',()=>{
    const w=collision();expect(w.cameraDistance([5,34,5],[5,24,5])).toBeCloseTo(3.75,6);
    expect(w.cameraDistance([5,-4,5],[5,4,5])).toBeCloseTo(3.75,6);
    expect(w.cameraDistance([15,34,5],[15,24,5])).toBeCloseTo(10,6);
    expect(w.cameraDistance([10.1,34,5],[10.1,24,5])).toBeCloseTo(3.75,6);
  });
  it('enforces the playable boundary',()=>{const w=collision();w.bounds=[-20,-20,20,20];expect(w.isFree([30,0])).toBe(false);expect(w.move([19,15],[10,0])[0]).toBeLessThan(20);});
});
describe('movement and animation',()=>{
  it('keeps the aerial camera with a fast-moving avatar and retains walking smoothing',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),orbit=new OrbitCamera(scene,new CollisionWorld());
    try{
      orbit.update(1,Vector3.Zero(),[0,0,0],defaults,true);
      orbit.update(1/60,new Vector3(10,100,0),[0,0,0],defaults,false,true);
      expect(orbit.camera.position.x).toBeCloseTo(10,6);expect(orbit.camera.position.y).toBeGreaterThan(100);
      orbit.update(1,Vector3.Zero(),[0,0,0],defaults,true);
      orbit.update(1/60,new Vector3(10,0,0),[0,0,0],defaults);
      expect(orbit.camera.position.x).toBeGreaterThan(0);expect(orbit.camera.position.x).toBeLessThan(9);
    }finally{scene.dispose();engine.dispose();}
  });

  it('makes acceleration independent of frame rate',()=>{
    let a=0,b=0;for(let i=0;i<30;i++)a=damp(a,4,9,1/30);for(let i=0;i<120;i++)b=damp(b,4,9,1/120);expect(a).toBeCloseTo(b,9);
  });
  it('turns over the shortest arc',()=>{expect(angleDifference(Math.PI-.1,-Math.PI+.1)).toBeCloseTo(.2);});
  it('blends idle, walk and run with normalized weights',()=>{
    for(const speed of [0,.2,1.5,2.5,4]){const w=locomotionWeights(speed);expect(w.idle+w.walk+w.run).toBeCloseTo(1);}
    expect(locomotionWeights(0).idle).toBe(1);expect(locomotionWeights(1.5).walk).toBe(1);expect(locomotionWeights(4).run).toBe(1);
  });
  it('keeps the requested 4.5 m/s walk distinct from the 7 m/s running gait',()=>{
    expect(locomotionWeights(gaitSpeed(4.5,false)).walk).toBe(1);
    expect(locomotionWeights(gaitSpeed(7,true)).run).toBe(1);
    expect(locomotionWeights(gaitSpeed(0,false)).idle).toBe(1);
  });
});

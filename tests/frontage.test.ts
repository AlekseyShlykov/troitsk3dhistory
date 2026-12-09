import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {installElevation} from '../src/world/elevation';
import {terrainHeight,inPolygon} from '../src/world/math';
import {fenceColliders,fenceRuns} from '../src/environment/fences';
import {fencesAt,sportsAt} from '../src/timeline/environment';
import {sportsGround,trackGround,sportPoint} from '../src/environment/sports';
import {CollisionWorld} from '../src/player/collision';
import {collisionFootprint} from '../src/buildings/profile';
import {outwardNormal} from '../src/world/math';
import {stageAt} from '../src/timeline/snapshot';
import {stripHeight} from '../src/environment/surfaces';
import type {WorldData,Fence} from '../src/world/types';
const data=raw as unknown as WorldData;installElevation(dem);
describe('modern frontage and fences',()=>{
 it('keeps a real open gate traversable and blocks both fence wings, including overlap gaps',()=>{
  const f:Fence={id:'gate',points:[[0,0],[20,0]],height:1.8,color:'#506040',style:'mesh',from:2025,to:2025,gaps:[{segment:0,start:8,end:10},{segment:0,start:9,end:12}],confidence:'inferred',evidence:['test'],note:''};
  expect(fenceRuns(f).map(r=>[r.a[0],r.b[0]])).toEqual([[0,8],[12,20]]);
  const c=new CollisionWorld();c.bounds=[-30,-30,30,30];c.colliders=fenceColliders(f);
  expect(c.move([10,-3],[0,6])[1]).toBeCloseTo(3,3);expect(c.move([4,-3],[0,6])[1]).toBeLessThan(0);expect(c.move([16,-3],[0,6])[1]).toBeLessThan(0);
 });
 it('limits new campus fences, sports and researched frontage to modern evidence',()=>{
  for(const y of [1985,2005] as const){expect(fencesAt(data,y).filter(f=>f.style!=='po2'&&!f.id.startsWith('school-fence-'))).toHaveLength(0);/* PO-2 institute fences: owner statement 2026-12-09 */expect(sportsAt(data,y)).toHaveLength(1);expect(sportsAt(data,y)[0].historic).toBe(true);}
  expect(fencesAt(data,2025).some(f=>f.style==='picket')).toBe(true);expect(fencesAt(data,2025).some(f=>f.style==='mesh'&&f.height>=5)).toBe(true);
  const unconfirmed=data.buildings.find(b=>b.osmId===44104669)!;expect(stageAt(unconfirmed,2025)).toBe('complete');// Central 12 is visible in a 2010 panorama (owner rule: 2010 stands for 2005).
  expect(stageAt(unconfirmed,2005)).toBe('complete');
  expect(stageAt(data.buildings.find(b=>b.osmId===138973020)!,2005)).toBe('absent');
 });
 it('keeps athletic surfaces outside pitch corners and matches visual grounding',()=>{
  const sport=sportsAt(data,2025).find(s=>s.track)!;const track=trackGround(sport),q=sportsGround(sport);
  for(const p of sport.points)expect(track.some(s=>stripHeight(s,...p)!==null)).toBe(false);
  const p=sportPoint(sport,.5,.5);expect(stripHeight(q,...p)).toBeCloseTo(q.heights[0],5);
  const used=new Set(data.evidence.map(e=>e.id));for(const s of [...fencesAt(data,2025),...sportsAt(data,2025)])for(const e of s.evidence)expect(used.has(e),e).toBe(true);
  for(const t of data.environment!.trees.filter(t=>t.id.startsWith('yub-photo-')))expect(sportsAt(data,2025).some(s=>inPolygon(t.position,s.points))).toBe(false);
 });
 it('stops the walker at the projected glass rather than inside the older straight core',()=>{
  const b=data.buildings.find(b=>b.osmId===258625152)!,v=b.civic!.value.vault!,a=b.footprint[v.edge],d=b.footprint[(v.edge+1)%b.footprint.length],n=outwardNormal(b.footprint,v.edge),p:[number,number]=[(a[0]+d[0])/2+n[0]*1.2,(a[1]+d[1])/2+n[1]*1.2];
  expect(inPolygon(p,b.footprint)).toBe(false);expect(inPolygon(p,collisionFootprint(b,2025))).toBe(true);expect(collisionFootprint(b,2005)).toBe(b.footprint);
  const c=new CollisionWorld();c.bounds=data.meta.bounds;c.colliders=[{id:b.id,polygon:collisionFootprint(b,2025),bottom:0,top:20}];expect(c.isFree(p)).toBe(false);
 });
 it('identifies the correct vaulted hall and removes low service building floor fallbacks',()=>{
  const get=(id:number)=>data.buildings.find(b=>b.osmId===id)!;
  expect(get(258625152).civic!.value.vault?.edge).toBe(0);expect(get(41902204).civic!.value.vault).toBeUndefined();
  expect(get(144276426).civic!.value.kind).toBe('bathhouse');expect(get(44104669).floors.value).toBe(3);expect(get(44104678).civic!.value.wings).toHaveLength(2);
  for(const id of [694519271,1139282799,521743963])expect(get(id).floors.value).toBe(1);
  expect(get(44104660).floors.value).toBe(11);expect(get(44104660).observedPeriods).toEqual([2025]);
 });
});

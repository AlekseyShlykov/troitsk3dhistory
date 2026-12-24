import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {markingsAt,crossingsAt,paintGeometry} from '../src/environment/road-markings';
import {lampLayout} from '../src/environment/lamp-layout';
import {roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
describe('panorama-reviewed road paint',()=>{
 it('paints the main streets in 2025 and 2005, and only the highway in 1985',()=>{
  const named=(y:1985|2005|2025)=>new Set(markingsAt(data,y).map(m=>[...data.roads,...data.environment!.paths].find(r=>r.id===m.route)?.name));
  for(const n of ['Солнечная улица','Октябрьский проспект','Центральная улица'])expect(named(2025).has(n),n).toBe(true);
  // Both carriageways of the highway carry one painted line per lane edge.
  expect(markingsAt(data,2025).filter(m=>m.route.startsWith('quarter-highway-l')).length).toBeGreaterThan(20);
  expect(named(2005).has('Октябрьский проспект')).toBe(true);
  // Photographs of 1978–1981 show a worn dashed line on Калужское шоссе; the town streets have none.
  expect([...named(1985)]).toEqual(['Калужское шоссе']);
  expect(markingsAt(data,1985).every(m=>m.center==='dashed'&&!m.edges)).toBe(true);
  for(const m of markingsAt(data,2025)){expect(roadsAt(data,2025).some(r=>r.id===m.route),m.route).toBe(true);expect(m.evidence.some(e=>e==='road-marking-panoramas-2026'||/^(aq|mv|in|gd)-/.test(e)),m.route).toBe(true);}
 });
 it('places OSM zebra crossings on vehicle roads',()=>{
  expect(crossingsAt(data,2025).length).toBeGreaterThan(20);
  expect(crossingsAt(data,1985)).toHaveLength(0);
  for(const c of crossingsAt(data,2025))expect(c.length).toBeGreaterThan(3);
 });
 it('draws the lanes and the hatched median that the panoramas show',()=>{
  const lanes=(id:string,y:1985|2005|2025)=>markingsAt(data,y).find(m=>m.route===id);
  expect(lanes('osm-way-48491564',2005)).toMatchObject({center:'double',lanes:4});
  expect(lanes('osm-way-47521029',2025)).toMatchObject({center:'double',lanes:4});
  expect(lanes('osm-way-27945831',2025)?.center).toBe('median');
  const road=(over:object)=>({...data,roads:[{id:'r',name:'',kind:'secondary',width:13,points:[[0,0],[0,90]],periods:[{year:2025,confidence:'inferred',evidence:['x'],note:''}]}],
   environment:{...data.environment,paths:[],crossings:[],parkingAreas:[],busStops:[],roadMarkings:[{route:'r',from:2025,to:2025,center:'double',edges:false,confidence:'inferred',evidence:[],note:'',...over}]}}) as unknown as WorldData;
  const across=(over:object)=>{const p=paintGeometry(road(over),2025,()=>0).positions;return [...new Set(Array.from({length:p.length/3},(_,i)=>Math.round(p[i*3]*10)/10))];};
  expect(across({}).every(x=>Math.abs(x)<.25)).toBe(true);
  expect(across({lanes:4}).some(x=>Math.abs(x-3.25)<.15)).toBe(true);
  expect(across({lanes:4}).some(x=>Math.abs(x+3.25)<.15)).toBe(true);
  const median=across({center:'median'});
  expect(Math.max(...median)).toBeLessThan(1.7);expect(Math.max(...median)).toBeGreaterThan(1.4);
 });
 it('stands a photographed lamp row behind the pavement when a walk takes the kerb side',()=>{
  const world={meta:data.meta,buildings:[],land:[],evidence:[],roads:[{id:'r',name:'',kind:'residential',width:7,points:[[0,0],[0,100]],periods:[{year:2025,confidence:'inferred',evidence:['x'],note:''}]},{id:'w',name:'',kind:'footway',width:2,points:[[-5,0],[-5,100]],periods:[{year:2025,confidence:'inferred',evidence:['x'],note:''}]}],
   environment:{paths:[],objects:[],removed_ids:[],lightRuns:[{route:'r',years:[2025],style:'road',sides:'left',start:10,step:30,offset:1,basis:'x'}]}} as unknown as WorldData;
  const lamps=lampLayout(world,2025,()=>true).filter(l=>l.id.startsWith('light-r-'));
  expect(lamps.length).toBeGreaterThanOrEqual(3);
  for(const l of lamps)expect(l.position[0]).toBeLessThan(-6.3);
 });
});

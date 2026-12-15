// Audit: walking-route endpoints that lead nowhere, and walking routes that
// end on top of a carriageway. Run: npx vite-node scripts/validation/path-dead-ends.ts
import {readFileSync,writeFileSync} from 'node:fs';
import type {WorldData,Year,Point,Road} from '../../src/world/types';
import {roadsAt,spacesAt,courtsAt,sportsAt,landmarksAt} from '../../src/timeline/environment';
import {parkingAt} from '../../src/environment/parking';
import {buildingModelsAt} from '../../src/buildings/presentation';
import {inPolygon,nearestOnSegment} from '../../src/world/math';

const data=JSON.parse(readFileSync('public/data/world.json','utf8')) as WorldData;
export const WALK=new Set(['footway','path','pedestrian','steps','cycleway','bridleway','track','corridor']);
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const toLine=(p:Point,pts:Point[])=>Math.min(...pts.slice(1).map((b,i)=>dist(p,nearestOnSegment(p,pts[i],b))));
const toRing=(p:Point,pts:Point[])=>inPolygon(p,pts)?0:toLine(p,[...pts,pts[0]]);
const xs=data.buildings.flatMap(b=>b.footprint.map(p=>p[0])),zs=data.buildings.flatMap(b=>b.footprint.map(p=>p[1]));
const bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
export function audit(year:Year){
 const roads=roadsAt(data,year),walks=roads.filter(r=>WALK.has(r.kind)),drives=roads.filter(r=>!WALK.has(r.kind));
 const buildings=buildingModelsAt(data,year);
 const areas:Point[][]=[...parkingAt(data,year),...spacesAt(data,year),...courtsAt(data,year) as {points:Point[]}[],...sportsAt(data,year)].map(a=>a.points).filter(Boolean);
 const marks=landmarksAt(data,year);
 const dead:{id:string;end:number;at:Point;nearest:number}[]=[],onRoad:{id:string;road:string;end:number;at:Point;depth:number}[]=[];
 for(const r of walks){
  for(const end of [0,r.points.length-1]){
   const p=r.points[end];
   if(p[0]<bounds[0]+15||p[0]>bounds[1]-15||p[1]<bounds[2]+15||p[1]>bounds[3]-15)continue;
   let best=Infinity;
   for(const o of roads){if(o===r)continue;const d=toLine(p,o.points)-o.width/2;best=Math.min(best,d);}
   // the route may loop back onto itself
   if(r.points.length>2){const self=r.points.slice(end===0?2:0,end===0?undefined:-2);if(self.length>1)best=Math.min(best,toLine(p,self)-r.width/2);}
   for(const b of buildings)best=Math.min(best,toRing(p,b.footprint)-1.2);
   for(const a of areas)best=Math.min(best,toRing(p,a)-.3);
   for(const m of marks as unknown as {position?:Point}[])if(m.position)best=Math.min(best,dist(p,m.position)-4);
   if(best>r.width/2+.35)dead.push({id:r.id,end,at:p,nearest:+best.toFixed(2)});
   for(const o of drives){const depth=o.width/2-toLine(p,o.points);if(depth>.6)onRoad.push({id:r.id,road:o.id,end,at:p,depth:+depth.toFixed(2)});}
  }
 }
 return {year,walks:walks.length,dead,onRoad};
}
if(!process.env.VITEST){
 const out=([1985,2005,2025] as Year[]).map(audit);
 for(const o of out)console.log(o.year,'walks',o.walks,'dead ends',o.dead.length,'ends on carriageway',o.onRoad.length);
 writeFileSync(process.env.OUT??'/tmp/dead-ends.json',JSON.stringify(out,null,1));
}

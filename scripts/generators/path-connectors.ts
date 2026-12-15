// Owner rule 2026-12-15: walks and sidewalks must lead somewhere (another
// walk, a house, a road or a paved area). This finds walking-route ends that
// stop in the open and proposes a short straight extension to the nearest
// reachable target that crosses no building or fence. Deterministic; the
// result is data/overrides/path-connectors-2026-12-15.json, applied by
// scripts/geospatial/build.py. Extensions are presentation inferences, not
// surveyed paths. Run after a data build:
//   npx vite-node scripts/generators/path-connectors.ts && npm run data:build
import {readFileSync,writeFileSync} from 'node:fs';
import type {WorldData,Year,Point,Road} from '../../src/world/types';
import {roadsAt,spacesAt,courtsAt,sportsAt,landmarksAt,fencesAt,hedgesAt} from '../../src/timeline/environment';
import {parkingAt} from '../../src/environment/parking';
import {buildingModelsAt} from '../../src/buildings/presentation';
import {stageAt} from '../../src/timeline/snapshot';
import {inPolygon,nearestOnSegment} from '../../src/world/math';

export const WALK=new Set(['footway','path','pedestrian','steps','cycleway','bridleway','track','corridor']);
// 1985: several walks lead toward houses or drives built later; their trail
// then continues through the wood to the nearest existing walk or road.
const MAX=30,MAX_1985=80;
type Ext={id:string;year:Year;end:'start'|'end';point:Point;target:string;length:number};
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const nearestOn=(p:Point,pts:Point[]):[Point,number]=>{let best:Point=pts[0],d=Infinity;for(let i=1;i<pts.length;i++){const q=nearestOnSegment(p,pts[i-1],pts[i]),e=dist(p,q);if(e<d){d=e;best=q;}}return [best,d];};
const ring=(pts:Point[])=>[...pts,pts[0]];
function crosses(a:Point,b:Point,c:Point,d:Point){
 const o=(p:Point,q:Point,r:Point)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const d1=o(a,b,c),d2=o(a,b,d),d3=o(c,d,a),d4=o(c,d,b);
 return d1*d2<0&&d3*d4<0;
}
const hitsLine=(a:Point,b:Point,pts:Point[])=>pts.slice(1).some((q,i)=>crosses(a,b,pts[i],q));
const toward=(q:Point,p:Point,by:number):Point=>{const d=dist(p,q);if(d<1e-6||by<=0)return q;const t=Math.min(by,d)/d;return [q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t];};
const r2=(p:Point):Point=>[Math.round(p[0]*100)/100,Math.round(p[1]*100)/100];

/** Restore the routes as collected, without earlier connector extensions. */
export function withoutConnectors(data:WorldData):WorldData{
 const copy=JSON.parse(JSON.stringify(data)) as WorldData;
 for(const r of [...copy.roads,...(copy.environment?.paths??[])])for(const p of (r.periods??[]) as {points?:Point[];connector?:{end:string}[]}[]){
  if(!p.connector)continue;
  const pts=[...(p.points??r.points)];
  for(const c of [...p.connector].reverse()){if(c.end==='start')pts.shift();else pts.pop();}
  p.points=pts;delete p.connector;
 }
 return copy;
}

export function connectors(raw:WorldData){
 const data=withoutConnectors(raw);
 const xs=data.buildings.flatMap(b=>b.footprint.map(p=>p[0])),zs=data.buildings.flatMap(b=>b.footprint.map(p=>p[1]));
 const bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 const out:Ext[]=[],unresolved:{id:string;year:Year;end:string;at:Point;nearest:number}[]=[];
 for(const year of [1985,2005,2025] as Year[]){
  const roads=roadsAt(data,year),walks=roads.filter(r=>WALK.has(r.kind));
  const buildings=buildingModelsAt(data,year).filter(b=>stageAt(b,year)!=='absent');
  const areas:{id:string;points:Point[]}[]=[...parkingAt(data,year),...spacesAt(data,year),...courtsAt(data,year) as {id:string;points:Point[]}[],...sportsAt(data,year)].filter(a=>a.points?.length>2);
  const marks=landmarksAt(data,year) as unknown as {id:string;position?:Point}[];
  const fences=fencesAt(data,year).map(f=>f.points);
  const hedges=hedgesAt(data,year).map(h=>h.points);
  for(const r of walks)for(const end of ['start','end'] as const){
   const p=end==='start'?r.points[0]:r.points[r.points.length-1];
   if(p[0]<bounds[0]+15||p[0]>bounds[1]-15||p[1]<bounds[2]+15||p[1]>bounds[3]-15)continue;
   // Same criterion as scripts/validation/path-dead-ends.ts.
   let best=Infinity;
   for(const o of roads)if(o!==r)best=Math.min(best,nearestOn(p,o.points)[1]-o.width/2);
   if(r.points.length>2){const self=end==='start'?r.points.slice(2):r.points.slice(0,-2);if(self.length>1)best=Math.min(best,nearestOn(p,self)[1]-r.width/2);}
   for(const b of buildings)best=Math.min(best,inPolygon(p,b.footprint)?0:nearestOn(p,ring(b.footprint))[1]-1.2);
   for(const a of areas)best=Math.min(best,inPolygon(p,a.points)?0:nearestOn(p,ring(a.points))[1]-.3);
   for(const m of marks)if(m.position)best=Math.min(best,dist(p,m.position)-4);
   if(best<=r.width/2+.35)continue;
   // Candidate targets: where would a short straight walk meet something?
   const cands:{q:Point;target:string;skip?:Point[]}[]=[];
   for(const o of roads){if(o===r)continue;const [q]=nearestOn(p,o.points);cands.push({q:WALK.has(o.kind)?q:toward(q,p,o.width/2-.15),target:'route:'+o.id});}
   for(const b of buildings){const [q]=nearestOn(p,ring(b.footprint));cands.push({q:toward(q,p,.45),target:'building:'+b.id,skip:b.footprint});}
   for(const a of areas){const [q]=nearestOn(p,ring(a.points));cands.push({q,target:'area:'+a.id});}
   const limit=year===1985?MAX_1985:MAX;
   const ok=cands.map(c=>({...c,d:dist(p,c.q)})).filter(c=>c.d<=limit&&c.d>.3)
    .filter(c=>!buildings.some(b=>b.footprint!==c.skip&&(inPolygon(c.q,b.footprint)||hitsLine(p,c.q,ring(b.footprint)))))
    .filter(c=>!fences.some(f=>hitsLine(p,c.q,f)))
    // A walk may not cut through or brush a hedge row.
    .filter(c=>!hedges.some(h=>hitsLine(p,c.q,h)||h.some(hp=>nearestOn(hp,[p,c.q])[1]<r.width/2+.45)))
    .sort((a,b)=>a.d-b.d||a.target.localeCompare(b.target));
   if(!ok.length){unresolved.push({id:r.id,year,end,at:r2(p),nearest:Math.round(best*100)/100});continue;}
   out.push({id:r.id,year,end,point:r2(ok[0].q),target:ok[0].target,length:Math.round(ok[0].d*100)/100});
  }
 }
 return {out,unresolved};
}

if(!process.env.VITEST){
 const world=JSON.parse(readFileSync('public/data/world.json','utf8')) as WorldData;
 const {out,unresolved}=connectors(world);
 writeFileSync('data/overrides/path-connectors-2026-12-15.json',JSON.stringify({
  note:'Generated by scripts/generators/path-connectors.ts. Short straight extensions so that a walk ends at another walk, a house, a road or a paved area (owner rule 2026-12-15). Inferred presentation, not survey.',
  evidence:'owner-path-connectors-2026-12-15',maxLength:MAX,extensions:out,unresolved},null,1)+'\n');
 for(const y of [1985,2005,2025])console.log(y,'extended',out.filter(e=>e.year===y).length,'unresolved',unresolved.filter(e=>e.year===y).length);
}

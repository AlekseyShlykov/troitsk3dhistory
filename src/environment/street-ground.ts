import {joinEnds} from './junctions';
import type {Point,Road} from '../world/types';
import {crossSection,isPedestrian,isUnpaved,stripQuads,type GroundStrip} from './surfaces';
import {SurfaceMask,type SurfaceLayer} from './surface-layout';

export type StreetMaterial='ruts'|'asphalt'|'path'|'paving'|'cycleway'|'sidewalk'|'curb'|'grass';
export const isCarriageway=(r:Road)=>!isPedestrian(r)&&!['bridleway','steps'].includes(r.kind);
const promenade=(r:Road)=>r.kind==='pedestrian'&&r.width>=4;
/** Main streets and broad pedestrian boulevards retain their continuous
 * surface where a minor drive joins them. No extra vertical overlay. */
// A through route wins over a short spur. Length gives a bounded bonus so
// a very long narrow path cannot cover an avenue or a much wider sidewalk.
function routeSize(r:Road){
 let length=0;
 for(let i=1;i<r.points.length;i++)length+=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]);
 return r.width+1.6*length/(length+35);
}
const junctionRank=(r:Road)=>({motorway:190,trunk:180,primary:175,secondary:170,tertiary:160,residential:150,unclassified:145,living_street:140}[r.kind]??(promenade(r)?130:isCarriageway(r)?110:80))+Math.min(routeSize(r),25)/100;
export function pavementMaterial(r:Road):StreetMaterial {
 return isUnpaved(r)&&isCarriageway(r)&&r.width>=3?'ruts':isUnpaved(r)?'path':r.surface==='paving_stones'||r.surface==='sett'?'paving':r.surface==='asphalt'?(isPedestrian(r)&&r.kind!=='cycleway'?'sidewalk':'asphalt'):r.kind==='cycleway'?'cycleway':isPedestrian(r)?'sidewalk':'asphalt';
}
/** Hard paving this close beyond a kerb leaves nothing for it to hold. */
const BESIDE=.45;
function between(q:GroundStrip,paving:SurfaceMask){
 const middle=(i:number,j:number):Point=>[(q.points[i][0]+q.points[j][0])/2,(q.points[i][1]+q.points[j][1])/2];
 const a=middle(0,2),b=middle(1,3),d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<1e-6)return false;
 const u=(b[0]-a[0])/d*BESIDE,v=(b[1]-a[1])/d*BESIDE;
 return paving.covers([b[0]+u,b[1]+v])&&paving.covers([a[0]-u,a[1]-v]);
}
/** Carriageways own junctions: another way's kerb can bound them but cannot
 * enter them. The same clipped triangles feed rendering and player grounding. */
export function streetGround(roads:Road[],openings:GroundStrip[]=[],aligned=new Set<string>()){
 const carriageways=new SurfaceMask(),walks=new SurfaceMask(),paths=new SurfaceMask(),pavements=new Map<string,GroundStrip[]>();
 for(const r of roads){const s=crossSection(r),q=stripQuads(r.points,r.width,s.lift,0,s.endLift===undefined?undefined:{endLift:s.endLift,length:s.taperLength??2,flare:s.flare},1,aligned.has(r.id)||['path','ruts','sidewalk'].includes(pavementMaterial(r)));pavements.set(r.id,q);}
 joinEnds(roads.filter(isCarriageway),pavements);
 joinEnds(roads.filter(isPedestrian),pavements);
 for(const r of roads)for(const t of pavements.get(r.id)!){
  if(isCarriageway(r)||promenade(r))carriageways.add(t,junctionRank(r));
  else if(isPedestrian(r)){walks.add(t);if(!isUnpaved(r))paths.add(t);}
 }
 for(const q of openings)carriageways.add(q);
 const layers:SurfaceLayer<StreetMaterial>[]=[];
 const higher=new SurfaceMask();
 const rank=new Map(roads.map(r=>[r,(isUnpaved(r)?0:100)+routeSize(r)]));
 const ordered=[...roads].sort((a,b)=>rank.get(b)!-rank.get(a)!||a.id.localeCompare(b.id));
 for(const r of ordered){
  const s=crossSection(r),clip=(q:GroundStrip[])=>q.flatMap(q=>carriageways.cut(q));
  const main=isCarriageway(r)||promenade(r);
  const tieIn=(q:GroundStrip)=>carriageways.grade(higher.grade(q,.95));
  const quads=main?pavements.get(r.id)!.flatMap(q=>carriageways.cut(q,junctionRank(r))):
    clip(pavements.get(r.id)!).flatMap(q=>higher.cut(q)).map(tieIn);
  layers.push({id:r.id,quads,material:pavementMaterial(r),priority:promenade(r)?51:isPedestrian(r)?30+rank.get(r)!/1000:isUnpaved(r)?10:20+junctionRank(r)/1000,solid:true});
  for(const side of s.kerbSides??[]){
   // Paved walks are level with the road where they meet it; a sandy shoulder ends at the stone.
   const curb=stripQuads(r.points,s.kerbWidth,s.kerbLift,(side==='left'?1:-1)*(r.width/2+s.kerbWidth/2),s.endLift===undefined?undefined:{endLift:s.endKerbLift??s.endLift,length:s.taperLength??2,flare:s.flare},1,true);
   const yields=s.kerbsYield===true||s.kerbsYield===side;
   layers.push({id:r.id+'-curb-'+side,quads:clip(yields?curb.filter(q=>!between(q,carriageways)):curb).flatMap(q=>isCarriageway(r)?(yields?paths:walks).cut(q):promenade(r)?[q]:higher.cut(q).map(tieIn)),material:'curb',priority:isCarriageway(r)?45:28,solid:true});

  }
  if(!main)for(const q of quads)higher.add(q);
 }
 // A forecourt must also yield to the continuous walk at a doorway.
 const approaches=new SurfaceMask();
 for(const l of layers)if(l.material!=='curb')for(const q of l.quads)approaches.add(q);
 for(const q of openings)approaches.add(q);
 return {layers,carriageways,approaches};
}

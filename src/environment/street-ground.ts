import type {Road} from '../world/types';
import {crossSection,isPedestrian,isUnpaved,stripQuads,type GroundStrip} from './surfaces';
import {SurfaceMask,type SurfaceLayer} from './surface-layout';

export type StreetMaterial='asphalt'|'path'|'paving'|'cycleway'|'sidewalk'|'curb'|'grass';
export const isCarriageway=(r:Road)=>!isPedestrian(r)&&!['bridleway','steps'].includes(r.kind);
const promenade=(r:Road)=>r.kind==='pedestrian'&&r.width>=4;
/** Main streets and broad pedestrian boulevards retain their continuous
 * surface where a minor drive joins them. No extra vertical overlay. */
const junctionRank=(r:Road)=>({motorway:190,trunk:180,primary:175,secondary:170,tertiary:160,residential:150,unclassified:145,living_street:140}[r.kind]??(promenade(r)?130:isCarriageway(r)?110:80))+Math.min(r.width,20)/100;
export function pavementMaterial(r:Road):StreetMaterial {
 return isUnpaved(r)?'path':r.surface==='paving_stones'||r.surface==='sett'?'paving':r.surface==='asphalt'?(isPedestrian(r)&&r.kind!=='cycleway'?'sidewalk':'asphalt'):r.kind==='cycleway'?'cycleway':isPedestrian(r)?'sidewalk':'asphalt';
}
/** Carriageways own junctions: another way's kerb can bound them but cannot
 * enter them. The same clipped triangles feed rendering and player grounding. */
export function streetGround(roads:Road[],openings:GroundStrip[]=[],aligned=new Set<string>()){
 const carriageways=new SurfaceMask(),pavements=new Map<string,GroundStrip[]>();
 for(const r of roads){const s=crossSection(r),q=stripQuads(r.points,r.width,s.lift,0,s.endLift===undefined?undefined:{endLift:s.endLift,length:s.taperLength??2},1,aligned.has(r.id)||['path','sidewalk'].includes(pavementMaterial(r)));pavements.set(r.id,q);if(isCarriageway(r)||promenade(r))for(const t of q)carriageways.add(t,junctionRank(r));}
 for(const q of openings)carriageways.add(q);
 const layers:SurfaceLayer<StreetMaterial>[]=[];
 for(const r of roads){
  const s=crossSection(r),clip=(q:GroundStrip[])=>q.flatMap(q=>carriageways.cut(q));
  const quads=(isCarriageway(r)||promenade(r))?pavements.get(r.id)!.flatMap(q=>carriageways.cut(q,junctionRank(r))):clip(pavements.get(r.id)!);
  layers.push({id:r.id,quads,material:pavementMaterial(r),priority:promenade(r)?51:s.lift>.08?50:isPedestrian(r)?30:isUnpaved(r)?10:20+junctionRank(r)/1000,solid:true});
  for(const side of s.kerbSides??[]){
   const curb=stripQuads(r.points,s.kerbWidth,s.kerbLift,(side==='left'?1:-1)*(r.width/2+s.kerbWidth/2),s.endLift===undefined?undefined:{endLift:s.endKerbLift??s.endLift,length:s.taperLength??2},1,true);
   layers.push({id:r.id+'-curb-'+side,quads:clip(curb),material:'curb',priority:45,solid:true});

  }
 }
 return {layers,carriageways};
}

import type {Road} from '../world/types';
import {terrainHeight} from '../world/math';
import {terrainCutBounds,terrainCutExclusions} from '../world/elevation';
import {crossSection,isPedestrian,isUnpaved,stripQuads,type GroundStrip} from './surfaces';
import {SurfaceMask,splitSurfaceAtLine,type SurfaceLayer} from './surface-layout';

export type StreetMaterial='asphalt'|'path'|'paving'|'cycleway'|'sidewalk'|'curb'|'grass';
export const isCarriageway=(r:Road)=>!isPedestrian(r)&&!['bridleway','steps'].includes(r.kind);
const promenade=(r:Road)=>r.kind==='pedestrian'&&r.width>=4;
/** Main streets and broad pedestrian boulevards retain their continuous
 * surface where a minor drive joins them. No extra vertical overlay. */
const junctionRank=(r:Road)=>({motorway:190,trunk:180,primary:175,secondary:170,tertiary:160,residential:150,unclassified:145,living_street:140}[r.kind]??(promenade(r)?130:isCarriageway(r)?110:80))+Math.min(r.width,20)/100;
export function pavementMaterial(r:Road):StreetMaterial {
 return isUnpaved(r)?'path':r.surface==='paving_stones'||r.surface==='sett'?'paving':r.surface==='asphalt'?(isPedestrian(r)&&r.kind!=='cycleway'?'sidewalk':'asphalt'):r.kind==='cycleway'?'cycleway':isPedestrian(r)?'sidewalk':'asphalt';
}
/** Keep graded soil on its side of a retaining wall. A wide strip sampled only
 * at its corners otherwise bridges a hard court cut with grass triangles. */
function respectRetainingWalls(quads:GroundStrip[]){
 const boundaries=terrainCutExclusions().map(points=>({points,b:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]}));
 if(!boundaries.length)return quads;
 return quads.flatMap(q=>{
  const nearby=boundaries.filter(({b})=>q.bounds[0]<=b[2]&&q.bounds[2]>=b[0]&&q.bounds[1]<=b[3]&&q.bounds[3]>=b[1]);
  if(!nearby.length)return [q];
  const lift={...q,heights:q.heights.map((y,i)=>y-terrainHeight(...q.points[i]))};let parts=[lift];
  for(const {points} of nearby)for(let i=0;i<points.length;i++)parts=parts.flatMap(p=>splitSurfaceAtLine(p,points[i],points[(i+1)%points.length]));
  if(parts.length===1)return [q];
  return parts.map(p=>{
   const cx=p.points.slice(0,3).reduce((s,v)=>s+v[0],0)/3,cz=p.points.slice(0,3).reduce((s,v)=>s+v[1],0)/3;
   // Sample just inside each fragment to choose the correct side at a seam.
   return {...p,heights:p.points.map((v,i)=>terrainHeight(v[0]+(cx-v[0])*1e-6,v[1]+(cz-v[1])*1e-6)+p.heights[i])};
  });
 });
}
/** Local graded soil outside a real/modelled kerb, not a change to the DEM or
 * building datum. Routes/plazas mask this ground; no parallel walk is invented. */
function vergeBands(r:Road,side:'left'|'right'){
 const s=crossSection(r),width=s.vergeWidth??0;if(width<=0)return {flat:[],slope:[]} as {flat:GroundStrip[];slope:GroundStrip[]};
 const boxes=terrainCutBounds(),xs=r.points.map(p=>p[0]),zs=r.points.map(p=>p[1]),pad=r.width/2+width+(s.vergeBlend??2)+1;
 const spacing=boxes.some(([x0,z0,x1,z1])=>Math.max(...xs)+pad>=x0&&Math.min(...xs)-pad<=x1&&Math.max(...zs)+pad>=z0&&Math.min(...zs)-pad<=z1)?1:4;
 const sign=side==='left'?1:-1,start=r.width/2+s.kerbWidth,height=s.vergeLift??s.kerbLift-.02,blend=s.vergeBlend??2;
 const terminal=s.endLift===undefined?undefined:{endLift:Math.min(height,s.endLift),length:s.taperLength??2};
 const flat=stripQuads(r.points,width,height,sign*(start+width/2),terminal,spacing);
 if(blend<=0)return {flat:respectRetainingWalls(flat),slope:[]};
 const slope=stripQuads(r.points,blend,height,sign*(start+width+blend/2),terminal,spacing);
 for(const q of slope)for(const i of side==='left'?[1,3]:[0,2])q.heights[i]=terrainHeight(...q.points[i]);
 return {flat:respectRetainingWalls(flat),slope:respectRetainingWalls(slope)};
}
export function vergeQuads(r:Road,side:'left'|'right'):GroundStrip[]{const {flat,slope}=vergeBands(r,side);return [...flat,...slope];}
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
  layers.push({id:r.id,quads,material:pavementMaterial(r),priority:promenade(r)?51:s.lift>.08?50:isPedestrian(r)?30:isUnpaved(r)?10:20+junctionRank(r)/1000,solid:s.lift>.08});
  for(const side of s.kerbSides??[]){
   const curb=stripQuads(r.points,s.kerbWidth,s.kerbLift,(side==='left'?1:-1)*(r.width/2+s.kerbWidth/2),s.endLift===undefined?undefined:{endLift:s.endKerbLift??s.endLift,length:s.taperLength??2},1,true);
   layers.push({id:r.id+'-curb-'+side,quads:clip(curb),material:'curb',priority:45,solid:true});
   const verge=vergeBands(r,side);
   // A far sidewalk's descending blend must not cut a hollow into the flat
   // retained soil immediately behind a nearer drive's curb.
   if(verge.flat.length)layers.push({id:r.id+'-grass-verge-'+side,quads:clip(verge.flat),material:'grass',priority:6});
   if(verge.slope.length)layers.push({id:r.id+'-grass-blend-'+side,quads:clip(verge.slope),material:'grass',priority:5});
  }
 }
 return {layers,carriageways};
}

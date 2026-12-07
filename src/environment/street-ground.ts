import type {Road} from '../world/types';
import {terrainHeight} from '../world/math';
import {terrainCutBounds} from '../world/elevation';
import {crossSection,isPedestrian,isUnpaved,stripQuads,type GroundStrip} from './surfaces';
import {SurfaceMask,type SurfaceLayer} from './surface-layout';

export type StreetMaterial='asphalt'|'path'|'paving'|'cycleway'|'sidewalk'|'curb'|'grass';
export const isCarriageway=(r:Road)=>!isPedestrian(r)&&!['bridleway','steps'].includes(r.kind);
export function pavementMaterial(r:Road):StreetMaterial {
 return isUnpaved(r)?'path':r.surface==='paving_stones'||r.surface==='sett'?'paving':r.surface==='asphalt'?'asphalt':r.kind==='cycleway'?'cycleway':isPedestrian(r)?'sidewalk':'asphalt';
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
 if(blend<=0)return {flat,slope:[]};
 const slope=stripQuads(r.points,blend,height,sign*(start+width+blend/2),terminal,spacing);
 for(const q of slope)for(const i of side==='left'?[1,3]:[0,2])q.heights[i]=terrainHeight(...q.points[i]);
 return {flat,slope};
}
export function vergeQuads(r:Road,side:'left'|'right'):GroundStrip[]{const {flat,slope}=vergeBands(r,side);return [...flat,...slope];}
/** Carriageways own junctions: another way's kerb can bound them but cannot
 * enter them. The same clipped triangles feed rendering and player grounding. */
export function streetGround(roads:Road[],openings:GroundStrip[]=[]){
 const carriageways=new SurfaceMask(),pavements=new Map<string,GroundStrip[]>();
 for(const r of roads){const s=crossSection(r),q=stripQuads(r.points,r.width,s.lift,0,s.endLift===undefined?undefined:{endLift:s.endLift,length:s.taperLength??2});pavements.set(r.id,q);if(isCarriageway(r))for(const t of q)carriageways.add(t);}
 for(const q of openings)carriageways.add(q);
 const layers:SurfaceLayer<StreetMaterial>[]=[];
 for(const r of roads){
  const s=crossSection(r),clip=(q:GroundStrip[])=>q.flatMap(q=>carriageways.cut(q));
  const quads=isCarriageway(r)?pavements.get(r.id)!:clip(pavements.get(r.id)!);
  layers.push({id:r.id,quads,material:pavementMaterial(r),priority:s.lift>.08?50:isPedestrian(r)?30:isUnpaved(r)?10:20,solid:s.lift>.08});
  for(const side of s.kerbSides??[]){
   const curb=stripQuads(r.points,s.kerbWidth,s.kerbLift,(side==='left'?1:-1)*(r.width/2+s.kerbWidth/2),s.endLift===undefined?undefined:{endLift:s.endKerbLift??s.endLift,length:s.taperLength??2});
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

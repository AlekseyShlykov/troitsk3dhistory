import type {WorldData,Year,ParkingArea,Point} from '../world/types';
import {stripQuads} from './surfaces';
import {polygonGround} from './public-spaces';
export const parkingAt=(data:WorldData,year:Year)=>(data.environment?.parkingAreas??[]).filter(p=>year>=p.from&&year<=p.to);
export const parkingGround=(p:ParkingArea)=>polygonGround(p.points,p.lift);
export function parkingSlots(p:ParkingArea){
 return p.rows.flatMap((r,row)=>{const dx=r.end[0]-r.start[0],dz=r.end[1]-r.start[1],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length,yaw=r.parallel?Math.atan2(dx,dz):Math.atan2(nx,nz);
  return Array.from({length:r.count},(_,i)=>({id:p.id+'-'+row+'-'+i,position:[r.start[0]+dx*(i+.5)/r.count+nx*r.inset,r.start[1]+dz*(i+.5)/r.count+nz*r.inset] as Point,yaw,spacing:length/r.count}));});
}

/** Only the lawn-facing stretches have a stone edge. Offset the centre
 * outwards so the parking polygon cannot swallow half of the kerb. */
export function parkingKerbs(p:ParkingArea) {
 const area=p.points.reduce((sum,[x,z],i)=>{
  const [u,v]=p.points[(i+1)%p.points.length];return sum+x*v-z*u;
 },0);
 return (p.kerbs??[]).flatMap(indices=>stripQuads(indices.map(i=>p.points[i]),.16,.165,area>0?-.08:.08,undefined,1,true));
}

import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {WorldData,Year,ParkingArea,Point} from '../world/types';
import {polygonGround} from './public-spaces';
import type {Batches} from './batch';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {terrainHeight} from '../world/math';
export const parkingAt=(data:WorldData,year:Year)=>(data.environment?.parkingAreas??[]).filter(p=>year>=p.from&&year<=p.to);
export const parkingGround=(p:ParkingArea)=>polygonGround(p.points,p.lift);
export function parkingSlots(p:ParkingArea){
 return p.rows.flatMap((r,row)=>{const dx=r.end[0]-r.start[0],dz=r.end[1]-r.start[1],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length,yaw=Math.atan2(nx,nz);
  return Array.from({length:r.count},(_,i)=>({id:p.id+'-'+row+'-'+i,position:[r.start[0]+dx*(i+.5)/r.count+nx*r.inset,r.start[1]+dz*(i+.5)/r.count+nz*r.inset] as Point,yaw,spacing:length/r.count}));});
}
export function parkingMarkings(p:ParkingArea,batches:Batches,mat:StandardMaterial){
 for(const row of p.rows){const dx=row.end[0]-row.start[0],dz=row.end[1]-row.start[1],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length,side=Math.sign(row.inset),yaw=Math.atan2(nx,nz);
  for(let i=0;i<=row.count;i++){const x=row.start[0]+dx*i/row.count+nx*side*2.35,z=row.start[1]+dz*i/row.count+nz*side*2.35;
   batches.add('parking-bay-markings','box',mat,new Vector3(x,terrainHeight(x,z)+p.lift+.009,z),new Vector3(.075,.008,4.35),yaw);}
 }
}

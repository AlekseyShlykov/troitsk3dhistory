import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {BusStop,Point,WorldData,Year} from '../world/types';
import type {Batches} from './batch';
import type {CollisionWorld} from '../player/collision';
import {terrainHeight} from '../world/math';
import {stripQuads,type GroundStrip} from './surfaces';

export const stopsAt=(data:WorldData,year:Year)=>(data.environment?.busStops??[]).filter(s=>year>=s.from&&year<=s.to&&!data.environment?.removed_ids.includes(s.id));
export function stopPoint(stop:BusStop,s:number,d:number):Point {
  return [stop.position[0]+Math.cos(stop.yaw)*s+Math.sin(stop.yaw)*d,stop.position[1]-Math.sin(stop.yaw)*s+Math.cos(stop.yaw)*d];
}
/** Platform triangles participate in the same ground lookup as road paving. */
export function stopPlatform(stop:BusStop):GroundStrip[] {
  return stripQuads([stopPoint(stop,-stop.platformWidth/2,stop.platformOffset??.5),stopPoint(stop,stop.platformWidth/2,stop.platformOffset??.5)],stop.platformDepth,.14);
}
export function busShelter(stop:BusStop,batch:Batches,m:Record<string,StandardMaterial>,collision:CollisionWorld) {
  const {width:w,depth:d,height:h,yaw}=stop;
  const floor=terrainHeight(...stop.position)+.14;
  const at=(s:number,y:number,z:number)=>{const p=stopPoint(stop,s,z);return new Vector3(p[0],floor+y,p[1]);};
  const box=(key:string,mat:StandardMaterial,s:number,y:number,z:number,sx:number,sy:number,sz:number)=>batch.add('stop-'+key,'box',mat,at(s,y,z),new Vector3(sx,sy,sz),yaw);
  const solid=(key:string,s:number,z:number,sx:number,sz:number,top:number)=>{
    const poly:Point[]=[[-sx/2,-sz/2],[sx/2,-sz/2],[sx/2,sz/2],[-sx/2,sz/2]].map(([a,b])=>stopPoint(stop,s+a,z+b));
    collision.colliders.push({id:stop.id+'-'+key,polygon:poly,bottom:floor,top:floor+top});
  };
  if(stop.shelter!=='pole'){
    box('roof',m.stopRoof,0,h,0,w+.5,.14,d+.45);
    for(const side of [-1,1])for(const z of [-d/2,d/2])box('posts',m.entryGray,side*w/2,h/2,z,.07,h,.07);
    const wall=stop.shelter==='metal'?m.entryGray:m.stopGlass;
    box('glass-back',wall,0,h/2,-d/2,w-.08,h-.2,.035);solid('back',0,-d/2,w,.07,h);
    for(const side of [-1,1]){
      box('glass-ends',wall,side*w/2,h/2,0,.035,h-.2,d);
      solid('end-'+side,side*w/2,0,.07,d,h);
    }
    for(const y of [.16,.85,h-.12])box('back-rails',m.entryGray,0,y,-d/2,w,.04,.055);
    box('information-frame',m.metal,-w/2+.7,1.35,-d/2+.04,1.18,1.95,.07);
    box('information-paper',m.stopPaper,-w/2+.7,1.35,-d/2+.085,1.04,1.81,.012);
    // Authored neutral information blocks; no copied advertisements.
    box('information-header',m.rinkBlue,-w/2+.7,2.02,-d/2+.098,.9,.22,.01);
    for(let i=0;i<5;i++)box('information-lines',m.entryGray,-w/2+.7,1.7-i*.2,-d/2+.10,.78,.035,.01);
    const seatX=.58,seatW=2.7;
    box('bench-seat',m.wood,seatX,.48,-.35,seatW,.09,.42);box('bench-back',m.wood,seatX,.82,-.57,seatW,.3,.065);
    for(const side of [-1,1])box('bench-legs',m.metal,seatX+side*1.05,.24,-.35,.055,.48,.32);
    solid('bench',seatX,-.4,seatW,.5,.98);
    for(const side of [-1,1]){
      box('bin',m.metal,side*(w/2+.4),.35,d/2,.34,.7,.34);
      box('bin-opening',m.rubber,side*(w/2+.4),.71,d/2,.29,.025,.29);
      solid('bin-'+side,side*(w/2+.4),d/2,.34,.34,.72);
    }
  }
  const signX=stop.shelter==='pole'?0:w/2+.9;
  box('sign-pole',m.entryGray,signX,1.7,d/2+.8,.055,3.4,.055);
  box('sign-blue',m.rinkBlue,signX,3,d/2+.8,.48,.7,.055);
  box('sign-white',m.entryWall,signX,3.05,d/2+.84,.34,.43,.015);
  box('sign-bus',m.metal,signX,3.05,d/2+.855,.25,.15,.01);
  for(const side of [-1,1])box('sign-wheels',m.metal,signX+side*.08,2.94,d/2+.855,.045,.055,.015);
  solid('pole',signX,d/2+.8,.055,.055,3.4);
}

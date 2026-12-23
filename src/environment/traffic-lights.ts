import type {Scene} from '@babylonjs/core/scene';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {CollisionWorld} from '../player/collision';
import type {Point,TrafficLight,WorldData,Year} from '../world/types';
import {terrainHeight} from '../world/math';
import type {Batches} from './batch';
import {color,material} from './materials';

export const trafficLightsAt=(data:WorldData,year:Year)=>(data.environment?.trafficLights??[]).filter(t=>t.from<=year&&t.to>=year);

/** Posts of one approach share the lit lamp; approaches at right angles differ. */
export const isGreen=(t:TrafficLight)=>Math.abs(Math.sin(t.yaw))>.7;

/** Grey post with a three-lamp head for the driver and a two-lamp head for the
 * walker across the road; on the highway a second head hangs over the lane. */
export function renderTrafficLights(scene:Scene,items:TrafficLight[],batches:Batches,collision:CollisionWorld){
  if(!items.length)return;
  const steel=material(scene,'signal-post','#767d80'),body=material(scene,'signal-body','#1d2022'),plate=material(scene,'signal-plate','#e4e6e2');
  const lamp=(name:string,off:string,on:string)=>{
    const dark=material(scene,'signal-'+name+'-off',off),lit=material(scene,'signal-'+name+'-on',on);lit.emissiveColor=color(on).scale(.75);return {dark,lit};
  };
  const red=lamp('red','#5a1f1c','#ff3b2c'),amber=lamp('amber','#5c4518','#ffb52e'),green=lamp('green','#1c4a35','#35e08a');
  for(const t of items){
    const [x,z]=t.position,y=terrainHeight(x,z),c=Math.cos(t.yaw),s=Math.sin(t.yaw),go=isGreen(t),tall=t.arm?5.9:3.4;
    // a: across the road to the driver's left, w: towards the driver.
    const at=(a:number,h:number,w:number)=>new Vector3(x+c*a+s*w,y+h,z-s*a+c*w);
    const box=(key:string,m:StandardMaterial,a:number,h:number,w:number,size:[number,number,number],turn=0)=>batches.add('signal-'+key,'box',m,at(a,h,w),new Vector3(...size),t.yaw+turn);
    const head=(a:number,h:number,board:boolean)=>{
      if(board)box('plates',plate,a,h,.1,[.56,1.12,.02]);
      box('heads',body,a,h,.2,[.3,.9,.18]);
      for(const [k,l,on] of [[.28,red,!go],[0,amber,false],[-.28,green,go]] as const){box('visors',body,a,h+k+.12,.37,[.25,.02,.18]);box('lamps',on?l.lit:l.dark,a,h+k,.3,[.19,.19,.02]);}
    };
    batches.add('signal-posts','cylinder',steel,at(0,tall/2,0),new Vector3(t.arm?.17:.1,tall,t.arm?.17:.1));
    head(0,2.75,t.arm>0);
    if(t.arm){box('arms',steel,t.arm/2,5.75,0,[t.arm,.09,.09]);head(t.arm-.2,5.35,true);}
    // The walker opposite waits while cars have green.
    const side=(h:number,l:typeof red,on:boolean)=>box('lamps',on?l.lit:l.dark,.21,h,0,[.02,.17,.17]);
    box('heads',body,.12,2.35,0,[.16,.52,.24]);side(2.47,red,go);side(2.23,green,!go);
    const r=.11;collision.colliders.push({id:t.id,polygon:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]] as Point[],bottom:y,top:y+tall});
  }
}

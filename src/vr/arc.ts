import type {CollisionWorld} from '../player/collision';
import {movementConfig} from '../player/config';
import type {Point} from '../world/types';
import type {Vec} from './room';

/** Where a jump would end: the way there, and the place when one can stand on it. */
export interface Aim {path:Vec[];end:Vec;free:boolean}
const STEP=.045,SPEED=10.5,FALL=9.8,GLANCE=28;

/** Follow a throw from the hand, or a straight glance, to the ground of the city.
 * Walls stop it: one cannot jump into a house or over a fence that hides the place. */
export function aim(from:Vec,[dx,dy,dz]:Vec,straight:boolean,collision:CollisionWorld,heightAt:(x:number,z:number,y?:number)=>number):Aim{
  const path:Vec[]=[from],speed=straight?16:SPEED;let [x,y,z]=from,fall=dy*speed,far=0;
  const end=(p:Vec,free:boolean):Aim=>{path.push(p);return {path,end:p,free};};
  while(far<(straight?GLANCE:60)&&path.length<140){
    const next:Vec=[x+dx*speed*STEP,y+fall*STEP,z+dz*speed*STEP];if(!straight)fall-=FALL*STEP;
    const length=Math.hypot(next[0]-x,next[1]-y,next[2]-z),open=collision.cameraDistance([x,y,z],next,.03);
    if(open<length-.001){const t=Math.max(0,open/length-.05);return end([x+(next[0]-x)*t,y+(next[1]-y)*t,z+(next[2]-z)*t],false);}
    const ground=heightAt(next[0],next[2],y);
    if(next[1]<=ground){
      const before=heightAt(x,z,y),t=Math.min(1,Math.max(0,(y-before)/Math.max(1e-6,y-before+ground-next[1])));
      const p:Point=[x+(next[0]-x)*t,z+(next[2]-z)*t];
      return end([p[0],heightAt(...p,y),p[1]],collision.isFree(p,movementConfig.radius));
    }
    [x,y,z]=next;far+=length;path.push(next);
  }
  return {path,end:path.at(-1)!,free:false};
}

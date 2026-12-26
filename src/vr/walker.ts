import type {CollisionWorld} from '../player/collision';
import {movementConfig} from '../player/config';
import {damp} from '../world/math';
import type {Point} from '../world/types';
import {Room,type Vec} from './room';

/** Slower than on the screen: in a headset the same pace feels twice as fast. */
export const PACE={walk:2.6,fast:6.2,turn:Math.PI/6};
type Ground=(x:number,z:number,approachY?:number)=>number;

/** Moves the visitor's room through the city by the same walls and ground as the ordinary walk. */
export class Walker{
  readonly room=new Room();speed=0;
  private vx=0;private vz=0;
  constructor(private collision:CollisionWorld,private heightAt:Ground){}
  /** Walk where the head looks. `stick`: to the right and forward, up to 1. */
  walk(dt:number,head:Vec,yaw:number,[right,forward]:Point,fast:boolean){
    const size=Math.hypot(right,forward),speed=size?(fast?PACE.fast:PACE.walk)*Math.min(1,size)/size:0,s=Math.sin(yaw),c=Math.cos(yaw);
    // A slow start is what makes people sick: be at the full pace within a few frames.
    this.vx=damp(this.vx,(s*forward+c*right)*speed,14,dt);this.vz=damp(this.vz,(c*forward-s*right)*speed,14,dt);
    this.speed=Math.hypot(this.vx,this.vz);
    if(this.speed<.02){this.speed=this.vx=this.vz=0;return;}
    const {room}=this;let from:Point=[head[0],head[2]];
    // Leaning into a wall is up to the visitor; the next step leads out of it.
    if(!this.collision.isFree(from,movementConfig.radius)){const free=this.free(from);if(!free)return;room.carry(from,free);from=free;}
    const next=this.collision.move(from,[this.vx*dt,this.vz*dt],movementConfig.radius);
    if(this.heightAt(...next,room.y)-room.y<movementConfig.stepHeight+.02)room.carry(from,next);
  }
  /** Keep the floor of the room on the ground under the head: at once, or softly over kerbs and steps. */
  settle(head:Vec,dt=Infinity){
    const {room}=this,floor=this.heightAt(head[0],head[2],room.y);
    room.y=Math.abs(floor-room.y)>2.5||dt===Infinity?floor:damp(room.y,floor,11,dt);
  }
  /** Stand on another place. `y`: the height one comes from, which tells a bridge from the ground below it. */
  jump(head:Vec,to:Point,y?:number){
    this.vx=this.vz=this.speed=0;
    const place=this.free(to);if(!place)return false;
    this.room.carry([head[0],head[2]],place);this.room.y=this.heightAt(...place,y);
    return true;
  }
  private free(p:Point){try{return this.collision.safePosition(p);}catch{return undefined;}}
}

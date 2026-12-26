import type {Point} from '../world/types';

export type Vec=[number,number,number];

/** Where the visitor's own room stands in the city. The headset tells where the head is inside
 * the room; walking, turning and jumping move the room and leave the head to the visitor.
 * Both sides are left-handed, as everywhere in Babylon; `yaw` 0 looks north, along z. */
export class Room{
  x=0;y=0;z=0;yaw=0;
  /** A place in the room as a place in the city. */
  out([x,y,z]:Vec):Vec{const c=Math.cos(this.yaw),s=Math.sin(this.yaw);return [this.x+x*c+z*s,this.y+y,this.z-x*s+z*c];}
  /** A place in the city as a place in the room. */
  into([x,y,z]:Vec):Vec{
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),dx=x-this.x,dz=z-this.z;
    return [dx*c-dz*s,y-this.y,dx*s+dz*c];
  }
  /** Turn around the head, which stays where it is. */
  turn(angle:number,[hx,hz]:Point){
    const [x,,z]=this.into([hx,0,hz]);this.yaw=wrap(this.yaw+angle);
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);this.x=hx-(x*c+z*s);this.z=hz-(z*c-x*s);
  }
  /** Bring the head over another place of the city. */
  carry([hx,hz]:Point,[x,z]:Point){this.x+=x-hx;this.z+=z-hz;}
  /** The same for WebXR, which is right-handed and wants the city seen from the room. */
  offset(){
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    return {position:{x:this.z*s-this.x*c,y:-this.y,z:this.x*s+this.z*c,w:1},orientation:{x:0,y:Math.sin(this.yaw/2),z:0,w:Math.cos(this.yaw/2)}};
  }
}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

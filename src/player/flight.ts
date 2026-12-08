import {damp,clamp} from '../world/math';
import type {CollisionWorld} from './collision';
import type {Point} from '../world/types';

export const flightConfig={speed:28,boost:42,maxAltitude:150,crouch:.18,takeoff:.85};
export type FlightMode='ground'|'takeoff'|'flying'|'landing';
/** Flight physics is independent of the avatar rig and camera renderer. */
export class Flight {
 mode:FlightMode='ground';time=0;speed=0;blend=0;
 private vx=0;private vy=0;private vz=0;private launchY=0;private landing?:Point;
 constructor(private collision:CollisionWorld,private heightAt:(x:number,z:number,y?:number)=>number){}
 get active(){return this.mode!=='ground';}
 get crouch(){return this.mode==='takeoff'&&this.time<flightConfig.crouch?Math.sin(this.time/flightConfig.crouch*Math.PI)*.16:0;}
 start(y:number){this.mode='takeoff';this.time=0;this.launchY=y;this.vx=this.vy=this.vz=this.speed=this.blend=0;}
 land(position:Point){this.landing=this.collision.safePosition(position);this.mode='landing';this.time=0;}
 reset(){this.mode='ground';this.time=0;this.vx=this.vy=this.vz=this.speed=this.blend=0;}
 update(dt:number,p:{x:number;y:number;z:number},m:{x:number;z:number;running:boolean},yaw:number,pitch:number,enabled=true){
  if(!this.active)return;
  if(!enabled){this.speed=0;return;}
  this.time+=dt;
  let tx=0,ty=0,tz=0;
  if(this.mode==='takeoff'){
   if(this.time<flightConfig.crouch)return;
   const t=clamp((this.time-flightConfig.crouch)/(flightConfig.takeoff-flightConfig.crouch),0,1);
   // An upright jump precedes the horizontal Superman pose and forward flight.
   ty=5.8;this.blend=clamp((t-.35)/.65,0,1);
   if(t>=1)this.mode='flying';
  }else if(this.mode==='landing'){
   const target=this.landing!,dx=target[0]-p.x,dz=target[1]-p.z,d=Math.hypot(dx,dz);
   tx=dx/Math.max(1,d)*Math.min(12,d*3);tz=dz/Math.max(1,d)*Math.min(12,d*3);
   ty=d<1?-Math.min(12,Math.max(1,(p.y-this.heightAt(...target))*3)):0;
   this.blend=d<1?clamp((p.y-this.heightAt(...target))/4,0,1):1;
  }else{
   const length=Math.max(1,Math.hypot(m.x,m.z)),speed=m.running?flightConfig.boost:flightConfig.speed;
   tx=(Math.sin(yaw)*Math.cos(pitch)*m.z+Math.cos(yaw)*m.x)*speed/length;
   ty=-Math.sin(pitch)*m.z*speed/length;
   tz=(Math.cos(yaw)*Math.cos(pitch)*m.z-Math.sin(yaw)*m.x)*speed/length;this.blend=1;
  }
  this.vx=damp(this.vx,tx,7,dt);this.vy=damp(this.vy,ty,7,dt);this.vz=damp(this.vz,tz,7,dt);
  const old=[p.x,p.y,p.z];const next=this.collision.moveAir([p.x,p.y,p.z],[this.vx*dt,this.vy*dt,this.vz*dt],.32,1.75);
  p.x=next[0];p.z=next[2];const floor=this.heightAt(p.x,p.z,p.y);
  p.y=clamp(next[1],floor,Math.max(floor,this.launchY)+flightConfig.maxAltitude);
  if(this.mode==='landing'&&Math.hypot(p.x-this.landing![0],p.z-this.landing![1])<1&&p.y<=floor+.04){p.y=floor;this.reset();}
  this.speed=Math.hypot(p.x-old[0],p.y-old[1],p.z-old[2])/Math.max(dt,.001);
 }
}

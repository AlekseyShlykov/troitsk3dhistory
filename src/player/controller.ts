import {Flight} from './flight';
import {FlightPose} from './flight-pose';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { CollisionWorld } from './collision';
import { Input } from './input';
import { Locomotion } from './animation';
import { angleDifference,clamp,damp } from '../world/math';
import type { Point } from '../world/types';
import { Bicycle } from './bicycle';
import { movementConfig } from './config';

export { movementConfig } from './config';
export class Player {
  readonly root:TransformNode;
  private readonly balance:TransformNode;
  animation!:Locomotion;
  riding=false;private bicycle!:Bicycle;
  readonly flight:Flight;private flightPose!:FlightPose;private flightEngaged=false;private flightPitch=0;private flightBank=0;
  speed=0; heading=0; verticalSpeed=0;grounded=true;
  private vx=0;private vz=0;
  constructor(private scene:Scene,readonly collision:CollisionWorld,private heightAt:(x:number,z:number,approachY?:number)=>number) {
    this.root=new TransformNode('civilian-player',scene);this.flight=new Flight(collision,heightAt);
    this.balance=new TransformNode('civilian-balance',scene);this.balance.parent=this.root;
  }
  async load() {
    const container=await LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/characters/civilian.glb`,this.scene);
    if(container.skeletons.length!==1) throw new Error('Civilian asset must contain a skin');
    container.addAllToScene();
    for(const group of container.animationGroups) group.stop();
    const pivot=new TransformNode('civilian-flight-pivot',this.scene);pivot.parent=this.balance;
    const model=new TransformNode('civilian-model',this.scene);model.parent=pivot;
    container.rootNodes.forEach(n=>{n.parent=model;});
    // Source GLB has unusual units. Normalize from bind-pose bounds once only.
    const bounds=model.getHierarchyBoundingVectors(true);
    const scale=movementConfig.height/(bounds.max.y-bounds.min.y);
    model.scaling.setAll(scale);model.position.y=-bounds.min.y*scale-.9;pivot.position.y=.9;
    this.flightPose=new FlightPose(pivot,container.transformNodes);
    // Quaternius faces glTF +Z; Babylon's glTF conversion preserves the forward axis here.
    model.rotation.y=0;
    for(const m of container.meshes) {m.isPickable=false;m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;}
    const clip=(name:string)=>{
      const g=container.animationGroups.find(g=>g.name.toLowerCase().endsWith(name.toLowerCase()));
      if(!g) throw new Error(`Missing ${name} animation`);return g;
    };
    this.animation=new Locomotion(clip('Idle'),clip('Walk'),clip('Run'));
    this.bicycle=new Bicycle(this.scene,this.balance,container.transformNodes);
    this.scene.onBeforeRenderObservable.add(()=>{
      if(this.riding)this.bicycle.pose();
      else if(this.flight.active)this.flightPose.update(this.flight.blend,this.flightPitch,this.flight.crouch,this.flightBank,this.flight.time);
    });
    return [...container.meshes,...this.bicycle.meshes];
  }
  toggleBike(){if(this.flight.active)return false;this.riding=!this.riding;this.balance.rotation.setAll(0);this.bicycle.enabled=this.riding;this.animation.setRiding(this.riding);this.vx=this.vz=this.speed=0;return true;}
  toggleFlight(){
    if(this.flight.active){if(this.flight.mode==='landing'){this.flight.mode='flying';return;}this.flight.land(this.position);return;}
    if(this.riding)this.toggleBike();this.flightBank=0;this.flight.start(this.root.position.y);this.flightEngaged=true;this.animation?.setRiding(true);this.vx=this.vz=this.speed=0;
  }
  private endFlight(){this.flight.reset();this.flightPose?.restore();this.flightEngaged=false;this.animation?.setRiding(false);this.verticalSpeed=0;}
  get bikeDebug(){return this.bicycle.debug;}
  teleport(p:Point){
    if(this.flightEngaged)this.endFlight();
    this.balance.rotation.setAll(0);
    const safe=this.collision.safePosition(p);
    this.root.position.set(safe[0],this.heightAt(...safe),safe[1]);
    this.vx=this.vz=this.speed=this.verticalSpeed=0;this.grounded=true;
  }
  update(dt:number,input:Input,yaw:number,enabled=true,pitch=0) {
    const m=enabled?input.movement:{x:0,z:0,turn:0,running:false};
    const turn=clamp(angleDifference(yaw,this.heading)/Math.max(.001,dt*1.8),-1,1);
    if(this.flight.active){
      this.flightPitch=pitch;this.flightBank=damp(this.flightBank,clamp(m.x+.72*turn*Math.abs(m.z),-1,1),6,dt);
      this.flight.update(dt,this.root.position,m,yaw,pitch,enabled);
      this.speed=this.flight.speed;this.grounded=!this.flight.active;this.heading=yaw;this.root.rotation.y=yaw;
      if(!this.flight.active)this.endFlight();else if(this.animation)this.animation.state=this.flight.mode;
      return;
    }
    const speed=this.riding?movementConfig.bikeSpeed:m.running?movementConfig.runSpeed:movementConfig.walkSpeed;
    const pace=speed/Math.max(1,Math.hypot(m.x,m.z));
    const tx=(Math.sin(yaw)*m.z+Math.cos(yaw)*m.x)*pace;
    const tz=(Math.cos(yaw)*m.z-Math.sin(yaw)*m.x)*pace;
    const rate=(m.x||m.z)?movementConfig.acceleration:movementConfig.deceleration;
    this.vx=damp(this.vx,tx,rate,dt);this.vz=damp(this.vz,tz,rate,dt);
    const p=this.root.position;
    const next=this.collision.move([p.x,p.z],[this.vx*dt,this.vz*dt],movementConfig.radius);
    const ground=this.heightAt(...next,p.y);
    const oldX=p.x,oldZ=p.z;
    if(ground-p.y<movementConfig.stepHeight+.02) {p.x=next[0];p.z=next[1];}
    const actualSpeed=Math.hypot(p.x-oldX,p.z-oldZ)/Math.max(dt,.001);
    this.speed=actualSpeed;
    const floor=p.x===next[0]&&p.z===next[1]?ground:this.heightAt(p.x,p.z,p.y);
    this.verticalSpeed-=movementConfig.gravity*dt;
    p.y+=this.verticalSpeed*dt;
    if(p.y<=floor||floor-p.y<=movementConfig.stepHeight&&this.grounded) {
      p.y=floor;this.verticalSpeed=0;this.grounded=true;
    } else this.grounded=false;
    if(m.turn||m.z||m.x) {
      this.heading=yaw;
      this.root.rotation.y=this.heading;
    }
    if(this.riding){
      this.bicycle.advance(actualSpeed*dt*(m.z<0?-1:1),dt);
      const speedFraction=Math.min(1,actualSpeed/8);
      this.balance.rotation.z=damp(this.balance.rotation.z,speedFraction*(-.21*turn+.016*Math.sin(this.bicycle.phase)),8,dt);
      const dx=.57*Math.sin(this.heading),dz=.57*Math.cos(this.heading);
      const rise=this.heightAt(p.x+dx,p.z+dz,p.y)-this.heightAt(p.x-dx,p.z-dz,p.y);
      this.balance.rotation.x=damp(this.balance.rotation.x,clamp(-Math.atan2(rise,1.14),-.28,.28),12,dt);
    }
    else this.animation?.update(actualSpeed,dt,m.z<0,m.running);
  }
  get position():Point {return [this.root.position.x,this.root.position.z];}
}

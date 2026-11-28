import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { CollisionWorld } from './collision';
import { Input } from './input';
import { Locomotion } from './animation';
import { damp } from '../world/math';
import type { Point } from '../world/types';
import { Bicycle } from './bicycle';
import { movementConfig } from './config';

export { movementConfig } from './config';
export class Player {
  readonly root:TransformNode;
  animation!:Locomotion;
  riding=false;private bicycle!:Bicycle;
  speed=0; heading=0; verticalSpeed=0;grounded=true;
  private vx=0;private vz=0;
  constructor(private scene:Scene,readonly collision:CollisionWorld,private heightAt:(x:number,z:number,approachY?:number)=>number) {
    this.root=new TransformNode('civilian-player',scene);
  }
  async load() {
    const container=await LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/characters/civilian.glb`,this.scene);
    if(container.skeletons.length!==1) throw new Error('Civilian asset must contain a skin');
    container.addAllToScene();
    for(const group of container.animationGroups) group.stop();
    const model=new TransformNode('civilian-model',this.scene);model.parent=this.root;
    container.rootNodes.forEach(n=>{n.parent=model;});
    // Source GLB has unusual units. Normalize from bind-pose bounds once only.
    const bounds=model.getHierarchyBoundingVectors(true);
    const scale=movementConfig.height/(bounds.max.y-bounds.min.y);
    model.scaling.setAll(scale);model.position.y=-bounds.min.y*scale;
    // Quaternius faces glTF +Z; Babylon's glTF conversion preserves the forward axis here.
    model.rotation.y=0;
    for(const m of container.meshes) {m.isPickable=false;m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;}
    const clip=(name:string)=>{
      const g=container.animationGroups.find(g=>g.name.toLowerCase().endsWith(name.toLowerCase()));
      if(!g) throw new Error(`Missing ${name} animation`);return g;
    };
    this.animation=new Locomotion(clip('Idle'),clip('Walk'),clip('Run'));
    this.bicycle=new Bicycle(this.scene,this.root,container.transformNodes);
    this.scene.onBeforeRenderObservable.add(()=>{if(this.riding)this.bicycle.pose();});
    return [...container.meshes,...this.bicycle.meshes];
  }
  toggleBike(){this.riding=!this.riding;this.bicycle.enabled=this.riding;this.animation.setRiding(this.riding);this.vx=this.vz=this.speed=0;}
  get bikeDebug(){return this.bicycle.debug;}
  teleport(p:Point){
    const safe=this.collision.safePosition(p);
    this.root.position.set(safe[0],this.heightAt(...safe),safe[1]);
    this.vx=this.vz=this.speed=this.verticalSpeed=0;
  }
  update(dt:number,input:Input,yaw:number,enabled=true) {
    const m=enabled?input.movement:{x:0,z:0,turn:0,running:false};
    const speed=this.riding?movementConfig.bikeSpeed:m.running?movementConfig.runSpeed:movementConfig.walkSpeed;
    const tx=(Math.sin(yaw)*m.z+Math.cos(yaw)*m.x)*speed;
    const tz=(Math.cos(yaw)*m.z-Math.sin(yaw)*m.x)*speed;
    const rate=(m.x||m.z)?movementConfig.acceleration:movementConfig.deceleration;
    this.vx=damp(this.vx,tx,rate,dt);this.vz=damp(this.vz,tz,rate,dt);
    const p=this.root.position;
    const next=this.collision.move([p.x,p.z],[this.vx*dt,this.vz*dt],movementConfig.radius);
    const ground=this.heightAt(...next,p.y);
    const oldX=p.x,oldZ=p.z;
    if(ground-p.y<movementConfig.stepHeight+.02) {p.x=next[0];p.z=next[1];}
    const actualSpeed=Math.hypot(p.x-oldX,p.z-oldZ)/Math.max(dt,.001);
    this.speed=actualSpeed;
    const floor=this.heightAt(p.x,p.z,p.y);
    this.verticalSpeed-=movementConfig.gravity*dt;
    p.y+=this.verticalSpeed*dt;
    if(p.y<=floor||floor-p.y<=movementConfig.stepHeight&&this.grounded) {
      p.y=floor;this.verticalSpeed=0;this.grounded=true;
    } else this.grounded=false;
    if(m.turn||m.z) {
      this.heading=yaw;
      this.root.rotation.y=this.heading;
    }
    if(this.riding)this.bicycle.advance(actualSpeed*dt*(m.z<0?-1:1));
    else this.animation?.update(actualSpeed,dt,m.z<0,m.running);
  }
  get position():Point {return [this.root.position.x,this.root.position.z];}
}

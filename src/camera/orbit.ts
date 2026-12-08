import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CollisionWorld } from '../player/collision';
import { clamp, damp, terrainHeight } from '../world/math';
import type { Settings } from '../world/types';

export class OrbitCamera {
  readonly camera:FreeCamera;
  yaw=0;pitch=.18;desiredDistance=4.8;actualDistance=4.8;
  private target=new Vector3();
  obstruction:number|null=null;
  constructor(scene:Scene,private collision:CollisionWorld) {
    this.camera=new FreeCamera('orbit-camera',new Vector3(0,3,-5),scene);
    this.camera.inputs.clear();this.camera.minZ=.2;this.camera.maxZ=800;this.camera.fov=Math.PI/3;
    scene.activeCamera=this.camera;
  }
  applyLook(look:number[],settings:Settings,flying=false){
    this.yaw+=look[0]*.003*settings.sensitivity;
    this.pitch=clamp(this.pitch+look[1]*.0025*settings.sensitivity,flying?-1.45:-1.05,flying?1.45:1.1);
    this.desiredDistance=clamp(this.desiredDistance+look[2]*.006,2,8);
  }
  update(dt:number,player:Vector3,look:number[],settings:Settings,snap=false,flying=false) {
    this.applyLook(look,settings,flying);
    this.camera.maxZ=settings.renderDistance;
    const target=player.add(new Vector3(0,1.35,0));
    // High follow rate avoids walking lag; camera orbit itself is never re-centered.
    this.target=snap||flying?target:Vector3.Lerp(this.target,target,1-Math.exp(-22*dt));
    const backwards=new Vector3(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    let desired=this.target.add(backwards.scale(this.desiredDistance));
    // Multi-ray probe includes near-plane clearance around narrow posts/corners.
    let allowed=this.desiredDistance;
    for(const offset of [-.18,0,.18]) {
      const start:[number,number,number]=[this.target.x+Math.cos(this.yaw)*offset,this.target.y,this.target.z-Math.sin(this.yaw)*offset];
      allowed=Math.min(allowed,this.collision.cameraDistance(start,[desired.x+Math.cos(this.yaw)*offset,desired.y,desired.z-Math.sin(this.yaw)*offset],.25));
    }
    // Terrain obstruction along the whole boom, not only the end point.
    for(let distance=.25;distance<allowed;distance+=.15) {
      const p=this.target.add(backwards.scale(distance));
      if(p.y<terrainHeight(p.x,p.z)+.22) {allowed=Math.max(.3,distance-.15);break;}
    }
    this.obstruction=allowed<this.desiredDistance-.05?allowed:null;
    // Retract immediately for safety; extend smoothly once line of sight clears.
    this.actualDistance=snap?allowed:allowed<this.actualDistance?allowed:damp(this.actualDistance,allowed,6,dt);
    desired=this.target.add(backwards.scale(this.actualDistance));
    desired.y=Math.max(desired.y,terrainHeight(desired.x,desired.z)+.22);
    this.camera.position.copyFrom(desired);
    this.camera.setTarget(this.target);
  }
}

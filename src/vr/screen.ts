import {TargetCamera} from '@babylonjs/core/Cameras/targetCamera';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {CreatePickingRay} from '@babylonjs/core/Culling/ray.core';
import type {Scene} from '@babylonjs/core/scene';
import {clamp} from '../world/math';
import type {Room,Vec} from './room';
import type {Eyes,Pointer,View} from './view';

const HEIGHT=1.62;
/** The same walk on the screen of the page: the mouse is both the head and the hand. */
export class Screen implements View{
  readonly inside=false;readonly camera:TargetCamera;active=false;
  private yaw=0;private pitch=0;private held=new Set<string>();private room?:Room;private menu=false;
  private mouse={x:-1,y:-1,down:false,moved:0};private clicks:{x:number;y:number}[]=[];private pressing=0;
  constructor(private scene:Scene,private canvas:HTMLCanvasElement){
    this.camera=new TargetCamera('screen',Vector3.Zero(),scene);this.camera.minZ=.1;this.camera.fov=1.05;this.camera.rotationQuaternion=new Quaternion();scene.activeCamera=this.camera;
    const {mouse}=this;
    canvas.addEventListener('pointerdown',e=>{if(!this.active)return;canvas.setPointerCapture(e.pointerId);Object.assign(mouse,{x:e.offsetX,y:e.offsetY,down:true,moved:0});});
    canvas.addEventListener('pointermove',e=>{
      if(mouse.down&&this.active){const dx=e.offsetX-mouse.x,dy=e.offsetY-mouse.y;mouse.moved+=Math.abs(dx)+Math.abs(dy);if(mouse.moved>6){this.yaw-=dx*.0032;this.pitch=clamp(this.pitch-dy*.0032,-1.3,1.3);}}
      mouse.x=e.offsetX;mouse.y=e.offsetY;
    });
    // A press that did not turn the head is a press of the trigger.
    canvas.addEventListener('pointerup',e=>{if(mouse.down&&mouse.moved<=6&&this.active)this.clicks.push({x:e.offsetX,y:e.offsetY});mouse.down=false;});
    canvas.addEventListener('pointercancel',()=>{mouse.down=false;});
    addEventListener('keydown',e=>{if(!this.active||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='KeyM')this.menu=true;else this.held.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault();});
    addEventListener('keyup',e=>{this.held.delete(e.code);});addEventListener('blur',()=>{this.held.clear();mouse.down=false;});
  }
  /** Look along the way of the city's own beginning. */
  look(yaw:number,pitch=0){this.yaw=yaw-(this.room?.yaw??0);this.pitch=pitch;this.draw();}
  private draw(){
    if(!this.room)return;
    this.camera.position.set(...this.room.out([0,HEIGHT,0]));
    Quaternion.RotationYawPitchRollToRef(this.room.yaw+this.yaw,this.pitch,0,this.camera.rotationQuaternion);
  }
  eyes():Eyes|undefined{return this.room&&{at:this.room.out([0,HEIGHT,0]),yaw:this.room.yaw+this.yaw,turned:this.camera.rotationQuaternion};}
  pointers():Pointer[]{
    if(!this.active)return [];
    const {held,mouse}=this,key=(...codes:string[])=>codes.some(c=>held.has(c))?1:0;
    // A click lasts two frames: one presses, the next lets go.
    if(this.clicks.length&&!this.pressing)this.pressing=2;
    const pressed=this.pressing===2,{x,y}=this.clicks[0]??mouse;
    if(this.pressing&&!--this.pressing)this.clicks.shift();
    const menu=this.menu,ray=CreatePickingRay(this.scene,x,y,Matrix.Identity(),this.camera);this.menu=false;
    return [{key:'mouse',hand:'none',from:ray.origin.asArray() as Vec,along:ray.direction.asArray() as Vec,pressed,straight:true,bare:true,
      stick:[key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),key('KeyW','ArrowUp')-key('KeyS','ArrowDown')],fast:!!key('ShiftLeft','ShiftRight'),menu}];
  }
  place(room:Room){this.room=room;this.draw();}
  reach(metres:number){this.camera.maxZ=metres;}
  rate(){return undefined;}
}

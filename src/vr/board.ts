import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Scene} from '@babylonjs/core/scene';
import type {Vec} from './room';

/** What belongs to the visitor and not to the city is drawn after it, over walls and haze. */
export const OVER=1;
export function own<T extends Mesh>(mesh:T,color:Color3|undefined,order:number){
  mesh.renderingGroupId=OVER;mesh.alphaIndex=order;mesh.isPickable=false;mesh.applyFog=false;mesh.alwaysSelectAsActiveMesh=true;
  if(color){const m=plain(mesh.name,mesh.getScene());m.emissiveColor=color;mesh.material=m;}
  return mesh;
}
export function plain(name:string,scene:Scene){
  const m=new StandardMaterial(name,scene);m.disableLighting=true;m.emissiveColor=Color3.White();m.specularColor=Color3.Black();m.backFaceCulling=false;return m;
}

/** A flat board that hangs in the air. One millimetre is one pixel. */
export class Board{
  readonly mesh:Mesh;private texture:DynamicTexture;private from:Vec=[0,0,0];private yaw=0;private tilt=0;
  constructor(scene:Scene,name:string,readonly width:number,readonly height:number,order:number){
    this.texture=new DynamicTexture(name,{width,height},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
    this.texture.hasAlpha=true;this.texture.anisotropicFilteringLevel=4;this.texture.wrapU=this.texture.wrapV=Texture.CLAMP_ADDRESSMODE;
    const m=plain(name,scene);m.emissiveTexture=m.opacityTexture=this.texture;m.diffuseColor=Color3.Black();m.emissiveColor=Color3.Black();
    this.mesh=own(MeshBuilder.CreatePlane(name,{width:width/1000,height:height/1000},scene),undefined,order);this.mesh.material=m;this.mesh.setEnabled(false);
  }
  /** Everything is painted anew; the picture goes to the graphics card once. */
  paint(draw:(c:CanvasRenderingContext2D)=>void){
    const c=this.texture.getContext() as CanvasRenderingContext2D;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,this.width,this.height);c.save();draw(c);c.restore();this.texture.update();
  }
  get shown(){return this.mesh.isEnabled();}
  hide(){this.mesh.setEnabled(false);}
  /** Hang it `ahead` of a place, facing back to it. */
  hang([x,y,z]:Vec,yaw:number,ahead:number,drop:number){
    this.yaw=yaw;this.tilt=Math.atan2(drop,ahead);this.from=[x+Math.sin(yaw)*ahead,y-drop,z+Math.cos(yaw)*ahead];
    this.mesh.position.set(...this.from);this.mesh.rotation.set(this.tilt,yaw,0);this.mesh.setEnabled(true);
  }
  get place(){return this.from;}
  /** Where a ray meets the board, in its pixels, and how far away that is. */
  meet([x,y,z]:Vec,[dx,dy,dz]:Vec):{x:number;y:number;distance:number}|undefined{
    if(!this.shown)return;
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),ct=Math.cos(this.tilt),st=Math.sin(this.tilt),[px,py,pz]=this.from;
    // Into the board's own axes: across, up and away from the visitor.
    const own=(ax:number,ay:number,az:number):Vec=>{const u=ax*c-az*s,w=ax*s+az*c;return [u,ay*ct+w*st,w*ct-ay*st];};
    const [ox,oy,oz]=own(x-px,y-py,z-pz),[vx,vy,vz]=own(dx,dy,dz);
    if(vz<1e-4||oz>=0)return;
    const distance=-oz/vz,u=(ox+vx*distance)*1000+this.width/2,v=this.height/2-(oy+vy*distance)*1000;
    return u>=0&&v>=0&&u<=this.width&&v<=this.height?{x:u,y:v,distance}:undefined;
  }
}

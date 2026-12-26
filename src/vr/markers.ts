import {Color3} from '@babylonjs/core/Maths/math.color';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {Aim} from './arc';
import {own,plain} from './board';
import type {Vec} from './room';
import type {Eyes,Pointer} from './view';

const GO=new Color3(.95,.79,.5),NO=new Color3(.76,.42,.37),DOTS=26;
/** What the visitor holds and where it points: controllers, rays, the way of a jump and its end. */
export class Markers{
  private held=new Map<string,{grip:Mesh;ray:Mesh}>();private dots:Mesh;private ring:Mesh;private shades:Mesh;private places=new Float32Array(DOTS*16);
  private dark=0;
  constructor(private scene:Scene){
    this.dots=own(MeshBuilder.CreateSphere('vr-way',{diameter:.035,segments:3},scene),GO.clone(),12);this.dots.thinInstanceSetBuffer('matrix',this.places,16,false);this.dots.setEnabled(false);
    this.ring=own(MeshBuilder.CreateTorus('vr-landing',{diameter:.75,thickness:.045,tessellation:28},scene),GO.clone(),12);this.ring.setEnabled(false);
    this.shades=own(MeshBuilder.CreatePlane('vr-shades',{size:6},scene),undefined,11);
    const picture=new DynamicTexture('vr-shades',256,scene,false),c=picture.getContext() as CanvasRenderingContext2D,g=c.createRadialGradient(128,128,0,128,128,128),m=plain('vr-shades',scene);
    g.addColorStop(0,'rgba(12,20,17,0)');g.addColorStop(.32,'rgba(12,20,17,0)');g.addColorStop(.62,'rgba(12,20,17,.85)');g.addColorStop(1,'rgba(12,20,17,.85)');
    c.fillStyle=g;c.fillRect(0,0,256,256);picture.update();picture.hasAlpha=true;m.opacityTexture=picture;m.emissiveColor=new Color3(.047,.078,.067);this.shades.material=m;this.shades.setEnabled(false);
  }
  /** Draw every pointer up to what it touches. `reach`: metres, 0 hides its ray. */
  hold(pointers:Pointer[],reach:(p:Pointer)=>number){
    const now=new Set<string>();
    for(const p of pointers){
      if(p.key==='mouse')continue;
      now.add(p.key);let h=this.held.get(p.key);
      if(!h){
        const grip=own(MeshBuilder.CreateCapsule('vr-hand',{height:.12,radius:.017,tessellation:8,capSubdivisions:3},this.scene),new Color3(.16,.22,.2),13),ray=own(MeshBuilder.CreateCylinder('vr-ray',{height:1,diameter:.005,tessellation:5},this.scene),GO.clone(),13);
        for(const mesh of [grip,ray])mesh.rotationQuaternion=new Quaternion();(ray.material as StandardMaterial).alpha=.6;this.held.set(p.key,h={grip,ray});
      }
      h.grip.setEnabled(!!p.grip);
      if(p.grip){h.grip.position.copyFrom(p.grip.at);h.grip.rotationQuaternion!.copyFrom(p.grip.turned).multiplyInPlace(ALONG);}
      const length=reach(p);h.ray.setEnabled(length>0);
      if(length>0){
        const [x,y,z]=p.along;h.ray.position.set(p.from[0]+x*length/2,p.from[1]+y*length/2,p.from[2]+z*length/2);h.ray.scaling.y=length;
        Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly,new Vector3(x,y,z),h.ray.rotationQuaternion!);
      }
    }
    for(const [key,h] of this.held)if(!now.has(key)){h.grip.setEnabled(false);h.ray.setEnabled(false);}
  }
  /** Show where a jump leads. */
  jump(a?:Aim){
    this.dots.setEnabled(!!a);this.ring.setEnabled(!!a);if(!a)return;
    const steps=a.path.length-1;
    for(let i=0;i<DOTS;i++){
      // The first ones are skipped: they would hang right before the eyes.
      const t=steps*(i+1.5)/(DOTS+.5),k=Math.min(steps-1,Math.floor(t)),f=t-k,p=a.path[k],q=a.path[k+1];
      Matrix.TranslationToRef(p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,p[2]+(q[2]-p[2])*f,PLACE);PLACE.copyToArray(this.places,i*16);
    }
    this.dots.thinInstanceBufferUpdated('matrix');this.ring.position.set(a.end[0],a.end[1]+.03,a.end[2]);
    for(const m of [this.dots,this.ring])(m.material as StandardMaterial).emissiveColor.copyFrom(a.free?GO:NO);
    this.ring.scaling.setAll(a.free?1:.45);
  }
  /** Darken the edges of the view while the city moves past: that is where the eyes disagree with the body. */
  shade(eyes:Eyes,wanted:boolean,dt:number){
    this.dark+=((wanted?1:0)-this.dark)*Math.min(1,dt*9);const on=this.dark>.02;this.shades.setEnabled(on);if(!on)return;
    this.shades.visibility=this.dark;(this.shades.rotationQuaternion??=new Quaternion()).copyFrom(eyes.turned);
    Vector3.Forward().rotateByQuaternionToRef(eyes.turned,AHEAD);this.shades.position.set(...eyes.at).addInPlace(AHEAD.scaleInPlace(1.6));
  }
}
/** A capsule stands upright; a controller lies along the forearm. */
const ALONG=Quaternion.RotationAxis(new Vector3(1,0,0),Math.PI/2),PLACE=new Matrix(),AHEAD=new Vector3();

/** Hides the city while another one is being built: moving pictures that lag behind the head make people sick. */
export class Curtain{
  private mesh:Mesh;private seen=0;
  constructor(scene:Scene){this.mesh=own(MeshBuilder.CreateSphere('vr-curtain',{diameter:60,segments:6,sideOrientation:1},scene),new Color3(.8,.86,.84),10);this.mesh.setEnabled(false);}
  get closed(){return this.seen>=1;}
  /** Call every frame. */
  draw(closing:boolean,at:Vec,color:Color3,dt:number){
    this.seen=closing?Math.min(1,this.seen+dt*5):Math.max(0,this.seen-dt*2.5);this.mesh.setEnabled(this.seen>0);if(!this.seen)return;
    this.mesh.position.set(...at);this.mesh.visibility=this.seen;
    // Softer than the haze of a bright day, never quite black at night.
    (this.mesh.material as StandardMaterial).emissiveColor.set(.12+color.r*.6,.15+color.g*.6,.15+color.b*.6);
  }
}

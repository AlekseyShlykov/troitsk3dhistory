import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';

/** Casters farther than this from the walker are left out even under a low sun. */
const RANGE=140;
/** Where the casters of the loaded city come from. */
export interface CasterSource {version:number;castersNear(x:number,z:number,range:number):Iterable<AbstractMesh>}

/** Cache the local shadow map between changes of sun angle or
 * sixteen-metre cells; the existing contact shadow follows the moving avatar.
 * High quality retains animated avatar/bike shadows. */
export class LocalShadows {
 private key='';private version=-1;private drawn=0;readonly stats={casters:0,updates:0,cached:true};
 constructor(private shadow:ShadowGenerator,private sun:DirectionalLight,private city:CasterSource,private actors:AbstractMesh[],private dynamic=false){
  this.stats.cached=!dynamic;
  shadow.getShadowMap()!.refreshRate=dynamic?2:0;
 }
 update(position:Vector3,angle=0){
  const x=Math.round(position.x/16)*16,z=Math.round(position.z/16)*16,key=x+':'+z+':'+angle,{city,sun}=this;
  const dir=sun.direction??new Vector3(-6/11,-10/11,4/11);
  if(this.dynamic)sun.position.set(position.x-dir.x*110,position.y-dir.y*110,position.z-dir.z*110);
  if(key===this.key&&city.version===this.version)return;
  const moved=key!==this.key;this.key=key;this.version=city.version;
  const selected=this.select(x,z,dir),mark=selected.reduce((sum,m)=>(Math.imul(sum,31)+m.uniqueId)|0,selected.length);
  // A sector that came in far away changes nothing here.
  if(!moved&&mark===this.drawn)return;
  this.drawn=mark;
  this.shadow.getShadowMap()!.renderList=this.dynamic?[...selected,...this.actors]:selected;
  // Height is snapped too: flight must not trigger a new static map each frame.
  if(!this.dynamic)sun.position.set(x-dir.x*110,-dir.y*110,z-dir.z*110);
  this.shadow.getShadowMap()!.resetRefreshCounter();this.stats.casters=selected.length;this.stats.updates++;
 }
 /** Only what falls inside the box that the light looks at: the rest would be sent and clipped. */
 private select(x:number,z:number,dir:Vector3){
  const right=Vector3.Cross(Vector3.Up(),dir).normalize(),up=Vector3.Cross(dir,right),half=(this.sun.orthoRight||80)+8,selected:AbstractMesh[]=[];
  for(const mesh of this.city.castersNear(x,z,RANGE)){
   const {boundingBox:{minimumWorld:a,maximumWorld:b},boundingSphere:{centerWorld:c,radiusWorld:r}}=mesh.getBoundingInfo();
   if(a.x>x+RANGE||b.x<x-RANGE||a.z>z+RANGE||b.z<z-RANGE)continue;
   const dx=c.x-x,dz=c.z-z;
   if(Math.abs(dx*right.x+c.y*right.y+dz*right.z)<=half+r&&Math.abs(dx*up.x+c.y*up.y+dz*up.z)<=half+r)selected.push(mesh);
  }
  return selected;
 }
}

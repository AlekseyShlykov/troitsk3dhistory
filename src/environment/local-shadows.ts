import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import {SpatialIndex,type Bounds} from '../world/spatial-index';

/** Cache the local shadow map between changes of sun angle or
 * sixteen-metre cells; the existing contact shadow follows the moving avatar.
 * High quality retains animated avatar/bike shadows. */
export class LocalShadows {
 private index=new SpatialIndex<{mesh:AbstractMesh;bounds:Bounds}>(64);
 private key='';readonly stats={casters:0,updates:0,cached:true};
 constructor(private shadow:ShadowGenerator,private sun:DirectionalLight,meshes:AbstractMesh[],private actors:AbstractMesh[],private dynamic=false){
  this.stats.cached=!dynamic;
  for(const mesh of meshes){const box=mesh.getBoundingInfo().boundingBox;this.index.add({mesh,bounds:[box.minimumWorld.x,box.minimumWorld.z,box.maximumWorld.x,box.maximumWorld.z]},[box.minimumWorld.x,box.minimumWorld.z,box.maximumWorld.x,box.maximumWorld.z]);}
  shadow.getShadowMap()!.refreshRate=dynamic?2:0;
 }
 update(position:Vector3,angle=0){
  const x=Math.round(position.x/16)*16,z=Math.round(position.z/16)*16,key=x+':'+z+':'+angle;
  const dir=this.sun.direction;
  const sx=dir?-dir.x*110:60,sy=dir?-dir.y*110:100,sz=dir?-dir.z*110:-40;
  if(this.dynamic)this.sun.position.set(position.x+sx,position.y+sy,position.z+sz);
  if(key===this.key)return;
  this.key=key;const range=140;
  const selected=[...this.index.query([x-range,z-range,x+range,z+range])].filter(({bounds:b})=>b[0]<=x+range&&b[2]>=x-range&&b[1]<=z+range&&b[3]>=z-range).map(s=>s.mesh);
  this.shadow.getShadowMap()!.renderList=this.dynamic?[...selected,...this.actors]:selected;
  // Height is snapped too: flight must not trigger a new static map each frame.
  if(!this.dynamic)this.sun.position.set(x+sx,sy,z+sz);
  this.shadow.getShadowMap()!.resetRefreshCounter();this.stats.casters=selected.length;this.stats.updates++;
 }
}

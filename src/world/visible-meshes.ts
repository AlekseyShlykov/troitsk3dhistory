import type {Scene} from '@babylonjs/core/scene';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';

/** Chooses the meshes that Babylon examines for a frame. The city has tens of thousands of still
 * meshes: following the pointers of each one costs more than drawing the few hundred in view.
 * Their spheres lie side by side in one array, measured again after a mesh comes or goes. */
export class VisibleMeshes{
  private meshes:AbstractMesh[]=[];
  private spheres=new Float32Array(0);
  private stale=true;
  private found={data:[] as AbstractMesh[],length:0};
  constructor(private scene:Scene){
    const measure=()=>{this.stale=true;};
    scene.onNewMeshAddedObservable.add(measure);
    scene.onMeshRemovedObservable.add(measure);
  }
  private measure(){
    this.meshes=[...this.scene.meshes];this.stale=false;
    if(this.spheres.length<this.meshes.length*4)this.spheres=new Float32Array(this.meshes.length*4+1024);
    for(const [i,mesh] of this.meshes.entries()){
      // A mesh that can move keeps the rules of the engine, whatever its place now.
      // The simpler shape of another mesh is only ever drawn in its place.
      const still=mesh.isWorldMatrixFrozen&&!mesh.alwaysSelectAsActiveMesh,{centerWorld:c,radiusWorld:r}=mesh.getBoundingInfo().boundingSphere;
      this.spheres.set([c.x,c.y,c.z,mesh.isBlocked?-Infinity:still?r+.01:Infinity],i*4);
    }
  }
  /** Everything whose sphere touches the view, in the order of the scene. */
  collect(){
    const planes=this.scene.frustumPlanes,found=this.found;
    if(this.scene.skipFrustumClipping||!planes?.length)return {data:this.scene.meshes,length:this.scene.meshes.length};
    if(this.stale)this.measure();
    const p=planes.flatMap(({normal:n,d})=>[n.x,n.y,n.z,d]),s=this.spheres;
    let count=0;
    next:for(let i=0,k=0;i<this.meshes.length;i++,k+=4){
      const x=s[k],y=s[k+1],z=s[k+2],r=-s[k+3];
      for(let q=0;q<p.length;q+=4)if(p[q]*x+p[q+1]*y+p[q+2]*z+p[q+3]<=r)continue next;
      found.data[count++]=this.meshes[i];
    }
    found.data.length=found.length=count;
    return found;
  }
}

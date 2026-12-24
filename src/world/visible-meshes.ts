import type {Scene} from '@babylonjs/core/scene';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';

/** Chooses the meshes that Babylon examines for a frame. The city has thousands of still
 * meshes: following the pointers of each one costs more than drawing the few hundred in view.
 * Their spheres lie side by side in one array; meshes that come or go change only their own place. */
export class VisibleMeshes{
  private meshes:AbstractMesh[]=[];
  private places=new Map<AbstractMesh,number>();
  private spheres=new Float32Array(4096);
  private found={data:[] as AbstractMesh[],length:0};
  private order=new Float64Array(1024);
  constructor(private scene:Scene){
    // The engine tells about a removed mesh at once, about a new one only some time later.
    scene.onMeshRemovedObservable.add(mesh=>{this.remove(mesh);});
  }
  /** Measure again everything that is there, after a still mesh was moved by hand. */
  invalidate(){this.meshes=[];this.places.clear();}
  private remove(mesh:AbstractMesh){
    const at=this.places.get(mesh);
    if(at===undefined)return;
    const last=this.meshes.pop()!,from=this.meshes.length*4;this.places.delete(mesh);
    if(last===mesh)return;
    this.meshes[at]=last;this.places.set(last,at);this.spheres.copyWithin(at*4,from,from+4);
  }
  private measure(){
    for(const mesh of this.scene.meshes){
      if(this.places.has(mesh))continue;
      const at=this.meshes.length;this.meshes.push(mesh);this.places.set(mesh,at);
      if(this.spheres.length<this.meshes.length*4){const grown=new Float32Array(this.spheres.length*2);grown.set(this.spheres);this.spheres=grown;}
      // A mesh that can move keeps the rules of the engine, whatever its place now.
      // The simpler shape of another mesh is only ever drawn in its place.
      const still=mesh.isWorldMatrixFrozen&&!mesh.alwaysSelectAsActiveMesh,{centerWorld:c,radiusWorld:r}=mesh.getBoundingInfo().boundingSphere;
      this.spheres.set([c.x,c.y,c.z,mesh.isBlocked?-Infinity:still?r+.01:Infinity],at*4);
    }
  }
  /** Everything whose sphere touches the view, one material after another: changing it costs more than a draw call. */
  collect(){
    const planes=this.scene.frustumPlanes,found=this.found;
    if(this.scene.skipFrustumClipping||!planes?.length)return {data:this.scene.meshes,length:this.scene.meshes.length};
    if(this.meshes.length!==this.scene.meshes.length)this.measure();
    const p=planes.flatMap(({normal:n,d})=>[n.x,n.y,n.z,d]),s=this.spheres;
    let count=0;
    next:for(let i=0,k=0;i<this.meshes.length;i++,k+=4){
      const x=s[k],y=s[k+1],z=s[k+2],r=-s[k+3];
      for(let q=0;q<p.length;q+=4)if(p[q]*x+p[q+1]*y+p[q+2]*z+p[q+3]<=r)continue next;
      if(count===this.order.length){const grown=new Float64Array(count*2);grown.set(this.order);this.order=grown;}
      this.order[count++]=(this.meshes[i].material?.uniqueId??0)*0x100000+i;
    }
    const order=this.order.subarray(0,count).sort();
    for(let i=0;i<count;i++)found.data[i]=this.meshes[order[i]%0x100000];
    found.data.length=found.length=count;
    return found;
  }
}

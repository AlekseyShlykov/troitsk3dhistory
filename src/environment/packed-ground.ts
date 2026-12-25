import {fadeBeyond,uploadGround} from '../world/upload';
import {rimDepth} from './lawn';
import {terrainHeight} from '../world/math';
import {CELL} from './sector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Year} from '../world/types';

export interface Chunk {material:string;key:string;faces:number;vertices:number;indices:number}
/** Finished ground of one sector. */
export interface PackedGround {
  year:Year;sector:string;chunks:Chunk[];xyz:Float32Array;refs:Uint32Array;uv:Float32Array;
  terrain:Float32Array;
  /** Four small whole numbers a vertex, ready for the graphics card. */
  normals:Int16Array;triangles:Uint32Array;flags:Uint8Array;
}

/** One ordered XYZ dictionary drives the GPU and walking. Vertical rims
 * are never included in the walkable surface. The two triangles and the
 * tolerance at their common diagonal match stripHeight. */
export class PackedHeights {
  private cells=new Map<number,number[]>();
  constructor(private xyz:Float32Array,private refs:Uint32Array){}
  add(i:number,tri:boolean){
    const p=this.xyz,r=this.refs,a=r[i]*3,b=r[i+1]*3,c=r[i+2]*3,d=tri?c:r[i+3]*3;
    const minX=Math.floor(Math.min(p[a],p[b],p[c],p[d])/8),maxX=Math.floor(Math.max(p[a],p[b],p[c],p[d])/8);
    const minZ=Math.floor(Math.min(p[a+2],p[b+2],p[c+2],p[d+2])/8),maxZ=Math.floor(Math.max(p[a+2],p[b+2],p[c+2],p[d+2])/8);
    for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
      const key=x*65536+z;
      let cell=this.cells.get(key);if(!cell)this.cells.set(key,cell=[]);
      cell.push(tri?~i:i);
    }
  }
  height(x:number,z:number){
    const list=this.cells.get(Math.floor(x/8)*65536+Math.floor(z/8));
    let y=-Infinity;
    if(!list)return y;
    const p=this.xyz,r=this.refs;
    for(const id of list){
      const i=id<0?~id:id;
      const p0=3*r[i],p1=3*r[i+1],p2=3*r[i+2],p3=id<0?p2:3*r[i+3];
      if(x<Math.min(p[p0],p[p1],p[p2],p[p3])-1e-7||x>Math.max(p[p0],p[p1],p[p2],p[p3])+1e-7||
         z<Math.min(p[p0+2],p[p1+2],p[p2+2],p[p3+2])-1e-7||z>Math.max(p[p0+2],p[p1+2],p[p2+2],p[p3+2])+1e-7)continue;
      for(let j=0;j<=(id<0?0:1);j++){
        const a=r[i+j]*3,b=r[i+2]*3,c=r[i+1+j*2]*3;
        const dx=p[b]-p[c],dz=p[b+2]-p[c+2];
        const den=dz*(p[a]-p[c])-dx*(p[a+2]-p[c+2]);
        if(Math.abs(den)<1e-10)continue;
        const u=(dz*(x-p[c])-dx*(z-p[c+2]))/den;
        const v=((p[c+2]-p[a+2])*(x-p[c])+(p[a]-p[c])*(z-p[c+2]))/den,w=1-u-v;
        if(Math.min(u,v,w)>=-1e-7){
          y=Math.max(y,u*p[a+1]+v*p[b+1]+w*p[c+1]);break;
        }
      }
    }
    return y;
  }
}

/** A draw call costs as much as several thousand triangles: only what has more than this is cut up for culling. */
const WHOLE_LAWN=60000,WHOLE_PAVING=24000;
/** Kerbs are thinner than a pixel beyond this many metres. */
const KERB_FADE=230;

/** Lawn and bare soil of a sector, by cells. Directions were computed for the whole city at once,
 * so slopes stay smooth across the edges. One step a mesh, so that a walk is not interrupted. */
export function* addTerrain(scene:Scene,meshes:Mesh[],mat:StandardMaterial,{terrain:p,triangles:idx,normals}:PackedGround){
  const groups=new Map<string,ArrayLike<number>&Iterable<number>>(),cells=new Map<string,number[]>();
  if(idx.length<=WHOLE_LAWN*3)groups.set('all',idx);
  else for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
    const key=Math.floor((p[a]+p[b]+p[c])/3/CELL)+':'+Math.floor((p[a+2]+p[b+2]+p[c+2])/3/CELL);
    let list=cells.get(key);if(!list){cells.set(key,list=[]);groups.set(key,list);}
    list.push(idx[i],idx[i+1],idx[i+2]);
  }
  const slots=new Int32Array(p.length/3);
  for(const [key,list] of groups){
    let count=0;
    for(const id of list)if(!slots[id])slots[id]=++count;
    const xyz=new Float32Array(count*3),n=new Int16Array(count*4),uv=new Float32Array(count*2),colors=new Uint8Array(count*4);
    const indices=count<65535?new Uint16Array(list.length):new Uint32Array(list.length);
    for(let i=0;i<list.length;i++){
      const id=list[i],offset=3*id,k=Math.abs(slots[id])-1;
      indices[i]=k;
      if(slots[id]<0)continue;
      slots[id]=-slots[id];
      for(let j=0;j<3;j++){xyz[k*3+j]=p[offset+j];n[k*4+j]=normals[id*4+j];}
      const x=p[offset],z=p[offset+2],v=.93+.055*Math.sin(x/23)*Math.cos(z/31);
      uv[k*2]=x/2;uv[k*2+1]=z/2;
      colors[k*4]=colors[k*4+1]=Math.round(v*255);colors[k*4+2]=Math.round(.98*v*255);colors[k*4+3]=255;
    }
    for(const id of list)slots[id]=0;
    const mesh=new Mesh('dem-relief-cell-'+key,scene);
    uploadGround(mesh,xyz,n,uv,indices,colors);
    mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false;mesh.freezeWorldMatrix();
    meshes.push(mesh);yield;
  }
}

/** Heights to walk on, without anything to draw. */
export function pavingHeights({flags,refs,xyz}:PackedGround){
  const index=new PackedHeights(xyz,refs);
  for(let f=0,r=0;f<flags.length;f++){
    const tri=!!(flags[f]&1),side=!!(flags[f]&2);
    if(!side)index.add(r,tri);
    r+=side?2:tri?3:4;
  }
  return index;
}

/** Corners that neighbouring faces have in common are sent once: the graphics card spends most of a
 * frame on vertices. `corner` is a place in the dictionary of the sector. */
class Corners {
  private slots:Int32Array;private owners:Int32Array;
  constructor(places:number){this.slots=new Int32Array(places);this.owners=new Int32Array(places);}
  get(corner:number,owner:number){return this.owners[corner]===owner?this.slots[corner]:-1;}
  set(corner:number,owner:number,vertex:number){this.owners[corner]=owner;this.slots[corner]=vertex;}
}
/** Rims that turn by less than this (cosine) are shaded as one curve. */
const SMOOTH_RIM=.9;
type Paving={id:number;p:Float32Array;tex:Float32Array;ways:Float32Array;indices:Uint32Array;v:number;i:number;left:number};

/** Direction of every corner: the mean of its faces, packed for the graphics card. */
function directions(p:Float32Array,indices:ArrayLike<number>){
  const sum=new Float32Array(p.length),out=new Int16Array(p.length/3*4);
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
    const ux=p[a]-p[b],uy=p[a+1]-p[b+1],uz=p[a+2]-p[b+2],vx=p[c]-p[b],vy=p[c+1]-p[b+1],vz=p[c+2]-p[b+2];
    let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.sqrt(x*x+y*y+z*z)||1;x/=l;y/=l;z/=l;
    for(let k=0,at=a;k<3;k++,at=k===1?b:c){sum[at]+=x;sum[at+1]+=y;sum[at+2]+=z;}
  }
  for(let i=0,k=0;i<sum.length;i+=3,k+=4){
    const x=sum[i],y=sum[i+1],z=sum[i+2],l=32767/(Math.sqrt(x*x+y*y+z*z)||1);
    out[k]=Math.round(x*l);out[k+1]=Math.round(y*l);out[k+2]=Math.round(z*l);
  }
  return out;
}

export function* addPaving(scene:Scene,meshes:Mesh[],ground:PackedGround,getMaterial:(key:string)=>StandardMaterial){
  const {flags,refs,xyz,uv}=ground,tops=new Corners(xyz.length/3),rims=new Corners(xyz.length/3);
  // The cells of one finish go into one mesh unless there is a lot of it.
  const totals=new Map<string,{vertices:number;indices:number;chunks:number}>();
  for(const c of ground.chunks){
    const t=totals.get(c.material)??{vertices:0,indices:0,chunks:0};totals.set(c.material,t);
    t.vertices+=c.vertices;t.indices+=c.indices;t.chunks++;
  }
  const open=new Map<string,Paving>();
  let f=0,r=0,u=0,made=0;
  for(const chunk of ground.chunks){
    const mat=getMaterial(chunk.material),total=totals.get(chunk.material)!,whole=total.indices<=WHOLE_PAVING*3;mat.backFaceCulling=false;
    let t=open.get(chunk.material);
    if(!t){
      const {vertices,indices,chunks}=whole?total:{...chunk,chunks:1};
      t={id:++made,p:new Float32Array(vertices*3),tex:new Float32Array(vertices*2),ways:new Float32Array(vertices*2),indices:new Uint32Array(indices),v:0,i:0,left:chunks};
      if(whole)open.set(chunk.material,t);
    }
    const {id,p,tex,ways,indices}=t,q=[0,0,0,0];
    for(let j=0;j<chunk.faces;j++){
      const code=flags[f++];
      if(code&2){
        // Two corners above, two below: each upright edge is a pair of vertices.
        const a=refs[r],b=refs[r+1],length=uv[u+1]-uv[u];r+=2;
        let dx=xyz[3*b]-xyz[3*a],dz=xyz[3*b+2]-xyz[3*a+2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
        const known=(corner:number)=>{const at=rims.get(corner,id);return at>=0&&ways[2*at]*dx+ways[2*at+1]*dz>SMOOTH_RIM?at:-1;};
        const add=(corner:number,along:number)=>{
          const at=t.v,k=3*corner;t.v+=2;
          for(let n=at;n<at+2;n++){
            p[3*n]=xyz[k];p[3*n+1]=n===at?xyz[k+1]:terrainHeight(xyz[k],xyz[k+2])-rimDepth;p[3*n+2]=xyz[k+2];
            tex[2*n]=along;tex[2*n+1]=n-at;ways[2*n]=dx;ways[2*n+1]=dz;
          }
          rims.set(corner,id,at);return at;
        };
        let from=known(a),to=known(b);
        if(from<0)from=add(a,to<0?uv[u]:tex[2*to]-length);
        else if(to>=0&&Math.abs(tex[2*to]-tex[2*from]-length)>.05)to=-1;
        if(to<0)to=add(b,tex[2*from]+length);
        u+=2;
        indices[t.i++]=from;indices[t.i++]=from+1;indices[t.i++]=to;indices[t.i++]=to;indices[t.i++]=from+1;indices[t.i++]=to+1;continue;
      }
      const count=code&1?3:4,scale=code&8?2:4;
      for(let k=0;k<count;k++){
        const corner=refs[r++],c=3*corner,s=code&4?uv[u++]:xyz[c]/scale,w=code&4?uv[u++]:xyz[c+2]/scale;
        let at=tops.get(corner,id);
        if(at<0||Math.abs(tex[2*at]-s)+Math.abs(tex[2*at+1]-w)>1e-4){
          at=t.v++;p[3*at]=xyz[c];p[3*at+1]=xyz[c+1];p[3*at+2]=xyz[c+2];tex[2*at]=s;tex[2*at+1]=w;tops.set(corner,id,at);
        }
        q[k]=at;
      }
      indices[t.i++]=q[0];indices[t.i++]=q[2];indices[t.i++]=q[1];
      if(count===4){indices[t.i++]=q[1];indices[t.i++]=q[2];indices[t.i++]=q[3];}
    }
    yield;
    if(--t.left)continue;
    open.delete(chunk.material);
    const mesh=new Mesh(mat.name+'-network-cell-'+(whole?'all':chunk.key),scene),places=p.slice(0,t.v*3);
    uploadGround(mesh,places,directions(places,indices),tex.slice(0,t.v*2),t.v<65535?new Uint16Array(indices):indices);mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false;
    if(chunk.material==='curb')fadeBeyond(mesh,KERB_FADE);
    mesh.freezeWorldMatrix();meshes.push(mesh);yield;
  }
}

import {uploadCompact} from '../world/upload';
import {rimDepth} from './lawn';
import {terrainHeight} from '../world/math';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Year} from '../world/types';

export interface Chunk {material:string;key:string;faces:number;vertices:number;indices:number}
export interface PackedGround {
  year:Year;chunks:Chunk[];xyz:Float64Array;refs:Uint32Array;uv:Float32Array;
  terrain:Float64Array;triangles:Uint32Array;flags:Uint8Array;
}

/** One ordered XYZ dictionary drives the GPU and walking. Vertical rims
 * are never included in the walkable surface. The two triangles and the
 * tolerance at their common diagonal match stripHeight. */
export class PackedHeights {
  private cells=new Map<number,number[]>();
  constructor(private xyz:Float64Array,private refs:Uint32Array){}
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

function tile(scene:Scene,name:string,mat:StandardMaterial,p:Float32Array,n:Float32Array,uv:Float32Array,idx:Uint16Array|Uint32Array,colors?:Float32Array){
  const mesh=new Mesh(name,scene),vd=new VertexData();
  vd.positions=p;vd.normals=n;vd.uvs=uv;vd.indices=idx;if(colors)vd.colors=colors;
  uploadCompact(mesh,vd,true);mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false;
  mesh.freezeWorldMatrix();return mesh;
}

/** Recompute the same normals before splitting into 96 m cells so slopes
 * remain smooth across cell edges. No city-sized GPU buffer or readback. */
export function addTerrain(scene:Scene,meshes:Mesh[],mat:StandardMaterial,packed:PackedGround){
  const {terrain:p,triangles:idx}=packed;
  const normals=new Float32Array(p.length);
  VertexData.ComputeNormals(p as unknown as number[],idx,normals);
  const groups=new Map<string,number[]>();
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
    const key=Math.floor((p[a]+p[b]+p[c])/288)+':'+Math.floor((p[a+2]+p[b+2]+p[c+2])/288);
    let list=groups.get(key);if(!list)groups.set(key,list=[]);
    list.push(idx[i],idx[i+1],idx[i+2]);
  }
  const slots=new Int32Array(p.length/3);
  for(const [key,list] of groups){
    let count=0;
    for(const id of list)if(!slots[id])slots[id]=++count;
    const xyz=new Float32Array(count*3),n=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*4);
    const indices=count<65535?new Uint16Array(list.length):new Uint32Array(list.length);
    for(let i=0;i<list.length;i++){
      const id=list[i],offset=3*id,k=Math.abs(slots[id])-1;
      indices[i]=k;
      if(slots[id]<0)continue;
      slots[id]=-slots[id];
      for(let j=0;j<3;j++){xyz[k*3+j]=p[offset+j];n[k*3+j]=normals[offset+j];}
      const x=p[offset],z=p[offset+2],v=.93+.055*Math.sin(x/23)*Math.cos(z/31);
      uv[k*2]=x/2;uv[k*2+1]=z/2;
      colors[k*4]=colors[k*4+1]=v;colors[k*4+2]=.98*v;colors[k*4+3]=1;
    }
    for(const id of list)slots[id]=0;
    meshes.push(tile(scene,'dem-relief-cell-'+key,mat,xyz,n,uv,indices,colors));
  }
}

export function addPaving(scene:Scene,meshes:Mesh[],ground:PackedGround,getMaterial:(key:string)=>StandardMaterial){
  const {flags,refs,xyz,uv}=ground,index=new PackedHeights(xyz,refs);
  let f=0,r=0,u=0;
  for(const chunk of ground.chunks){
    const mat=getMaterial(chunk.material);mat.backFaceCulling=false;
    const p=new Float64Array(chunk.vertices*3),n=new Float32Array(p.length),tex=new Float32Array(chunk.vertices*2);
    const indices=chunk.vertices<65535?new Uint16Array(chunk.indices):new Uint32Array(chunk.indices);
    let v=0,i=0;
    for(let j=0;j<chunk.faces;j++){
      const code=flags[f++],tri=!!(code&1),side=!!(code&2),count=tri?3:4,scale=code&8?2:4;
      if(!side)index.add(r,tri);
      for(let k=0;k<count;k++){
        const id=3*refs[r+(side?k%2:k)],pos=3*(v+k),t=2*(v+k);
        p[pos]=xyz[id];p[pos+1]=side&&k>1?terrainHeight(xyz[id],xyz[id+2])-rimDepth:xyz[id+1];p[pos+2]=xyz[id+2];
        if(side){tex[t]=uv[u+k%2];tex[t+1]=k>>1;}
        else if(code&4){tex[t]=uv[u++];tex[t+1]=uv[u++];}
        else {tex[t]=p[pos]/scale;tex[t+1]=p[pos+2]/scale;}
      }
      r+=side?2:count;if(side)u+=2;
      indices[i++]=v;indices[i++]=v+2;indices[i++]=v+1;
      if(!tri){indices[i++]=v+1;indices[i++]=v+2;indices[i++]=v+3;}
      v+=count;
    }
    VertexData.ComputeNormals(p as unknown as number[],indices,n);
    meshes.push(tile(scene,mat.name+'-network-cell-'+chunk.key,mat,new Float32Array(p),n,tex,indices));
  }
  return index;
}

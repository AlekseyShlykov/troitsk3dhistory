import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Geometry} from '@babylonjs/core/Meshes/geometry';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo';

/** A new material is dirty until its first frame. Babylon still walks every mesh of the scene
 * for each colour or texture that is set on it, which is materials times meshes while a city is
 * built. Hold that back for one synchronous step, then flag what has been drawn already. */
export function quietly<T>(scene:Scene,step:()=>T,drawn=true):T{
  scene._forceBlockMaterialDirtyMechanism(true);
  try{return step();}finally{
    scene._forceBlockMaterialDirtyMechanism(false);
    // A sector that joins a city on display brings its own meshes and leaves the others alone.
    if(drawn)for(const mesh of scene.meshes)for(const part of mesh.subMeshes??[]){
      const defines=part.materialDefines;
      // A material with a shader of its own keeps its defines as text.
      if(defines&&typeof defines==='object')defines.markAllAsDirty();
    }
    scene.resetCachedMaterial();
  }
}

/** Triangles of meshes whose arrays were dropped, for the diagnostics. */
export const indexCount=(mesh:{getTotalIndices():number;metadata?:unknown;subMeshes?:{indexCount:number}[]})=>
  mesh.getTotalIndices()||(mesh.subMeshes??[]).reduce((sum,part)=>sum+part.indexCount,0);

type Stored={_thinInstanceDataStorage?:{matrixData:Float32Array|null;matrixBuffer?:{_data:unknown}|null}};
/** The graphics card has its own copy of a finished mesh. Nothing picks, merges or edits the
 * houses' trim, terrain cells and batches later, so the arrays in memory can go. */
export function releaseArrays(meshes:Iterable<Mesh>,keep?:(mesh:Mesh)=>boolean){
  for(const mesh of meshes){
    if(mesh.isPickable||mesh.isDisposed()||keep?.(mesh))continue;
    // The vertices of a shared shape are still needed for its next copy; the places are not.
    if(!shared.has(mesh))mesh.geometry?.clearCachedData();
    const places=(mesh as unknown as Stored)._thinInstanceDataStorage;
    if(places?.matrixBuffer){places.matrixBuffer._data=null;places.matrixData=null;}
  }
}

/** The same faces with every corner stored once: corners that agree in place, colour and
 * texture, and in direction to within a few degrees, are one. */
export function weld<T extends {positions:ArrayLike<number>;indices:ArrayLike<number>;normals:ArrayLike<number>;uvs?:ArrayLike<number>|null;colors?:ArrayLike<number>|null}>(shape:T){
  const {positions:p,normals:n,uvs,colors,indices}=shape,places=new Map<string,number>(),from:number[]=[];
  const slot=(i:number)=>{
    const key=[0,1,2].map(k=>p[i*3+k].toFixed(4)+' '+(n[i*3+k]*12).toFixed(0)).join()+(uvs?uvs[i*2].toFixed(4)+' '+uvs[i*2+1].toFixed(4):'')+(colors?colors[i*4].toFixed(3):'');
    let at=places.get(key);if(at===undefined){places.set(key,at=from.length);from.push(i);}
    return at;
  };
  const joined=Array.from(indices,slot);
  const pick=(data:ArrayLike<number>,size:number)=>from.flatMap(i=>Array.from({length:size},(_,k)=>data[i*size+k]));
  return {positions:pick(p,3),normals:pick(n,3),...(uvs?{uvs:pick(uvs,2)}:{}),...(colors?{colors:pick(colors,4)}:{}),indices:joined};
}

const fades=new WeakMap<object,number>();
/** Detail thinner than a pixel beyond this many metres from its sector: the sector hides it as a whole,
 * which takes one draw call where small pieces with a limit of their own would take a dozen. */
export const fadeBeyond=(mesh:Mesh,metres:number)=>{fades.set(mesh,metres);};
export const fadeOf=(mesh:Mesh)=>fades.get(mesh);

/** Thin instances ask for the box of one copy. Hand over the one that the upload has measured:
 * otherwise Babylon reads the vertices again and keeps a vector object for each of them. */
export function placeInstances(mesh:Mesh,matrices:Float32Array){
  const {minimum,maximum}=mesh.getBoundingInfo();
  mesh.rawBoundingInfo=new BoundingInfo(minimum,maximum);
  mesh.thinInstanceSetBuffer('matrix',matrices,16,true);
}

/** Upload a finished surface with directions and tints in small whole numbers. As floats they
 * take more room on the graphics card than the shape itself. `fine` suits smooth ground, where
 * steps of half a degree would show. */
export function uploadCompact(mesh:Mesh,data:VertexData,fine=false){
  const {normals,colors}=data,engine=mesh.getScene().getEngine(),limit=fine?32767:127;
  data.normals=null;data.colors=null;data.applyToMesh(mesh);
  if(normals){
    const count=normals.length/3,packed=fine?new Int16Array(count*4):new Int8Array(count*4);
    for(let i=0;i<count;i++)for(let k=0;k<3;k++)packed[i*4+k]=Math.round(normals[i*3+k]*limit);
    mesh.setVerticesBuffer(new VertexBuffer(engine,packed,VertexBuffer.NormalKind,{updatable:false,size:3,stride:4,type:fine?VertexBuffer.SHORT:VertexBuffer.BYTE,normalized:true}));
  }
  if(colors){
    const packed=new Uint8Array(colors.length);
    for(let i=0;i<colors.length;i++)packed[i]=Math.round(Math.min(1,colors[i])*255);
    mesh.setVerticesBuffer(new VertexBuffer(engine,packed,VertexBuffer.ColorKind,{updatable:false,size:4,stride:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true}));
  }
}

/** Ground that comes ready for the graphics card: only the box around it is left to find. */
export function uploadGround(mesh:Mesh,positions:Float32Array,normals:Int16Array,uvs:Float32Array,indices:Uint16Array|Uint32Array,colors?:Uint8Array){
  const engine=mesh.getScene().getEngine(),data=new VertexData();
  data.positions=positions;data.uvs=uvs;data.indices=indices;data.applyToMesh(mesh);
  mesh.setVerticesBuffer(new VertexBuffer(engine,normals,VertexBuffer.NormalKind,{updatable:false,size:3,stride:4,type:VertexBuffer.SHORT,normalized:true}));
  if(colors)mesh.setVerticesBuffer(new VertexBuffer(engine,colors,VertexBuffer.ColorKind,{updatable:false,size:4,stride:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true}));
}

const shared=new WeakSet<Mesh>();
type Indexed={_indexBuffer:{references:number}|null};
/** Another mesh over the same vertices, for instances of its own in another part of the city.
 * Buffers count their users, so either mesh may be disposed of first. */
export function shareShape(from:Mesh,name:string){
  const scene=from.getScene(),mesh=new Mesh(name,scene),source=from.geometry!,shape=new Geometry(name,scene),count=source.getTotalVertices();
  for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,VertexBuffer.UVKind,VertexBuffer.ColorKind]){
    const buffer=source.getVertexBuffer(kind);
    if(!buffer)continue;
    // The engine does not always count the second user of a buffer: the last copy to go would
    // then take the vertices away from the model itself.
    const data=buffer.getBuffer(),users=data?.references;
    shape.setVerticesBuffer(buffer,count,false);
    if(data&&data.references===users)data.references++;
  }
  shape.setIndices(source.getIndices()!,count);
  const index=(source as unknown as Indexed)._indexBuffer;
  if(index){index.references++;(shape as unknown as Indexed)._indexBuffer=index;}
  shape.applyToMesh(mesh);shared.add(from);shared.add(mesh);
  return mesh;
}

/** Models that stand in many places: one copy of the vertices for the whole city, kept off the scene. */
export class Shapes{
  private models=new Map<string,Mesh>();
  constructor(readonly scene:Scene){}
  /** A new mesh over the model `key`, which is made on the first request. */
  copy(key:string,name:string,make:()=>Mesh){
    let model=this.models.get(key);
    if(!model){model=make();model.setEnabled(false);this.scene.removeMesh(model);this.models.set(key,model);}
    return shareShape(model,name);
  }
  dispose(){for(const model of this.models.values())model.dispose(false,false);this.models.clear();}
}

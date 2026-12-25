import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Geometry} from '@babylonjs/core/Meshes/geometry';
import {Buffer,VertexBuffer} from '@babylonjs/core/Buffers/buffer';
import type {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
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
    let key='';for(let k=i*3;k<i*3+3;k++)key+=Math.round(p[k]*1e4)+' '+Math.round(n[k]*12)+' ';
    if(uvs)key+=Math.round(uvs[i*2]*1e4)+' '+Math.round(uvs[i*2+1]*1e4)+' ';if(colors)key+=Math.round(colors[i*4]*1e3);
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

/** Arrays as the graphics card takes them. Directions fill three of every four numbers. */
export interface Surface {positions:Float32Array;normals:Int8Array|Int16Array;uvs?:Float32Array|null;uv2?:Float32Array;colors?:Uint8Array;indices:Uint16Array|Uint32Array;
  /** Lowest and highest x y z, when they are known already. */ box?:number[]}
type Boxed={_boundingInfo:BoundingInfo|null};
/** Everything of a finished mesh in one step. Array by array Babylon looks for the box around
 * the mesh again and again, and once over corners that it does not have yet. */
export function uploadSurface(mesh:Mesh,{positions,normals,uvs,uv2,colors,indices,box}:Surface){
  if(!indices.length)return;
  const scene=mesh.getScene(),engine=scene.getEngine(),shape=new Geometry(mesh.name,scene),count=positions.length/3;
  if(!box){
    box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    for(let i=0;i<positions.length;i+=3)for(let k=0;k<3;k++){const v=positions[i+k];if(v<box[k])box[k]=v;if(v>box[k+3])box[k+3]=v;}
  }
  const known=shape as unknown as Boxed;
  known._boundingInfo=new BoundingInfo(new Vector3(box[0],box[1],box[2]),new Vector3(box[3],box[4],box[5]));shape.useBoundingInfoFromGeometry=true;
  const give=(data:ArrayBufferView,kind:string,options:object)=>shape.setVerticesBuffer(new VertexBuffer(engine,data as Float32Array,kind,{updatable:false,...options}),count);
  give(positions,VertexBuffer.PositionKind,{stride:3});
  give(normals,VertexBuffer.NormalKind,{size:3,stride:4,type:normals instanceof Int8Array?VertexBuffer.BYTE:VertexBuffer.SHORT,normalized:true});
  if(uvs)give(uvs,VertexBuffer.UVKind,{stride:2});
  if(uv2)give(uv2,VertexBuffer.UV2Kind,{stride:2});
  if(colors)give(colors,VertexBuffer.ColorKind,{size:4,stride:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true});
  shape.setIndices(indices,count);shape.applyToMesh(mesh);
  shape.useBoundingInfoFromGeometry=false;known._boundingInfo=null;
}
/** One mesh in a block of corners: place, direction and picture of each, then a second picture and a tint if it has them. */
export interface BlockShape {at:number;points:number;uv2?:unknown;tinted?:unknown;indices:Uint16Array|Uint32Array;box:number[]}
export const blockStride=(m:{uv2?:unknown;tinted?:unknown})=>24+(m.uv2?8:0)+(m.tinted?4:0);
/** Many meshes look into one buffer: making a small one for every array of every house takes the
 * graphics card longer than building the houses. The last mesh to go takes the buffer along. */
export function uploadBlock(scene:Scene,bytes:ArrayBuffer){
  const engine=scene.getEngine(),block=new Buffer(engine,new Float32Array(bytes),false);
  return (mesh:Mesh,{at,points,uv2,tinted,indices,box}:BlockShape)=>{
    if(!indices.length)return;
    const shape=new Geometry(mesh.name,scene),stride=blockStride({uv2,tinted}),known=shape as unknown as Boxed;
    known._boundingInfo=new BoundingInfo(new Vector3(box[0],box[1],box[2]),new Vector3(box[3],box[4],box[5]));shape.useBoundingInfoFromGeometry=true;
    const look=(kind:string,offset:number,size:number,type=VertexBuffer.FLOAT)=>shape.setVerticesBuffer(new VertexBuffer(engine,block,kind,
      {updatable:false,useBytes:true,stride,offset:at+offset,size,type,normalized:type!==VertexBuffer.FLOAT,takeBufferOwnership:true}),points);
    look(VertexBuffer.PositionKind,0,3);look(VertexBuffer.NormalKind,12,3,VertexBuffer.BYTE);look(VertexBuffer.UVKind,16,2);
    if(uv2)look(VertexBuffer.UV2Kind,24,2);if(tinted)look(VertexBuffer.ColorKind,stride-4,4,VertexBuffer.UNSIGNED_BYTE);
    shape.setIndices(indices,points);shape.applyToMesh(mesh);
    shape.useBoundingInfoFromGeometry=false;known._boundingInfo=null;
  };
}
/** Upload a finished surface with directions and tints in small whole numbers. As floats they
 * take more room on the graphics card than the shape itself. `fine` suits smooth ground, where
 * steps of half a degree would show. */
export function uploadCompact(mesh:Mesh,data:VertexData,fine=false){
  const {normals,colors}=data,limit=fine?32767:127,count=normals!.length/3,packed=fine?new Int16Array(count*4):new Int8Array(count*4);
  for(let i=0;i<count;i++)for(let k=0;k<3;k++)packed[i*4+k]=Math.round(normals![i*3+k]*limit);
  const paint=colors?Uint8Array.from(colors,v=>Math.round(Math.min(1,v)*255)):undefined,own=<T>(v:ArrayLike<number>,make:{new(v:ArrayLike<number>):T})=>v instanceof make?v:new make(v);
  uploadSurface(mesh,{positions:own(data.positions!,Float32Array),normals:packed,uvs:data.uvs&&own(data.uvs,Float32Array),colors:paint,
    indices:data.indices instanceof Uint16Array||data.indices instanceof Uint32Array?data.indices:count<65535?new Uint16Array(data.indices!):new Uint32Array(data.indices!)});
}

/** Ground that comes ready for the graphics card: only the box around it is left to find. */
export const uploadGround=(mesh:Mesh,positions:Float32Array,normals:Int16Array,uvs:Float32Array,indices:Uint16Array|Uint32Array,colors?:Uint8Array)=>
  uploadSurface(mesh,{positions,normals,uvs,colors,indices});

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

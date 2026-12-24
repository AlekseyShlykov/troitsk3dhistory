import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Geometry} from '@babylonjs/core/Meshes/geometry';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer';
import type {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo';

/** A new material is dirty until its first frame. Babylon still walks every mesh of the scene
 * for each colour or texture that is set on it, which is materials times meshes while a city is
 * built. Hold that back for one synchronous step, then flag what has been drawn already. */
export function quietly<T>(scene:Scene,step:()=>T):T{
  scene._forceBlockMaterialDirtyMechanism(true);
  try{return step();}finally{
    scene._forceBlockMaterialDirtyMechanism(false);
    for(const mesh of scene.meshes)for(const part of mesh.subMeshes??[]){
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

/** The graphics card has its own copy of a finished mesh. Nothing picks, merges or edits the
 * houses' trim, terrain cells and batches later, so the arrays in memory can go. */
export function releaseArrays(meshes:Iterable<Mesh>,keep?:(mesh:Mesh)=>boolean){
  for(const mesh of meshes)if(!mesh.isPickable&&!mesh.isDisposed()&&!keep?.(mesh))mesh.geometry?.clearCachedData();
}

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

/** Another mesh over the same vertices, for instances of its own in another part of the city. */
export function shareShape(from:Mesh,name:string){
  const scene=from.getScene(),mesh=new Mesh(name,scene),source=from.geometry!,shape=new Geometry(name,scene),count=source.getTotalVertices();
  for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,VertexBuffer.UVKind,VertexBuffer.ColorKind]){
    const buffer=source.getVertexBuffer(kind);
    if(buffer)shape.setVerticesBuffer(buffer,count,false);
  }
  shape.setIndices(source.getIndices()!,count);shape.applyToMesh(mesh);
  return mesh;
}

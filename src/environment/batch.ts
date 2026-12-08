import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { Material } from '@babylonjs/core/Materials/material';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/** Original low-poly segmental transom, with a real curved upper outline. */
function archMesh(name:string,scene:Scene){
  const mesh=new Mesh(name,scene),p=[0,0,0],uv=[.5,0],idx:number[]=[];
  for(let i=0;i<=20;i++){const a=i/20*Math.PI,x=Math.cos(a)/2,y=Math.sin(a);p.push(x,y,0);uv.push(x+.5,y);if(i)idx.push(0,i,i+1);}
  const data=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(p,idx,normals);data.positions=p;data.indices=idx;data.normals=normals;data.uvs=uv;data.applyToMesh(mesh);return mesh;
}

/** Reusable trapezoid slab for the angled outer II-57 balcony corners. */
function panelWedge(name:string,scene:Scene){
  const mesh=new Mesh(name,scene),left=name.includes('left');
  const front=left?[-.31,.5]:[-.5,.31];
  const ring=name.startsWith('panel-slope-')
    ?[[-.5,-.5],[.5,-.5],[.5,left?.5:-.1],[-.5,left?-.1:.5]]
    :[[-.5,-.5],[.5,-.5],[front[1],.5],[front[0],.5]];
  const positions=[...ring.flatMap(([x,z])=>[x,-.5,z]),...ring.flatMap(([x,z])=>[x,.5,z])],indices:number[]=[];
  indices.push(0,2,1,0,3,2,4,5,6,4,6,7);
  for(let i=0;i<4;i++){const j=(i+1)%4;indices.push(i,j,j+4,i,j+4,i+4);}
  const normals:number[]=[],data=new VertexData();VertexData.ComputeNormals(positions,indices,normals);
  data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(mesh);return mesh;
}

/** Thin-instance batches keep hundreds of windows/trees/props to a few draw calls. */
export class Batches {
  private entries=new Map<string,{mesh:Mesh;matrices:number[]}>();
  constructor(private scene:Scene,readonly meshes:Mesh[]) {}
  add(key:string,kind:'box'|'sphere'|'cylinder'|'cone'|'plane'|'torus'|'arch'|'panel-wedge-left'|'panel-wedge-right'|'panel-slope-left'|'panel-slope-right',mat:Material,p:Vector3,scale:Vector3,yaw=0,pitch=0) {
    // Distant forest regions can be culled separately as the playable district
    // grows. Instance transforms, deterministic positions and density persist.
    // Partition dense batches once in finish(), including facade details.
    let entry=this.entries.get(key);
    if(!entry) {
      const mesh=/^panel-(wedge|slope)-/.test(kind)?panelWedge(kind,this.scene):kind==='arch'?archMesh(key,this.scene):kind==='torus'?MeshBuilder.CreateTorus(key,{diameter:1,thickness:.1,tessellation:16},this.scene):kind==='plane'?MeshBuilder.CreatePlane(key,{size:1,sideOrientation:Mesh.DOUBLESIDE},this.scene):kind==='box'?MeshBuilder.CreateBox(key,{size:1},this.scene):kind==='cone'?MeshBuilder.CreateCylinder(key,{height:1,diameterTop:0,diameterBottom:1,tessellation:9},this.scene):kind==='cylinder'?MeshBuilder.CreateCylinder(key,{height:1,diameter:1,tessellation:7},this.scene):MeshBuilder.CreateSphere(key,{diameter:1,segments:key.startsWith('canopy-')?3:6},this.scene);
      if(key.startsWith('canopy-')) {
        const positions=mesh.getVerticesData('position')!;
        for(let i=0;i<positions.length;i+=3){const x=positions[i],y=positions[i+1],z=positions[i+2],r=1+.10*Math.sin(x*43+y*31)*Math.cos(z*37-y*24);positions[i]*=r;positions[i+1]*=r;positions[i+2]*=r;}
        mesh.updateVerticesData('position',positions);mesh.createNormals(false);
      }
      // Thin facade strips retain lighting and cast shadows onto walls/ground;
      // avoid unstable self-shadow comparison on their shallow coplanar faces.
      mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=!/^(loggia-|tower-(loggia|ground-window|arched-window|shopfront|service-door)|balcony-|panel-|building-|blank-gable|entry-|utility-|observed-transformer-|civic-(glazing|window|arched-|colour-cladding|roof-fascia)|bookshop-exterior-stair)/.test(key);
      entry={mesh,matrices:[]};this.entries.set(key,entry);this.meshes.push(mesh);
    }
    if(kind==='arch')mat.backFaceCulling=false;
    const matrix=Matrix.Compose(scale,Quaternion.RotationYawPitchRoll(yaw,pitch,0),p);
    entry.matrices.push(...matrix.asArray());
  }
  finish(){
    for(const {mesh,matrices} of this.entries.values()) {
      const groups=new Map<string,number[]>();
      if(matrices.length/16>128)for(let i=0;i<matrices.length;i+=16){
        const key=Math.floor(matrices[i+12]/96)+':'+Math.floor(matrices[i+14]/96);let values=groups.get(key);if(!values)groups.set(key,values=[]);for(let j=0;j<16;j++)values.push(matrices[i+j]);
      }else groups.set('',matrices);
      // Clone the small primitive template before attaching instance buffers.
      // Babylon8 stores world0..3 on Geometry, so each tile needs its own
      // Geometry bindings or a sibling's shorter matrix buffer gets reused.
      const tiles=[...groups].map(([key,values],i)=>{const tile=i?mesh.clone(mesh.name+'-cell-'+key,null,true)!:mesh;if(i)this.meshes.push(tile);return {tile,values};});
      for(const {tile} of tiles)tile.makeGeometryUnique();
      for(const {tile,values} of tiles){
        tile.thinInstanceSetBuffer('matrix',new Float32Array(values),16,true);
        tile.thinInstanceRefreshBoundingInfo(true);
        if(tile.name.startsWith('leaves-'))tile.addLODLevel(110+tile.getBoundingInfo().boundingSphere.radiusWorld,null);
        tile.freezeWorldMatrix();
      }
    }
  }
}

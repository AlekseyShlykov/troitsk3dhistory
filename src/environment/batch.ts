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
  private rotation=Quaternion.Identity();
  private matrix=Matrix.Identity();
  private entries=new Map<string,{mesh:Mesh;matrices:number[];range:number}>();
  constructor(private scene:Scene,readonly meshes:Mesh[]) {}
  add(key:string,kind:'box'|'sphere'|'cylinder'|'cone'|'plane'|'torus'|'arch'|'panel-wedge-left'|'panel-wedge-right'|'panel-slope-left'|'panel-slope-right',mat:Material,p:Vector3,scale:Vector3,yaw=0,pitch=0) {
    // Distant forest regions can be culled separately as the playable district
    // grows. Instance transforms, deterministic positions and density persist.
    // Partition dense batches once in finish(), including facade details.
    const receive=!/^(fence-|loggia-|tower-(loggia|ground-window|arched-window|shopfront|service-door)|balcony-|panel-|building-|blank-gable|entry-|utility-|observed-transformer-|civic-(glazing|window|arched-|colour-cladding|roof-fascia)|bookshop-exterior-stair)/.test(key);
    // Equal opaque trim with the same primitive and shadow rules can share a
    // batch across houses. Keep different materials even for identical labels.
    const trim=/^(entry-|tower-|loggia-|balcony-|building-|bench-|swing-|utility-)/.test(key);
    // At 170 m even the wider 75 mm window trim spans less than half
    // a pixel at 1080p. Retain the actual glazing and structural openings.
    const range=/^civic-window-(surround|mullion)-/.test(key)?170:key.startsWith('leaves-')?110:trim&&/rail|mullion|frame|joint|sill|pipe|trim|handle|transom/.test(key)?130:
      /^(entry-|bench-|swing-|play-)/.test(key)?205:0;
    // Spruce and deciduous trunks share bark. Birch keeps its own material.
    const label=key.startsWith('observed-trunks-')?'observed-trunks':trim&&mat.alpha===1?'trim':key;
    const group=label+':'+kind+':'+mat.uniqueId+':'+receive+':'+range;
    let entry=this.entries.get(group);
    if(!entry) {
      const crown=kind==='sphere'&&/^(observed-)?canopy-/.test(key);
      const mesh=/^panel-(wedge|slope)-/.test(kind)?panelWedge(kind,this.scene):kind==='arch'?archMesh(key,this.scene):kind==='torus'?MeshBuilder.CreateTorus(key,{diameter:1,thickness:.1,tessellation:16},this.scene):kind==='plane'?MeshBuilder.CreatePlane(key,{size:1,sideOrientation:Mesh.DOUBLESIDE},this.scene):kind==='box'?MeshBuilder.CreateBox(key,{size:1},this.scene):kind==='cone'?MeshBuilder.CreateCylinder(key,{height:1,diameterTop:0,diameterBottom:1,tessellation:9},this.scene):kind==='cylinder'?MeshBuilder.CreateCylinder(key,{height:1,diameter:1,tessellation:7},this.scene):MeshBuilder.CreateSphere(key,{diameter:1,segments:crown?2:6},this.scene);
      if(crown) {
        const positions=mesh.getVerticesData('position')!;
        for(let i=0;i<positions.length;i+=3){const x=positions[i],y=positions[i+1],z=positions[i+2],r=1+.10*Math.sin(x*43+y*31)*Math.cos(z*37-y*24);positions[i]*=r;positions[i+1]*=r;positions[i+2]*=r;}
        // Cull zero-area pole faces and bake a cooler, denser underside.
        const indices=mesh.getIndices()!,faces:number[]=[],colors:number[]=[];
        const pole=(i:number)=>Math.abs(positions[i])+Math.abs(positions[i+2])<1e-5;
        for(let i=0;i<indices.length;i+=3){
          const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
          if(Number(pole(a))+Number(pole(b))+Number(pole(c))<2)faces.push(a/3,b/3,c/3);
        }
        for(let i=1;i<positions.length;i+=3){
          const t=positions[i]+.5;colors.push(.59+.51*t,.74+.41*t,.83+.27*t,1);
        }
        mesh.setIndices(faces);mesh.setVerticesData('color',colors);
        mesh.setVerticesData('position',positions);mesh.createNormals(false);
      }
      // Thin facade strips retain lighting and cast shadows onto walls/ground;
      // avoid unstable self-shadow comparison on their shallow coplanar faces.
      mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=receive;
      entry={mesh,matrices:[],range};this.entries.set(group,entry);this.meshes.push(mesh);
    }
    if(kind==='arch')mat.backFaceCulling=false;
    Quaternion.RotationYawPitchRollToRef(yaw,pitch,0,this.rotation);
    Matrix.ComposeToRef(scale,this.rotation,p,this.matrix);
    const values=this.matrix.asArray();
    for(let i=0;i<16;i++)entry.matrices.push(values[i]);
  }
  finish(){
    for(const {mesh,matrices,range} of this.entries.values()) {
      // Sparse rows used to allocate a draw call per species on nearly empty
      // tiles. Group them over a wider area. Keep fine culling in dense forest
      // and the original distance cut-off for transparent leaf detail.
      const sparse=/^(observed-(trunks|canopy|conifers)|canopy-shrub-clumps)/.test(mesh.name);
      const cell=range?120:sparse?240:96;
      const groups=new Map<string,number[]>();
      const populations=new Map<string,number>();
      const tileAt=(i:number,size:number)=>Math.floor(matrices[i+12]/size)+':'+Math.floor(matrices[i+14]/size);
      if(/^(tree-trunks-|canopy-\d)/.test(mesh.name)){
        for(let i=0;i<matrices.length;i+=16){
          const key=tileAt(i,192);
          populations.set(key,(populations.get(key)??0)+1);
        }
      }
      if(matrices.length/16>128)for(let i=0;i<matrices.length;i+=16){
        const district=populations.size?tileAt(i,192):'';
        const key=district && populations.get(district)!<=160?'wide-'+district:tileAt(i,cell);
        let values=groups.get(key);if(!values)groups.set(key,values=[]);for(let j=0;j<16;j++)values.push(matrices[i+j]);
      }else groups.set('',matrices);
      // Copy only the prototype's vertex channels. Mesh.clone also walks
      // the scene to clone dependencies and shares geometry until detached.
      const prototype=groups.size>1?VertexData.ExtractFromMesh(mesh):undefined;
      let first=true;
      for(const [key,values] of groups){
        const tile=first?mesh:new Mesh(mesh.name+'-cell-'+key,this.scene);
        if(!first){
          prototype!.applyToMesh(tile);
          tile.material=mesh.material;tile.isPickable=false;
          tile.receiveShadows=mesh.receiveShadows;this.meshes.push(tile);
        }
        first=false;
        // Setting the matrix buffer already refreshes the instance bounds.
        tile.thinInstanceSetBuffer('matrix',new Float32Array(values),16,true);
        if(range)tile.addLODLevel(range+tile.getBoundingInfo().boundingSphere.radiusWorld,null);
        tile.freezeWorldMatrix();
      }
    }
  }
}

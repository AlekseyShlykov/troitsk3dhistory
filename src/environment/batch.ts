import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { Material } from '@babylonjs/core/Materials/material';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/** Thin-instance batches keep hundreds of windows/trees/props to a few draw calls. */
export class Batches {
  private entries=new Map<string,{mesh:Mesh;matrices:number[]}>();
  constructor(private scene:Scene,readonly meshes:Mesh[]) {}
  add(key:string,kind:'box'|'sphere'|'cylinder'|'cone'|'plane'|'torus',mat:Material,p:Vector3,scale:Vector3,yaw=0,pitch=0) {
    // Distant forest regions can be culled separately as the playable district
    // grows. Instance transforms, deterministic positions and density persist.
    if(/^(canopy-|leaves-|tree-trunks-)/.test(key))key+='-cell-'+Math.floor(p.x/180)+'-'+Math.floor(p.z/180);
    let entry=this.entries.get(key);
    if(!entry) {
      const mesh=kind==='torus'?MeshBuilder.CreateTorus(key,{diameter:1,thickness:.1,tessellation:16},this.scene):kind==='plane'?MeshBuilder.CreatePlane(key,{size:1,sideOrientation:Mesh.DOUBLESIDE},this.scene):kind==='box'?MeshBuilder.CreateBox(key,{size:1},this.scene):kind==='cone'?MeshBuilder.CreateCylinder(key,{height:1,diameterTop:0,diameterBottom:1,tessellation:9},this.scene):kind==='cylinder'?MeshBuilder.CreateCylinder(key,{height:1,diameter:1,tessellation:7},this.scene):MeshBuilder.CreateSphere(key,{diameter:1,segments:key.startsWith('canopy-')?3:6},this.scene);
      if(key.startsWith('canopy-')) {
        const positions=mesh.getVerticesData('position')!;
        for(let i=0;i<positions.length;i+=3){const x=positions[i],y=positions[i+1],z=positions[i+2],r=1+.10*Math.sin(x*43+y*31)*Math.cos(z*37-y*24);positions[i]*=r;positions[i+1]*=r;positions[i+2]*=r;}
        mesh.updateVerticesData('position',positions);mesh.createNormals(false);
      }
      // Thin facade strips retain lighting and cast shadows onto walls/ground;
      // avoid unstable self-shadow comparison on their shallow coplanar faces.
      mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=!/^(loggia-|balcony-|building-|blank-gable|entry-|utility-|observed-transformer-|civic-glazing|civic-window|bookshop-exterior-stair)/.test(key);
      entry={mesh,matrices:[]};this.entries.set(key,entry);this.meshes.push(mesh);
    }
    const matrix=Matrix.Compose(scale,Quaternion.RotationYawPitchRoll(yaw,pitch,0),p);
    entry.matrices.push(...matrix.asArray());
  }
  finish(){
    for(const {mesh,matrices} of this.entries.values()) {
      mesh.thinInstanceSetBuffer('matrix',new Float32Array(matrices),16,true);
      mesh.thinInstanceRefreshBoundingInfo(true);mesh.freezeWorldMatrix();
    }
  }
}

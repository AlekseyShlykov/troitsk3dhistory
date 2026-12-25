import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { Material } from '@babylonjs/core/Materials/material';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {CreatePolyhedronVertexData} from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import {fadeBeyond,placeInstances,Shapes,weld} from '../world/upload';
import {CELL,SECTOR} from './sector';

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

/** From here on fog and size hide the facets of a crown, a cone or a trunk. */
const FAR_WOOD=150;
/** The same tree with a third of the triangles, for the far side of a wood. */
function farShape(name:string,kind:string){
  if(kind==='sphere'&&/^(observed-)?canopy-/.test(name)){
    // A little larger than the round crown, so that the outline keeps its size.
    const vd=CreatePolyhedronVertexData({type:3,size:.5}),positions=[...vd.positions!],colors:number[]=[];
    for(let i=0;i<positions.length;i+=3){
      const s=.54/Math.hypot(positions[i],positions[i+1],positions[i+2]);
      for(let k=0;k<3;k++)positions[i+k]*=s;
      const t=positions[i+1]+.5;colors.push(.59+.51*t,.74+.41*t,.83+.27*t,1);
    }
    const far=new VertexData();Object.assign(far,weld({positions,normals:positions.map(v=>v/.54),colors,indices:vd.indices!}));
    // The grain of the leaves, laid on from the side: at this distance only its average shows.
    far.uvs=Array.from({length:far.positions!.length/3},(_,i)=>[far.positions![i*3]+.7*far.positions![i*3+2]+.5,far.positions![i*3+1]+.5]).flat();
    return far;
  }
  const sides=kind==='cone'&&/^(canopy-spruce|observed-conifers)/.test(name)?5:kind==='cylinder'&&/^(tree-trunks|observed-trunks)/.test(name)?4:0;
  if(!sides)return;
  const vd=new VertexData(),p:number[]=[],n:number[]=[],uv:number[]=[],idx:number[]=[],top=kind==='cone'?0:.5;
  for(let i=0;i<=sides;i++){
    const a=i/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    p.push(c*.5,-.5,s*.5,c*top,.5,s*top);n.push(c,kind==='cone'?.4:0,s,c,kind==='cone'?.4:0,s);uv.push(i/sides,0,i/sides,1);
    if(i){const k=i*2;idx.push(k-2,k-1,k);if(top)idx.push(k-1,k+1,k);}
  }
  vd.positions=p;vd.normals=n;vd.uvs=uv;vd.indices=idx;return vd;
}

/** Roughly how many triangles one copy has. */
const TRIANGLES:Partial<Record<Kind,number>>={box:12,plane:4,cone:18,cylinder:28,sphere:200,torus:512};
/** A draw call costs as much as several thousand triangles: only a batch above this is cut up for culling. */
const WHOLE=12000;
/** Posts and rails a few centimetres thick, by the distance at which they become thinner than half a pixel. */
const FADE:[RegExp,number][]=[[/^fence-(posts|rails)$/,230]];
export type Kind='box'|'sphere'|'cylinder'|'cone'|'plane'|'torus'|'arch'|'panel-wedge-left'|'panel-wedge-right'|'panel-slope-left'|'panel-slope-right';
/** A crown is a dented ball with a cooler, denser underside; every other shape is the plain solid. */
function shapeMesh(name:string,kind:Kind,crown:boolean,scene:Scene){
  const mesh=/^panel-(wedge|slope)-/.test(kind)?panelWedge(kind,scene):kind==='arch'?archMesh(name,scene):kind==='torus'?MeshBuilder.CreateTorus(name,{diameter:1,thickness:.1,tessellation:16},scene):kind==='plane'?MeshBuilder.CreatePlane(name,{size:1,sideOrientation:Mesh.DOUBLESIDE},scene):kind==='box'?MeshBuilder.CreateBox(name,{size:1},scene):kind==='cone'?MeshBuilder.CreateCylinder(name,{height:1,diameterTop:0,diameterBottom:1,tessellation:9},scene):kind==='cylinder'?MeshBuilder.CreateCylinder(name,{height:1,diameter:1,tessellation:7},scene):MeshBuilder.CreateSphere(name,{diameter:1,segments:crown?2:6},scene);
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
  return mesh;
}

interface Entry {name:string;kind:Kind;crown:boolean;material:Material;receive:boolean;matrices:Float32Array;length:number;range:number;tints?:Float32Array}
/** Thin-instance batches keep hundreds of windows/trees/props to a few draw calls. */
export class Batches {
  private rotation=Quaternion.Identity();
  private matrix=Matrix.Identity();
  private entries=new Map<string,Entry>();
  constructor(private scene:Scene,readonly meshes:Mesh[],private shapes=new Shapes(scene)) {}
  /** Paint for instances that bring their own colour. The light is clamped before that colour is
   * applied, so half-grey under a doubled colour keeps sunlit faces as bright as plain paint. */
  static paint(scene:Scene,name:string){
    const known=scene.getMaterialByName(name) as StandardMaterial|null;if(known)return known;
    const m=new StandardMaterial(name,scene);m.diffuseColor.set(.5,.5,.5);m.specularColor.set(.035,.035,.035);return m;
  }
  static tint(hex:string){return Color3.FromHexString(hex).scale(2);}
  add(key:string,kind:Kind,mat:Material,p:Vector3,scale:Vector3,yaw=0,pitch=0,tint?:Color3) {
    this.put(this.entryFor(key,kind,mat,Boolean(tint)),p,scale,yaw,pitch,tint);
  }
  /** Many pieces of one kind at once: `at` tells place, size, yaw and pitch of each, `paint` its tint. */
  addPlaced(key:string,kind:Kind,mat:Material,count:number,at:(i:number,out:Float64Array)=>void,paint?:(i:number,out:Float64Array)=>void){
    const entry=this.entryFor(key,kind,mat,Boolean(paint)),v=new Float64Array(8),c=new Float64Array(3),p=new Vector3(),scale=new Vector3(),tint=new Color3();
    for(let i=0;i<count;i++){
      at(i,v);p.set(v[0],v[1],v[2]);scale.set(v[3],v[4],v[5]);
      if(paint){paint(i,c);tint.set(c[0],c[1],c[2]);}
      this.put(entry,p,scale,v[6],v[7],paint?tint:undefined);
    }
  }
  private entryFor(key:string,kind:Kind,mat:Material,tinted:boolean):Entry{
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
      /^(entry-|bench-|swing-|play-|fence-pickets)/.test(key)?205:0;
    // Spruce and deciduous trunks share bark. Birch keeps its own material.
    const label=/^observed-(trunks|canopy)-/.exec(key)?.[0]??(trim&&mat.alpha===1?'trim':key);
    const group=label+':'+kind+':'+mat.uniqueId+':'+receive+':'+range+(tinted?':tinted':'');
    let entry=this.entries.get(group);
    if(!entry) {
      // Thin facade strips retain lighting and cast shadows onto walls/ground;
      // avoid unstable self-shadow comparison on their shallow coplanar faces.
      entry={name:key,kind,crown:kind==='sphere'&&/^(observed-)?canopy-/.test(key),material:mat,receive,matrices:new Float32Array(256),length:0,range};
      this.entries.set(group,entry);
    }
    if(kind==='arch')mat.backFaceCulling=false;
    return entry;
  }
  private put(entry:Entry,p:Vector3,scale:Vector3,yaw:number,pitch:number,tint?:Color3){
    Quaternion.RotationYawPitchRollToRef(yaw,pitch,0,this.rotation);
    Matrix.ComposeToRef(scale,this.rotation,p,this.matrix);
    // A sector of forest has tens of thousands of instances. Grow one typed
    // buffer instead of boxing every matrix cell in a number array.
    if(entry.length===entry.matrices.length){const grown=new Float32Array(entry.length*2);grown.set(entry.matrices);entry.matrices=grown;}
    if(tint){
      // Paint of one instance, so that rows of different colours stay one batch.
      const at=entry.length/4;
      if(!entry.tints||at===entry.tints.length){const grown=new Float32Array(entry.matrices.length/4);if(entry.tints)grown.set(entry.tints);entry.tints=grown;}
      entry.tints.set([tint.r,tint.g,tint.b,1],at);
    }
    this.matrix.copyToArray(entry.matrices,entry.length);entry.length+=16;
  }
  finish(){for(const _ of this.finishing()){/* all at once */}}
  /** One step a mesh, so that a sector can be added between the frames of a walk. */
  *finishing(){
    for(const entry of this.entries.values()) {
      const {name,kind,crown,material,receive,matrices,length,range,tints}=entry,simple=range?undefined:farShape(name,kind);
      // Sparse rows used to allocate a draw call per species on nearly empty
      // tiles. Group them over a wider area. Keep fine culling in dense forest
      // and the original distance cut-off for transparent leaf detail.
      const sparse=/^(observed-(trunks|canopy|conifers)|canopy-shrub-clumps)/.test(name);
      const weight=length/16*(crown?40:TRIANGLES[kind]??40),wood=sparse||/^(leaves-|canopy-|tree-)/.test(name);
      const cell=!range&&sparse?SECTOR:range&&!name.startsWith('leaves-')?CELL:wood||weight>WHOLE*5?SECTOR/3:CELL;
      const groups=new Map<string,Float32Array>(),paints=new Map<string,Float32Array>();
      const populations=new Map<string,number>();
      const tileAt=(i:number,size:number)=>Math.floor(matrices[i+12]/size)+':'+Math.floor(matrices[i+14]/size);
      if(/^(tree-trunks-|canopy-\d)/.test(name)){
        for(let i=0;i<length;i+=16){
          const key=tileAt(i,CELL);
          populations.set(key,(populations.get(key)??0)+1);
        }
      }
      if(length/16>128&&(wood||range||weight>WHOLE)){
        const keyOf=(i:number)=>{
          const district=populations.size?tileAt(i,CELL):'';
          return district&&populations.get(district)!<=90?'wide-'+district:tileAt(i,cell);
        };
        const sizes=new Map<string,number>(),filled=new Map<string,number>();
        for(let i=0;i<length;i+=16){const key=keyOf(i);sizes.set(key,(sizes.get(key)??0)+16);}
        for(let i=0;i<length;i+=16){
          const key=keyOf(i);let values=groups.get(key);
          if(!values){groups.set(key,values=new Float32Array(sizes.get(key)!));if(tints)paints.set(key,new Float32Array(sizes.get(key)!/4));}
          const at=filled.get(key)??0;values.set(matrices.subarray(i,i+16),at);if(tints)paints.get(key)!.set(tints.subarray(i/4,i/4+4),at/4);filled.set(key,at+16);
        }
        entry.matrices=new Float32Array(0);entry.tints=undefined;
      }else{groups.set('',matrices.slice(0,length));if(tints)paints.set('',tints.slice(0,length/4));}
      for(const [key,values] of groups){
        const place=(tile:Mesh)=>{
          tile.material=material;tile.isPickable=false;tile.receiveShadows=receive;
          placeInstances(tile,values);
          if(tints)tile.thinInstanceSetBuffer('color',paints.get(key)!,4,true);
          tile.freezeWorldMatrix();this.meshes.push(tile);
          return tile;
        };
        const label=name+(key?'-cell-'+key:''),tile=place(this.shapes.copy(kind+(crown?'-crown':''),label,()=>shapeMesh(kind,kind,crown,this.scene)));
        const fade=FADE.find(([thin])=>thin.test(name));if(fade)fadeBeyond(tile,fade[1]);
        if(range)tile.addLODLevel(range+tile.getBoundingInfo().boundingSphere.radiusWorld,null);
        if(simple){
          const far=place(this.shapes.copy(kind+(crown?'-crown':'')+'-far',label+'-far',()=>{const m=new Mesh(kind+'-far',this.scene);simple.applyToMesh(m);return m;}));
          tile.addLODLevel(FAR_WOOD+tile.getBoundingInfo().boundingSphere.radiusWorld,far);
        }
        yield;
      }
    }
    this.entries.clear();
  }
}
/** Takes the props and draws nothing: for finding what stands where. */
export class NoBatches extends Batches {
  add(){/* nothing to draw */}
  *finishing(){/* nothing was added */}
}

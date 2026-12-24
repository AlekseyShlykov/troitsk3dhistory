import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {CELL} from '../environment/sector';
import {fadeBeyond,uploadCompact} from '../world/upload';
import type {Scene} from '@babylonjs/core/scene';
import type {Color3} from '@babylonjs/core/Maths/math.color';
import type {Material} from '@babylonjs/core/Materials/material';

type Arrays={p:ArrayLike<number>;n:ArrayLike<number>;uv:ArrayLike<number>;i:ArrayLike<number>};
/** Surfaces under one material; `tint` colours a piece on a shared white canvas. */
type Piece={g:Arrays;tint?:Color3};
type Group={name:string;material:Material;receive:boolean;range:number;size:number;blocks:Map<string,Piece[]>};
/** A draw call costs as much as several thousand triangles: only a surface above this is cut up for culling. */
const WHOLE=20000;

/** Trim and roofs of the houses of a sector in one mesh per surface. A street of small
 * houses otherwise asks for a dozen draw calls each, and draw calls limit the frame rate. */
export class StillGeometry{
  private groups=new Map<string,Group>();
  constructor(private scene:Scene,private meshes:Mesh[],private cell=CELL){}
  /** `range`: distance at which trim thinner than a pixel is left out; 0 keeps it at any distance. */
  add(name:string,material:Material,g:Arrays,receive:boolean,range=0,tint?:Color3){
    if(!g.i.length)return;
    let x=0,z=0;for(let k=0;k<g.p.length;k+=3){x+=g.p[k];z+=g.p[k+2];}
    const count=g.p.length/3,block=Math.floor(x/count/this.cell)+':'+Math.floor(z/count/this.cell);
    const key=[material.uniqueId,receive,range,Boolean(tint)].join('|');
    let group=this.groups.get(key);
    if(!group)this.groups.set(key,group={name,material,receive,range,size:0,blocks:new Map()});
    let pieces=group.blocks.get(block);if(!pieces)group.blocks.set(block,pieces=[]);
    pieces.push({g,tint});group.size+=g.i.length/3;
  }
  /** One mesh a step, so that a walk is not interrupted. */
  *finishing(){
    for(const {name,material,receive,range,size,blocks} of this.groups.values())for(const [block,pieces] of size>WHOLE?blocks:[['all',[...blocks.values()].flat()]] as [string,Piece[]][]){
      const join=(pick:(g:Arrays)=>ArrayLike<number>)=>{
        const out=new Float32Array(pieces.reduce((n,{g})=>n+pick(g).length,0));let at=0;
        for(const {g} of pieces){const v=pick(g);out.set(v,at);at+=v.length;}
        return out;
      };
      const mesh=new Mesh(name+'-block-'+block,this.scene),vd=new VertexData();
      vd.positions=join(g=>g.p);vd.normals=join(g=>g.n);vd.uvs=join(g=>g.uv);
      const count=vd.positions.length/3,total=pieces.reduce((n,{g})=>n+g.i.length,0),indices=count<65535?new Uint16Array(total):new Uint32Array(total);let at=0,start=0;
      for(const {g} of pieces){for(let k=0;k<g.i.length;k++)indices[at++]=start+g.i[k];start+=g.p.length/3;}
      if(pieces[0].tint){
        const colors=new Float32Array(count*4).fill(1);let k=0;
        for(const {g,tint} of pieces)for(let i=0;i<g.p.length;i+=3,k+=4){colors[k]=tint!.r;colors[k+1]=tint!.g;colors[k+2]=tint!.b;}
        vd.colors=colors;
      }
      vd.indices=indices;uploadCompact(mesh,vd);
      mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=receive;mesh.freezeWorldMatrix();
      if(range)fadeBeyond(mesh,range);
      this.meshes.push(mesh);yield;
    }
    this.groups.clear();
  }
}

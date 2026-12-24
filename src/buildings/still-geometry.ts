import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {uploadCompact} from '../world/upload';
import type {Scene} from '@babylonjs/core/scene';
import type {Material} from '@babylonjs/core/Materials/material';

type Arrays={p:ArrayLike<number>;n:ArrayLike<number>;uv:ArrayLike<number>;i:ArrayLike<number>;c?:ArrayLike<number>};
type Group={name:string;material:Material;receive:boolean;range:number;parts:Arrays[]};

/** Trim and roofs of neighbouring houses in one mesh per surface and city block. A street of small
 * houses otherwise asks for a dozen draw calls each, and draw calls limit the frame rate. */
export class StillGeometry{
  private groups=new Map<string,Group>();
  constructor(private scene:Scene,private meshes:Mesh[],private cell=80){}
  /** `range`: distance at which trim thinner than a pixel is left out; 0 keeps it at any distance. */
  add(name:string,material:Material,g:Arrays,receive:boolean,range=0){
    if(!g.i.length)return;
    let x=0,z=0;for(let k=0;k<g.p.length;k+=3){x+=g.p[k];z+=g.p[k+2];}
    const count=g.p.length/3,block=Math.floor(x/count/this.cell)+':'+Math.floor(z/count/this.cell);
    const key=[block,material.uniqueId,receive,range,Boolean(g.c)].join('|');
    let group=this.groups.get(key);
    if(!group)this.groups.set(key,group={name:name+'-block-'+block,material,receive,range,parts:[]});
    group.parts.push(g);
  }
  finish(){
    for(const {name,material,receive,range,parts} of this.groups.values()){
      const join=(pick:(g:Arrays)=>ArrayLike<number>)=>{
        const out=new Float32Array(parts.reduce((n,g)=>n+pick(g).length,0));let at=0;
        for(const g of parts){const v=pick(g);out.set(v,at);at+=v.length;}
        return out;
      };
      const indices=new Uint32Array(parts.reduce((n,g)=>n+g.i.length,0));let at=0,start=0;
      for(const g of parts){for(let k=0;k<g.i.length;k++)indices[at++]=start+g.i[k];start+=g.p.length/3;}
      const mesh=new Mesh(name,this.scene),vd=new VertexData();
      vd.positions=join(g=>g.p);vd.normals=join(g=>g.n);vd.uvs=join(g=>g.uv);if(parts[0].c)vd.colors=join(g=>g.c!);
      vd.indices=indices;uploadCompact(mesh,vd);
      mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=receive;mesh.freezeWorldMatrix();
      if(range)mesh.addLODLevel(range+mesh.getBoundingInfo().boundingSphere.radiusWorld,null);
      this.meshes.push(mesh);
    }
    this.groups.clear();
  }
}

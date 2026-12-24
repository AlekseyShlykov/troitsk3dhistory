import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Collider} from '../player/collision';
import type {Landmark,Point} from '../world/types';
import type {Lamp} from './lamp-layout';
import {landmarkPoint} from './public-spaces';
import {uploadCompact} from '../world/upload';

export interface LightSource {x:number;y:number;z:number;radius:number}
type Section=[reach:number,height:number,radius:number,halfWidth?:number];
const buffer=()=>({positions:[] as number[],normals:[] as number[],indices:[] as number[]});

/** A lamp on its ground: the layout needs the whole street, drawing it needs only this. */
export type StandingLamp=Lamp&{y:number};
const isPark=(style:Lamp['style'])=>style==='lantern'||style==='globe'||style==='twin';
const shaft=(style:Lamp['style'])=>isPark(style)?3.75:style==='slim'?6.9:8.1;
/** Brackets of a road lamp: reach, rise and the newer flat head. */
const brackets=(style:Lamp['style']):[number,number,boolean][]=>style==='paired'?[[1.95,1.67,true],[1.52,1.08,true]]:
  style==='slim'?[[1.3,.86,true]]:style==='reverse'?[[1.82,1.22,false],[-.92,.68,false]]:[[1.82,1.22,false]];

/** Where the light comes from, for the glow at night and the pools on the ground. */
export function lampLights({position:[x,z],y,yaw,style}:StandingLamp):LightSource[]{
  const dx=Math.sin(yaw),dz=Math.cos(yaw),height=shaft(style);
  if(style==='twin')return [-1,1].map(sign=>({x:x+dx*.72*sign,y:y+height+.43+.26,z:z+dz*.72*sign,radius:8}));
  if(isPark(style))return [{x,y:y+height+.24,z,radius:8}];
  return brackets(style).map(([length,rise,modern])=>{
    const sign=Math.sign(length),u=length+sign*.305;
    return {x:x+dx*u,y:y+height+rise-(modern?.068:.125),z:z+dz*u,radius:sign<0?8:14};
  });
}
/** The square's globes own their posts and collision. */
export function globeLights(l:Landmark,ground:number):LightSource[]{
  const base=ground+(l.height??4.4);
  return (l.variant==='stack'?[[.32,.05],[-.05,.55]]:[[-.62,.33],[.62,.33]]).map(([d,h])=>{
    const [x,z]:Point=landmarkPoint(l,d,0);return {x,y:base+h,z,radius:7};
  });
}

export const streetLightSolid=({id,position:[x,z],y,style}:StandingLamp):Collider=>
  ({id,polygon:[[x-.13,z-.13],[x+.13,z-.13],[x+.13,z+.13],[x-.13,z+.13]],bottom:y,top:y+shaft(style)});

/** Sweep an elliptical section along the bracket in a vertical plane.
 * Shafts, fittings and heads share just two meshes a sector, including at night. */
export function streetLights(scene:Scene,lamps:StandingLamp[],metal:StandardMaterial,glass:StandardMaterial,solids:Collider[],meshes:Mesh[],place:string){
  const frame=buffer(),lens=buffer();
  for(const lamp of lamps){
    const {position:[x,z],y,yaw,style}=lamp;solids.push(streetLightSolid(lamp));
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    function tube(out:ReturnType<typeof buffer>,path:Section[],sides=6){
      for(let j=0;j<path.length;j++){
        const [u,h,r,w=r]=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
        const angle=Math.atan2(b[0]-a[0],b[1]-a[1]),c=Math.cos(angle),s=Math.sin(angle);
        const first=out.positions.length/3;
        for(let i=0;i<sides;i++){
          const v=i*2*Math.PI/sides,n=Math.cos(v),t=Math.sin(v),d=u+r*c*n;
          out.positions.push(x+d*dx+w*t*dz,y+h-r*s*n,z+d*dz-w*t*dx);
          out.normals.push(dx*c*n+dz*t,-s*n,dz*c*n-dx*t);
          if(j){const k=first+i,l=first+(i+1)%sides;out.indices.push(k-sides,l-sides,k,k,l-sides,l);}
        }
      }
    }
    const park=isPark(style),height=shaft(style);
    tube(frame,[[0,-.08,.15],[0,.36,.15],[0,.47,.105],[0,height,.057]]);
    if(style==='twin'){
      for(const sign of [-1,1]){
        const u=.72*sign,h=height+.43;
        tube(frame,[[0,height-.53,.055],[.14*sign,height-.2,.046],[.55*sign,height+.02,.038],[u,height+.25,.04],[u,h,.105]]);
        tube(lens,[[u,h,0],[u,h+.07,.175],[u,h+.26,.26],[u,h+.45,.175],[u,h+.52,0]],8);
      }
    }else if(park){
      tube(frame,[[0,height-.15,.063],[0,height,.16]]);
      if(style==='lantern'){
        tube(lens,[[0,height,.14],[0,height+.49,.225]],8);
        tube(frame,[[0,height+.48,.26],[0,height+.53,.26],[0,height+.6,0]],8);
      }else tube(lens,[[0,height,0],[0,height+.055,.16],[0,height+.25,.25],[0,height+.445,.16],[0,height+.5,0]],8);
    }else{
      for(const [length,rise,modern] of brackets(style)){
        const h=height+rise,sign=Math.sign(length);
        tube(frame,[[0,height-.12,.06],[length*.09,height+.44*rise,.048],[length*.31,height+.75*rise,.044],[length,h,.038]],5);
        // Long, bellied older housing versus a shallow blade with a dark back.
        const depth=modern?.068:.125,width=modern?.15:.21,end=length+sign*.61;
        tube(frame,[[length-.13*sign,h,0],[length+.04*sign,h,depth,width],[end,h+.08,depth,width],[end+.09*sign,h+.09,0]]);
        tube(lens,[[length,h-depth,0],[length+.12*sign,h-depth,depth*.76,width*.85],[end-.04*sign,h-depth+.06,depth*.65,width*.8],[end,h-depth+.07,0]]);
      }
    }
  }
  for(const [geometry,material,name] of [[frame,metal,'street-light-frame'],[lens,glass,'street-light-lens']] as const){
    if(!geometry.indices.length)continue;
    const mesh=new Mesh(name+'-cell-'+place,scene),vd=new VertexData();
    Object.assign(vd,geometry);uploadCompact(mesh,vd);mesh.material=material;material.backFaceCulling=false;
    mesh.isPickable=false;mesh.freezeWorldMatrix();meshes.push(mesh);
  }
}

import {chunkGround} from './mesh-chunks';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {CollisionWorld} from '../player/collision';
import type {Point,WorldData,Year} from '../world/types';
import {landmarksAt} from '../timeline/environment';
import {lampLayout} from './lamp-layout';
import {landmarkPoint} from './public-spaces';

export interface LightSource {x:number;y:number;z:number;radius:number}
type Section=[reach:number,height:number,radius:number,halfWidth?:number];
const buffer=()=>({positions:[] as number[],normals:[] as number[],indices:[] as number[]});

/** Sweep an elliptical section along the bracket in a vertical plane.
 * Shafts, fittings and heads share just two city meshes, including at night. */
export function streetLights(scene:Scene,data:WorldData,year:Year,collision:CollisionWorld,
  ground:(x:number,z:number)=>number,metal:StandardMaterial,glass:StandardMaterial,meshes:Mesh[]){
  const lamps=lampLayout(data,year,p=>collision.isFree(p,.45));
  const sources:LightSource[]=[],frame=buffer(),lens=buffer();
  for(const {position:[x,z],yaw,style,id} of lamps){
    const y=ground(x,z),dx=Math.sin(yaw),dz=Math.cos(yaw);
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
    const park=style==='lantern'||style==='globe'||style==='twin',height=park?3.75:style==='slim'?6.9:8.1;
    tube(frame,[[0,-.08,.15],[0,.36,.15],[0,.47,.105],[0,height,.057]]);
    if(style==='twin'){
      for(const sign of [-1,1]){
        const u=.72*sign,h=height+.43;
        tube(frame,[[0,height-.53,.055],[.14*sign,height-.2,.046],[.55*sign,height+.02,.038],[u,height+.25,.04],[u,h,.105]]);
        tube(lens,[[u,h,0],[u,h+.07,.175],[u,h+.26,.26],[u,h+.45,.175],[u,h+.52,0]],8);
        sources.push({x:x+dx*u,y:y+h+.26,z:z+dz*u,radius:8});
      }
    }else if(park){
      tube(frame,[[0,height-.15,.063],[0,height,.16]]);
      if(style==='lantern'){
        tube(lens,[[0,height,.14],[0,height+.49,.225]],8);
        tube(frame,[[0,height+.48,.26],[0,height+.53,.26],[0,height+.6,0]],8);
      }else tube(lens,[[0,height,0],[0,height+.055,.16],[0,height+.25,.25],[0,height+.445,.16],[0,height+.5,0]],8);
      sources.push({x,y:y+height+.24,z,radius:8});
    }else{
      const arm=(length:number,rise:number,modern:boolean)=>{
        const h=height+rise,sign=Math.sign(length);
        tube(frame,[[0,height-.12,.06],[length*.09,height+.44*rise,.048],[length*.31,height+.75*rise,.044],[length,h,.038]],5);
        // Long, bellied older housing versus a shallow blade with a dark back.
        const depth=modern?.068:.125,width=modern?.15:.21,end=length+sign*.61;
        tube(frame,[[length-.13*sign,h,0],[length+.04*sign,h,depth,width],[end,h+.08,depth,width],[end+.09*sign,h+.09,0]]);
        tube(lens,[[length,h-depth,0],[length+.12*sign,h-depth,depth*.76,width*.85],[end-.04*sign,h-depth+.06,depth*.65,width*.8],[end,h-depth+.07,0]]);
        const u=(length+end)/2;
        sources.push({x:x+dx*u,y:y+h-depth,z:z+dz*u,radius:sign<0?8:14});
      };
      if(style==='paired'){arm(1.95,1.67,true);arm(1.52,1.08,true);}
      else if(style==='slim')arm(1.3,.86,true);
      else {arm(1.82,1.22,false);if(style==='reverse')arm(-.92,.68,false);}
    }
    collision.colliders.push({id,polygon:[[x-.13,z-.13],[x+.13,z-.13],[x+.13,z+.13],[x-.13,z+.13]],bottom:y,top:y+height});
  }
  for(const [geometry,material,name] of [[frame,metal,'street-light-frame'],[lens,glass,'street-light-lens']] as const){
    if(!geometry.indices.length)continue;
    const mesh=new Mesh(name,scene),vd=new VertexData();
    Object.assign(vd,geometry);vd.applyToMesh(mesh);mesh.material=material;material.backFaceCulling=false;
    mesh.isPickable=false;mesh.freezeWorldMatrix();meshes.push(...chunkGround(mesh,160));
  }
  // Existing square landmarks own their posts and collision.
  for(const l of landmarksAt(data,year))if(l.kind==='globe-lamp'){
    const base=ground(...l.position)+(l.height??4.4);
    for(const [d,h] of l.variant==='stack'?[[.32,.05],[-.05,.55]]:[[-.62,.33],[.62,.33]]){
      const [x,z]:Point=landmarkPoint(l,d,0);sources.push({x,y:base+h,z,radius:7});
    }
  }
  return {lamps,sources};
}

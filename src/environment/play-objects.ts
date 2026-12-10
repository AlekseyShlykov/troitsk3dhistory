import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { Batches } from './batch';
import type { CollisionWorld } from '../player/collision';
import { material, noiseMaterial } from './materials';
import { terrainHeight } from '../world/math';
import type { Landmark, Point } from '../world/types';
import type { GroundStrip } from './surfaces';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';

/** Original painted relief-block pattern, drawn from the visible masonry;
 * no photograph pixels enter the texture. */
function fortStone(scene:Scene){
 const m=material(scene,'fort-rusticated-blocks','#ffffff'),t=new DynamicTexture('fort-block-pattern',512,scene,true),c=t.getContext() as CanvasRenderingContext2D;
 c.fillStyle='#8c8f89';c.fillRect(0,0,512,512);
 for(let row=0;row<4;row++)for(let col=-1;col<4;col++){
  const x=col*170+(row%2)*85,y=row*128;c.fillStyle='#bdc0b9';c.fillRect(x+4,y+4,162,120);
  c.fillStyle='#dde0d8';c.fillRect(x+8,y+7,154,7);c.fillRect(x+7,y+10,7,105);
  c.fillStyle='#a5a9a2';c.fillRect(x+12,y+114,150,7);c.fillRect(x+154,y+15,7,98);
  c.fillStyle='#c9ccc4';c.fillRect(x+17,y+18,132,88);
 }
 t.update(false);m.diffuseTexture=t;return m;
}

/** Original low-poly versions of three 2025-photographed Sirenevy boulevard objects:
 * the brick slide with a green-tiled tower, the stone 'fortress' play town and the
 * sundial ring. Sizes are estimated from panoramas; no source pixels are used. */
export const PLAY_KINDS=new Set(['kids-slide','brick-fort','sundial']);

const cache=new Map<Scene,Record<string,StandardMaterial>>();
function mats(scene:Scene){
  let m=cache.get(scene);
  if(!m||Object.values(m).some(x=>!scene.materials.includes(x))){
    m={tile:noiseMaterial(scene,'play-green-tile','#7fa98b',2,401),brick:noiseMaterial(scene,'play-red-brick','#9d5a3f',1,402),
      stone:fortStone(scene),cap:material(scene,'play-brick-cap','#8e4f3a'),wood:noiseMaterial(scene,'play-slide-boards','#9b8a6c',1,404),flower:material(scene,'fort-flower-pink','#b5748b'),
      metal:material(scene,'sundial-bronze','#7a6a48'),plinth:noiseMaterial(scene,'sundial-granite','#8f8a84',1,405),sand:noiseMaterial(scene,'play-sand','#cdb98c',2,406),flag:material(scene,'play-pennant','#d08b5b')};
    cache.set(scene,m);
  }
  return m;
}

export function renderPlayObject(scene:Scene,l:Landmark,batch:Batches,collision:CollisionWorld){
  if(!PLAY_KINDS.has(l.kind))return;
  const m=mats(scene),yaw=l.yaw??0,ground=terrainHeight(...l.position);
  const P=(s:number,d:number):Point=>[l.position[0]+Math.cos(yaw)*s+Math.sin(yaw)*d,l.position[1]-Math.sin(yaw)*s+Math.cos(yaw)*d];
  const at=(s:number,y:number,d:number)=>{const p=P(s,d);return new Vector3(p[0],terrainHeight(...p)*0+ground+y,p[1]);};
  const box=(key:string,mat:StandardMaterial,s:number,y:number,d:number,w:number,h:number,depth:number,extraYaw=0,pitch=0)=>batch.add('play-'+key,'box',mat,at(s,y,d),new Vector3(w,h,depth),yaw+extraYaw,pitch);
  const solid=(id:string,s0:number,s1:number,d0:number,d1:number,h:number)=>collision.colliders.push({id:l.id+'-'+id,polygon:[P(s0,d0),P(s1,d0),P(s1,d1),P(s0,d1)],bottom:ground-.2,top:ground+h});
  if(l.kind==='kids-slide'){
    // Square green-tiled tower on four piers over a brick platform; brick stair
    // on the near side and a long timber chute down the far side.
    const top=2.1;
    box('brick-base',m.brick,0,top/2,0,2.6,top,2.6);
    for(const [s,d] of [[-1.15,-1.15],[1.15,-1.15],[-1.15,1.15],[1.15,1.15]])box('tile-piers',m.tile,s,top+1.0,d,.32,2.0,.32);
    box('tile-roof',m.tile,0,top+2.1,0,2.9,.25,2.9);box('tile-lintels',m.tile,0,top+1.85,0,2.6,.3,2.6);
    batch.add('play-flagpole','cylinder',m.metal,at(0,top+3.0,0),new Vector3(.05,1.7,.05),yaw);
    box('pennant',m.flag,.25,top+3.55,0,.5,.35,.03);
    const steps=7;for(let k=0;k<steps;k++){const h=top*(k+1)/steps;box('brick-steps',m.brick,0,h/2,-1.3-(steps-k-.5)*.32,1.3,h,.32);}
    for(const side of [-1,1])box('stair-cheeks',m.brick,side*.75,top*.5,-1.3-steps*.16,.2,top*.9,steps*.32,0,-Math.atan2(top,steps*.32)*0);
    // Timber chute: 6 m run from the platform edge to the ground.
    const run=6,drop=top-.35,len=Math.hypot(run,drop),pitch=Math.atan2(drop,run);
    box('slide-chute',m.wood,0,.35+drop/2,1.3+run/2,1.1,.12,len,0,pitch);
    for(const side of [-1,1])box('slide-sides',m.brick,side*.62,.35+drop/2+.25,1.3+run/2,.14,.5,len,0,pitch);
  }else if(l.kind==='brick-fort'){
    // Rusticated stone ring walls with brick copings, cylindrical turrets with
    // brick cones, and a sand circle; positions are local (s,d) metres.
    const rings=(l as Landmark&{rings?:{s:number;d:number;r:number;from:number;to:number;h:number}[]}).rings??[];
    const towers=l.towers??[];
    const sand=(l as Landmark&{sand?:{s:number;d:number;r:number}}).sand;
    for(const [n,r] of rings.entries()){
      const segs=Math.max(4,Math.round((r.to-r.from)*r.r/0.9));
      for(let k=0;k<segs;k++){
        const a0=r.from+(r.to-r.from)*k/segs,a1=r.from+(r.to-r.from)*(k+1)/segs,am=(a0+a1)/2,seg=2*r.r*Math.sin((a1-a0)/2)+.05;
        const s=r.s+Math.cos(am)*r.r,d=r.d+Math.sin(am)*r.r,tang=-am+Math.PI/2;
        box('fort-ring-walls',m.stone,s,r.h/2,d,seg,r.h,.45,tang);box('fort-ring-caps',m.cap,s,r.h+.05,d,seg+.02,.1,.55,tang);
        const p0=P(r.s+Math.cos(a0)*r.r,r.d+Math.sin(a0)*r.r),p1=P(r.s+Math.cos(a1)*r.r,r.d+Math.sin(a1)*r.r),ux=p1[0]-p0[0],uz=p1[1]-p0[1],L=Math.hypot(ux,uz)||1,nx=-uz/L*.22,nz=ux/L*.22;
        collision.colliders.push({id:`${l.id}-ring-${n}-${k}`,polygon:[[p0[0]+nx,p0[1]+nz],[p1[0]+nx,p1[1]+nz],[p1[0]-nx,p1[1]-nz],[p0[0]-nx,p0[1]-nz]],bottom:ground-.2,top:ground+r.h});
      }
    }
    for(const [n,t] of towers.entries()){
      batch.add('play-fort-towers','cylinder',m.stone,at(t.s,t.h/2,t.d),new Vector3(t.r*2,t.h,t.r*2),yaw);
      const cone=t.cap!=='flat';batch.add('play-fort-tower-caps',cone?'cone':'cylinder',m.cap,at(t.s,t.h+(cone?.3:.06),t.d),new Vector3(t.r*2.1,cone?.6:.12,t.r*2.1),yaw);
      solid('tower-'+n,t.s-t.r,t.s+t.r,t.d-t.r,t.d+t.r,t.h);
    }
    for(const [i,b] of (l.benches??[]).entries()){
      box('fort-bench-seat',m.wood,b.s,.48,b.d,2.5,.12,.55,b.yaw);
      const dx=Math.cos(b.yaw),dz=-Math.sin(b.yaw);
      for(const side of [-1,1])box('fort-bench-feet',m.stone,b.s+dx*side*.9,.23,b.d+dz*side*.9,.28,.46,.65,b.yaw);
      if(b.back)box('fort-bench-back',m.wood,b.s+Math.sin(b.yaw)*.24,.85,b.d+Math.cos(b.yaw)*.24,2.5,.45,.12,b.yaw);
      const half=1.1,wide=.35,local=[[-half,-wide],[half,-wide],[half,wide],[-half,wide]].map(([s,d])=>P(b.s+Math.cos(b.yaw)*s+Math.sin(b.yaw)*d,b.d-Math.sin(b.yaw)*s+Math.cos(b.yaw)*d));collision.colliders.push({id:l.id+'-bench-'+i,polygon:local,bottom:ground,top:ground+.85});
    }
    if(l.flowerbed){const f=l.flowerbed;
      batch.add('fort-flowerbed-base','cylinder',m.stone,at(f.s,.17,f.d),new Vector3(f.r*2,.34,f.r*2),yaw);
      batch.add('fort-flowerbed-cap','cylinder',m.cap,at(f.s,.35,f.d),new Vector3(f.r*2.05,.08,f.r*2.05),yaw);
      for(let i=0;i<32;i++){const a=i*2.39996,r=Math.sqrt(i/32)*f.r*.88;batch.add('fort-flowers','sphere',m.flower,at(f.s+Math.cos(a)*r,.43,f.d+Math.sin(a)*r),new Vector3(.25,.16,.25),yaw);}
      solid('flowerbed',f.s-f.r,f.s+f.r,f.d-f.r,f.d+f.r,.5);
    }
    if(sand){batch.add('play-fort-sand','cylinder',m.sand,at(sand.s,.03,sand.d),new Vector3(sand.r*2,.06,sand.r*2),yaw);
      const segs=28;for(let k=0;k<segs;k++){const a=k/segs*Math.PI*2+Math.PI/segs;box('fort-sand-kerb',m.stone,sand.s+Math.cos(a)*sand.r,.17,sand.d+Math.sin(a)*sand.r,2*sand.r*Math.sin(Math.PI/segs)+.04,.34,.25,-a+Math.PI/2);}}
  }else if(l.kind==='sundial'){
    // Granite plinth with a tilted bronze ring and gnomon ('Солнечные часы').
    box('sundial-plinth',m.plinth,0,.45,0,1.1,.9,1.1);solid('plinth',-.55,.55,-.55,.55,.9);
    batch.add('play-sundial-ring','torus',m.metal,at(0,2.05,0),new Vector3(2.3,2.3,2.3),yaw,Math.PI/2-.95);
    batch.add('play-sundial-ring','torus',m.metal,at(0,2.05,0),new Vector3(2.0,2.0,2.0),yaw+Math.PI/2,Math.PI/2);
    box('sundial-gnomon',m.metal,0,2.05,0,.06,.06,2.6,0,-.95);
    box('sundial-stem',m.metal,0,1.25,0,.12,.8,.12);
  }
}

/** Walkable tops: the slide platform, stair and chute (so the player can climb). */
export function playObjectGround(l:Landmark):GroundStrip[]{
  if(l.kind!=='kids-slide')return [];
  const yaw=l.yaw??0,ground=terrainHeight(...l.position),top=2.1;
  const P=(s:number,d:number):Point=>[l.position[0]+Math.cos(yaw)*s+Math.sin(yaw)*d,l.position[1]-Math.sin(yaw)*s+Math.cos(yaw)*d];
  const strip=(q:Point[],h:number[]):GroundStrip=>({points:q,heights:h,bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});
  const out=[strip([P(-1.2,-1.3),P(1.2,-1.3),P(-1.2,1.3),P(1.2,1.3)],[ground+top,ground+top,ground+top,ground+top])];
  for(let k=0;k<7;k++){const h=ground+top*(k+1)/7,d0=-1.3-(7-k)*.32,d1=d0+.32;out.push(strip([P(-.6,d0),P(.6,d0),P(-.6,d1),P(.6,d1)],[h,h,h,h]));}
  out.push(strip([P(-.5,1.3),P(.5,1.3),P(-.5,7.3),P(.5,7.3)],[ground+top-.05,ground+top-.05,ground+.35,ground+.35]));
  return out;
}

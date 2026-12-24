import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {roadsAt} from '../timeline/environment';
import type {Point,WorldData,Year} from '../world/types';
import {stopPoint,stopsAt} from './stops';
import {parkingAt} from './parking';
import {nearestOnSegment} from '../world/math';
import {isPedestrian} from './surfaces';
import {fadeBeyond,uploadCompact} from '../world/upload';
import {yellowCrossings} from '../../data/overrides/crossing-paint.json';

export const markingsAt=(data:WorldData,year:Year)=>(data.environment?.roadMarkings??[]).filter(m=>year>=m.from&&year<=m.to);
export const crossingsAt=(data:WorldData,year:Year)=>(data.environment?.crossings??[]).filter(c=>year>=c.from&&year<=c.to);

/** Width of a flush painted median, metres; read off panoramas of Центральная. */
const MEDIAN=2.9;

/** Cumulative chainage keeps a partial dash on both sides of a map node. */
export function dashSpans(start:number,length:number){
  const spans:[number,number][]=[];
  for(let d=Math.floor(start/9)*9-start;d<length;d+=9){
    const from=Math.max(0,d),to=Math.min(length,d+3);
    if(to>from)spans.push([from,to]);
  }
  return spans;
}

/** One strip of paint: its start, direction, length and width. */
export interface Stripe {x:number;z:number;ux:number;uz:number;length:number;width:number;yellow:boolean}
export function roadPaint(data:WorldData,year:Year){
  const roads=roadsAt(data,year).filter(r=>!isPedestrian(r)),routes=new Map(roads.map(r=>[r.id,r])),stripes:Stripe[]=[];
  const stripe=(x:number,z:number,ux:number,uz:number,length:number,width:number,yellow=false)=>{stripes.push({x,z,ux,uz,length,width,yellow});};
  const crossings=crossingsAt(data,year);
  for(const m of markingsAt(data,year)){
    const road=routes.get(m.route);if(!road||road.trafficIsland)continue;
    let distance=0;
    for(let i=0;i+1<road.points.length;i++){
      const a=road.points[i],b=road.points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<1e-5)continue;
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
      // Break all paint across the full width of a zebra, including when
      // its centre is exactly at a junction of two source segments.
      const gaps=crossings.map(c=>{
        const x=c.position[0]-a[0],z=c.position[1]-a[1];
        return {s:x*ux+z*uz,offset:Math.abs(x*uz-z*ux)};
      }).filter(c=>c.offset<1.6&&c.s>-1.8&&c.s<length+1.8).sort((a,b)=>a.s-b.s);
      const line=(offset:number,from:number,to:number,width=.12)=>{
        const draw=(s:number,e:number)=>{
          if(e>s+.001)stripe(a[0]+ux*s-uz*offset,a[1]+uz*s+ux*offset,ux,uz,e-s,width);
        };
        for(const gap of gaps){draw(from,Math.min(to,gap.s-1.8));from=Math.max(from,gap.s+1.8);}
        draw(from,to);
      };
      if(m.center==='dashed')for(const [s,t] of dashSpans(distance,length))line(0,s,t);
      else if(m.center==='solid')line(0,0,length);
      else if(m.center==='double')for(const side of [-1,1])line(side*.12,0,length,.1);
      else if(m.center==='median'){
        // A flush median between opposite lanes: two solid lines, slanted strokes between.
        for(const side of [-1,1])line(side*MEDIAN/2,0,length);
        for(let s=Math.ceil(distance/3.6)*3.6-distance;s<length-1.2;s+=3.6){
          if(gaps.some(g=>s>g.s-3.4&&s<g.s+1.8))continue;
          const run=.62,rise=Math.sqrt(1-run*run),long=MEDIAN/rise;
          stripe(a[0]+ux*s+uz*MEDIAN/2,a[1]+uz*s-ux*MEDIAN/2,ux*run-uz*rise,uz*run+ux*rise,long,.35);
        }
      }
      if(m.lanes)for(let k=1;k<m.lanes;k++){
        if(k*2===m.lanes)continue;
        const across=(road.width-(m.edges?.7:0))*(k/m.lanes-.5);
        for(const [s,t] of dashSpans(distance,length))line(across,s,t);
      }
      if(m.edges)for(const side of [-1,1])line(side*(road.width/2-.35),0,length,.15);
      distance+=length;
    }
  }
  for(const c of crossings){
    // Withhold orphaned markings after an owner edit removes the road.
    if(!roads.some(r=>r.points.slice(1).some((b,i)=>{
      const p=nearestOnSegment(c.position,r.points[i],b);
      return Math.hypot(p[0]-c.position[0],p[1]-c.position[1])<r.width/2;
    })))continue;
    const twoTone=year===2025&&yellowCrossings.includes(c.id);
    const n=Math.max(3,Math.floor((c.length-.3)/.9)),ux=Math.sin(c.yaw),uz=Math.cos(c.yaw);
    for(let k=0;k<=2*n-2;k+=twoTone?1:2){
      const offset=(k-n+1)*.45;
      stripe(c.position[0]-uz*offset-ux*1.5,c.position[1]+ux*offset-uz*1.5,ux,uz,3,.44,k%2===1);
    }
  }
  // The zigzag sits inside the carriageway, measured from the front of the platform.
  for(const stop of stopsAt(data,year)){
    if(!stop.yellowBay)continue;
    const edge=(stop.platformOffset??.5)+stop.platformDepth/2;
    let a=stopPoint(stop,-8,edge+.55);
    for(let i=1;i<=8;i++){
      const b=stopPoint(stop,-8+i*2,edge+(i%2?2.45:.55));
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      stripe(...a,dx/length,dz/length,length,.13,true);
      a=b;
    }
  }
  for(const p of parkingAt(data,year))for(const row of p.rows){
    const dx=row.end[0]-row.start[0],dz=row.end[1]-row.start[1],len=Math.hypot(dx,dz);
    if(!len||!row.inset||row.count<1)continue;
    const ux=-dz/len*Math.sign(row.inset),uz=dx/len*Math.sign(row.inset);
    for(let i=0;i<=row.count;i++)stripe(row.start[0]+dx*i/row.count+ux*.175,row.start[1]+dz*i/row.count+uz*.175,ux,uz,4.35,.075);
  }
  return stripes;
}

/** Paint that follows the ground: both sides of every strip are sampled, ramps and pitched parking included. */
export function stripeGeometry(stripes:Stripe[],ground:(x:number,z:number)=>number){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(const {x,z,ux,uz,length,width,yellow} of stripes){
    const steps=Math.ceil(length/1.5);
    for(let i=0;i<=steps;i++){
      const n=positions.length/3,along=length*i/steps;
      for(const side of [-.5,.5]){
        const px=x+ux*along-uz*side*width,pz=z+uz*along+ux*side*width;
        positions.push(px,ground(px,pz)+.009,pz);normals.push(0,1,0);uvs.push(px/2,pz/2);
        if(yellow)colors.push(.98,.72,.21,1);else colors.push(.94,.93,.86,1);
      }
      if(i)indices.push(n-2,n,n-1,n-1,n,n+1);
    }
  }
  return {positions,indices,colors,normals,uvs};
}
export const paintGeometry=(data:WorldData,year:Year,ground:(x:number,z:number)=>number)=>stripeGeometry(roadPaint(data,year),ground);

export function renderRoadMarkings(stripes:Stripe[],paint:StandardMaterial,ground:(x:number,z:number)=>number,meshes:Mesh[],place:string){
  if(!stripes.length)return;
  const mesh=new Mesh('road-marking-network-cell-'+place,paint.getScene()),vd=new VertexData();
  Object.assign(vd,stripeGeometry(stripes,ground));uploadCompact(mesh,vd,true);
  mesh.material=paint;paint.zOffset=-1;mesh.receiveShadows=true;mesh.isPickable=false;
  mesh.freezeWorldMatrix();fadeBeyond(mesh,230);meshes.push(mesh);
}

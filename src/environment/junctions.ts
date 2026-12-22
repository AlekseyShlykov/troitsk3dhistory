import type {Point,Road} from '../world/types';
import {terrainHeight} from '../world/math';
import {crossSection,type GroundStrip} from './surfaces';

/** At a split OSM way the last two cross sections need not be parallel.
 * Join their exposed outside corners, including T junctions. Derive the
 * corners from the actual strips to preserve width changes and tapering. */
export function joinEnds(ways:Road[],pavements:Map<string,GroundStrip[]>){
 type Arm={road:Road;surfaceUV:GroundStrip['surfaceUV'];angle:number;left:Point;right:Point};
 const nodes=new Map<string,{center:Point;arms:Arm[]}>();
 for(const road of ways){
  const quads=pavements.get(road.id)!;
  if(!quads.length)continue;
  for(const end of [false,true]){
   const center=end?road.points.at(-1)!:road.points[0],key=center.join(',');
   const node=nodes.get(key)??{center,arms:[]};
   const q=end?quads.at(-1)!:quads[0],left=q.points[end?2:1],right=q.points[end?3:0];
   node.arms.push({road,surfaceUV:q.surfaceUV,angle:Math.atan2(right[0]-left[0],left[1]-right[1]),left,right});
   nodes.set(key,node);
  }
 }
 for(const {center,arms} of nodes.values()){
  if(arms.length<2)continue;
  arms.sort((a,b)=>a.angle-b.angle);
  for(let i=0;i<arms.length;i++){
   const a=arms[i],b=arms[(i+1)%arms.length];
   const span=b.angle-a.angle+(i===arms.length-1?2*Math.PI:0)-Math.PI;
   if(span<.001||span>Math.PI-.01)continue;
   const {road:owner,surfaceUV}=a.road.width>b.road.width?a:b;
   const lift=crossSection(owner).lift,n=Math.ceil(span/(Math.PI/12));
   let prev=a.left;
   for(let j=1;j<=n;j++){
    const t=j/n,r=(a.road.width*(1-t)+b.road.width*t)/2,angle=a.angle+Math.PI/2+t*span;
    const next:Point=j===n?b.right:[center[0]+r*Math.cos(angle),center[1]+r*Math.sin(angle)];
    const points=[center,prev,next,next],xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    pavements.get(owner.id)!.push({points,surfaceUV,heights:points.map(p=>terrainHeight(...p)+lift),
     bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});
    prev=next;
   }
  }
 }
}

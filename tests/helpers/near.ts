import {SpatialIndex,type Bounds} from '../../src/world/spatial-index';
import {stageAt} from '../../src/timeline/snapshot';
import type {Building,Point,Road,Year} from '../../src/world/types';

/** Broad phase for correctness tests on the whole town: a point is compared exactly
 * with every item whose bounding box, grown by `pad`, contains it, and with nothing else. */
export function boxIndex<T>(items:T[],points:(item:T)=>Point[],pad:(item:T)=>number=()=>0){
  const index=new SpatialIndex<T>(),boxes=new Map<T,Bounds>();
  for(const item of items){
    const ps=points(item),k=pad(item),b:Bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(const [x,z] of ps){b[0]=Math.min(b[0],x-k);b[1]=Math.min(b[1],z-k);b[2]=Math.max(b[2],x+k);b[3]=Math.max(b[3],z+k);}
    if(ps.length){boxes.set(item,b);index.add(item,b);}
  }
  return ([x,z]:Point)=>[...index.query([x,z,x,z])].filter(item=>{const b=boxes.get(item)!;return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];});
}
export const roadsNear=(roads:Road[],clearance:number)=>boxIndex(roads,r=>r.points,r=>r.width/2+clearance);
export const housesNear=(houses:Building[],pad=0)=>boxIndex(houses,b=>b.footprint,()=>pad);
export const standingNear=(all:Building[],year:Year)=>housesNear(all.filter(b=>stageAt(b,year)!=='absent'));

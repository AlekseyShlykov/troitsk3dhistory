import type {Point,Road,WorldData,Year} from '../world/types';
import {nearestOnSegment} from '../world/math';
import {roadsAt} from '../timeline/environment';
import {rectDistance,rectOf,type Rect} from '../environment/sector';
export const cityAt=(year:Year)=>year===2025?'Троицк, Москва':'Троицк, Московская область';
export const streetTitle=(name:string)=>name.endsWith(' улица')?'улица '+name.slice(0,-6):name;
type Street={name:string;points:Point[];box:Rect};
/** The label is refreshed all the time: named streets are picked out once for each road list and year. */
const known=new WeakMap<Road[],Map<Year,Street[]>>();
function streets(data:WorldData,year:Year){
 let years=known.get(data.roads);if(!years)known.set(data.roads,years=new Map());
 let list=years.get(year);
 if(!list){
  const names=new Set(data.roads.map(r=>r.name).filter(Boolean));names.add(data.meta.streetName);
  years.set(year,list=roadsAt(data,year)
   .filter(r=>r.name&&names.has(r.name)&&r.points.length>1&&['trunk','primary','secondary','tertiary','residential','unclassified','pedestrian'].includes(r.kind))
   .map(({name,points})=>({name,points,box:rectOf(points)})));
 }
 return list;
}
/** Use public street names, excluding descriptive labels on authored sidewalks. */
export function streetAt(data:WorldData,position:Point,year:Year){
 let best=data.meta.streetName,nearest=Infinity;
 for(const {name,points,box} of streets(data,year)){
  if(rectDistance(box,...position)>=nearest)continue;
  for(let i=1;i<points.length;i++){const p=nearestOnSegment(position,points[i-1],points[i]),distance=Math.hypot(p[0]-position[0],p[1]-position[1]);if(distance<nearest){nearest=distance;best=name;}}
 }
 return streetTitle(best);
}

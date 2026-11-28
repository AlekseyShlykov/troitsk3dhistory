import type {Point,WorldData,Year} from '../world/types';
import {nearestOnSegment} from '../world/math';
import {roadsAt} from '../timeline/environment';
export const cityAt=(year:Year)=>year===2025?'Троицк, Москва':'Троицк, Московская область';
export const streetTitle=(name:string)=>name.endsWith(' улица')?'улица '+name.slice(0,-6):name;
/** Use public street names, excluding descriptive labels on authored sidewalks. */
export function streetAt(data:WorldData,position:Point,year:Year){
 const names=new Set(data.roads.map(r=>r.name).filter(Boolean));names.add(data.meta.streetName);
 let best=data.meta.streetName,nearest=Infinity;
 for(const road of roadsAt(data,year)){
  if(!road.name||!names.has(road.name)||road.points.length<2||!['secondary','tertiary','residential','unclassified','pedestrian'].includes(road.kind))continue;
  for(let i=1;i<road.points.length;i++){const p=nearestOnSegment(position,road.points[i-1],road.points[i]),distance=Math.hypot(p[0]-position[0],p[1]-position[1]);if(distance<nearest){nearest=distance;best=road.name;}}
 }
 return streetTitle(best);
}

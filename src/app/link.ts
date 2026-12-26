import {inPolygon} from '../world/math';
import type {Point,WorldData,Year} from '../world/types';

export interface Place {year:Year;at:Point;heading:number}
/** Where a walk goes on in the other version of the page, written after the # of its address. */
export const linkTo=({year,at,heading}:Place)=>'#'+[year,...at.map(v=>v.toFixed(1)),heading.toFixed(2)].join('/');
export function placeOf(hash:string):Place|undefined{
  const [year,x,z,heading]=hash.replace(/^#/,'').split('/').map(Number);
  return [1985,2005,2025].includes(year)&&[x,z,heading].every(Number.isFinite)?{year:year as Year,at:[x,z],heading}:undefined;
}
/** Whether one can walk there: an address may have been written by hand or for an older map. */
export const within=([x,z]:Point,{meta:{bounds:b,playableAreas:areas}}:Pick<WorldData,'meta'>)=>x>b[0]&&z>b[1]&&x<b[2]&&z<b[3]&&(!areas||areas.some(a=>inPolygon([x,z],a)));

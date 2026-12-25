import type {WorldData,Year} from '../world/types';
import {rectDistance,rectOf,sectorRect,sectorsTouching,type Rect} from '../environment/sector';
import type {MapEdit} from './map-edits';

/** The part of the city that map edits change. Everything else stays as the build has finished it. */
export interface Scope {
  /** Squares whose ground is laid anew: a road or a walk came or went there. */
  sectors:string[];
  /** Places whose trees are chosen anew, those squares included. */
  areas:Rect[];
}
/** A route raises the lawn beside it and feathers it out over one step of the relief; the shading of
 * the lawn asks one step more. */
const GROUND=32,TREES=3;
/** What stands this far around still has a say in how a square looks. */
const AROUND=60;

const changesGround=(e:MapEdit)=>e.op==='add'?e.kind!=='forest'&&e.kind!=='hedge':e.target!=='forest';
const boxOf=(e:MapEdit,pad:number):Rect=>{
  if(e.op==='add')return rectOf(e.points,pad);
  const box:Rect=[Infinity,Infinity,-Infinity,-Infinity];
  for(const [x,z,r] of e.circles){box[0]=Math.min(box[0],x-r-pad);box[1]=Math.min(box[1],z-r-pad);box[2]=Math.max(box[2],x+r+pad);box[3]=Math.max(box[3],z+r+pad);}
  return box;
};

/** Compare the edits in this browser with those the city was built with. Nothing: the year looks the same. */
export function scopeOf(edits:MapEdit[],built:MapEdit[],year:Year):Scope|undefined{
  const known=new Set(built.map(e=>JSON.stringify(e))),mine=new Set(edits.map(e=>JSON.stringify(e)));
  const changed=[...edits.filter(e=>!known.has(JSON.stringify(e))),...built.filter(e=>!mine.has(JSON.stringify(e)))]
    .filter(e=>e.years.includes(year)&&(e.op==='add'?e.points.length:e.circles.length));
  if(!changed.length)return;
  const sectors=[...new Set(changed.filter(changesGround).flatMap(e=>sectorsTouching(boxOf(e,GROUND))))];
  return {sectors,areas:[...sectors.map(sectorRect),...changed.filter(e=>!changesGround(e)).map(e=>boxOf(e,TREES))]};
}

/** The city data that matters for these places. Things without a place of their own are kept. */
export function nearby(data:WorldData,areas:Rect[]):WorldData{
  const near=(points:ArrayLike<number>[])=>{const b=rectOf(points,AROUND);return areas.some(a=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]);};
  const keep=<T>(list:T[]):T[]=>list.filter(item=>{
    const o=item as {points?:ArrayLike<number>[];footprint?:ArrayLike<number>[];position?:ArrayLike<number>;periods?:{points?:ArrayLike<number>[]}[]};
    if(o===null||typeof o!=='object')return true;
    const points=[...o.points??[],...o.footprint??[],...o.position?[o.position]:[],...(Array.isArray(o.periods)?o.periods:[]).flatMap(p=>p.points??[])];
    return !points.length||near(points);
  });
  const environment=data.environment&&Object.fromEntries(Object.entries(data.environment).map(([key,value])=>[key,Array.isArray(value)?keep(value as unknown[]):value])) as WorldData['environment'];
  return {...data,evidence:[],buildings:keep(data.buildings),roads:keep(data.roads),land:keep(data.land),environment};
}
export const inside=(areas:Rect[],x:number,z:number)=>areas.some(a=>rectDistance(a,x,z)===0);

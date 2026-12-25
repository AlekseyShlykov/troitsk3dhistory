import type {Scene} from '@babylonjs/core/scene';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {hockeyCourt} from '../environment/courts';
import {fencesInSteps} from '../environment/fences';
import {renderHedge} from '../environment/hedges';
import {playObjectGround,renderPlayObject} from '../environment/play-objects';
import {powerLinesAt,renderTower,towersAt} from '../environment/power-lines';
import {landmarksAt,renderLandmark,stairGround} from '../environment/public-spaces';
import {sportsDetails} from '../environment/sports';
import {busShelter,stopsAt} from '../environment/stops';
import {renderTrafficLights,trafficLightsAt} from '../environment/traffic-lights';
import {renderWater,waterAt} from '../environment/water';
import {courtsAt,fencesAt,hedgesAt,sportsAt} from '../timeline/environment';
import {grow,rectOf,SECTOR,sectorKey,type Rect} from '../environment/sector';
import type {Batches} from '../environment/batch';
import type {FurnitureItem,SeenTree,WoodTree} from '../environment/generator';
import type {StandingLamp} from '../environment/street-lights';
import type {Stripe} from '../environment/road-markings';
import type {VehiclePlacement} from '../environment/vehicles';
import type {GroundStrip} from '../environment/surfaces';
import type {Collider} from '../player/collision';
import type {Shapes} from './upload';
import type {Building,Fence,Hedge,Landmark,Point,PowerLine,TrafficLight,WaterBody,WorldData,Year} from './types';

type Courts=ReturnType<typeof courtsAt>;type Sports=ReturnType<typeof sportsAt>;type Stops=ReturnType<typeof stopsAt>;
/** What stands in a part of the city in one year. */
export interface Contents {
  buildings:Building[];courts:Courts;stops:Stops;landmarks:Landmark[];water:WaterBody[];lights:TrafficLight[];
  towers:{line:PowerLine;i:number}[];hedges:Hedge[];sports:Sports;fences:Fence[];
  furniture:FurnitureItem[];wood:WoodTree[];seen:SeenTree[];lamps:StandingLamp[];cars:VehiclePlacement[];stripes:Stripe[];
}
export const nothing=():Contents=>({buildings:[],courts:[],stops:[],landmarks:[],water:[],lights:[],towers:[],hedges:[],sports:[],fences:[],furniture:[],wood:[],seen:[],lamps:[],cars:[],stripes:[]});

/** Everything recorded for the year. Trees, lamps and cars depend on what is solid and come from the layout. */
export const recorded=(data:WorldData,year:Year,buildings:Building[]):Contents=>({...nothing(),buildings,
  courts:courtsAt(data,year),stops:stopsAt(data,year),landmarks:landmarksAt(data,year),water:waterAt(data,year),lights:trafficLightsAt(data,year),
  towers:powerLinesAt(data,year).flatMap(line=>towersAt(line,year).map(({i})=>({line,i}))),
  hedges:hedgesAt(data,year),sports:sportsAt(data,year),fences:fencesAt(data,year)});

const around=(p:ArrayLike<number>,r:number):Rect=>[p[0]-r,p[1]-r,p[0]+r,p[1]+r];
/** The box of every kind of thing with what sticks out of its outline: eaves, porches, crowns. */
const boxes:{[K in keyof Contents]:(item:Contents[K][number])=>Rect}={
  buildings:b=>{const r=rectOf(b.footprint,6);for(const e of b.entrances?.value??[])grow(r,e.position);return r;},
  courts:c=>rectOf(c.points,2),stops:s=>around(s.position,12),
  landmarks:l=>{const r=around(l.position,14);for(const p of l.points??[])grow(r,p);return r;},
  water:w=>rectOf(w.points,(w.width??0)/2+2),lights:t=>around(t.position,8),
  towers:({line,i})=>around(line.towers[i].at,6),
  hedges:h=>rectOf(h.points,2),sports:s=>rectOf(s.points,6),fences:f=>rectOf(f.points,1),
  furniture:f=>around(f.at,9),wood:t=>around([t.x,t.z],4),seen:t=>around(t.position,5),lamps:l=>around(l.position,3),
  cars:c=>around(c.position,3),stripes:s=>{const r=around([s.x,s.z],.5);grow(r,[s.x+s.ux*s.length,s.z+s.uz*s.length]);return r;},
};
export const boxOf=<K extends keyof Contents>(kind:K,item:Contents[K][number])=>boxes[kind](item);

export interface Part {contents:Contents;/** Its square, or more where something sticks out of it. */ reach:Rect}
/** Share the contents out by sectors. Each thing belongs to exactly one: the sector of its middle.
 * What is longer than a sector, like a river or a park fence, is a part of its own,
 * so that it does not hold a whole distant quarter in memory. */
export function share(all:Contents){
  const parts=new Map<string,Part>();let long=0;
  const partOf=(key:string)=>{let p=parts.get(key);if(!p)parts.set(key,p={contents:nothing(),reach:[Infinity,Infinity,-Infinity,-Infinity]});return p;};
  for(const kind of Object.keys(all) as (keyof Contents)[])for(const item of all[kind]){
    const box=boxOf(kind,item as never),wide=Math.max(box[2]-box[0],box[3]-box[1])>SECTOR;
    const part=partOf(wide?'long:'+long++:sectorKey((box[0]+box[2])/2,(box[1]+box[3])/2));
    (part.contents[kind] as unknown[]).push(item);grow(part.reach,[box[0],box[1]]);grow(part.reach,[box[2],box[3]]);
  }
  return parts;
}

export interface Workshop {scene:Scene;batches:Batches;mats:Record<string,StandardMaterial>;shapes:Shapes;meshes:Mesh[];
  colliders:Collider[];/** Decks and stairs to walk on. */ tops:GroundStrip[];ground:(x:number,z:number)=>number}
/** Everything but houses and what the layout has placed. One step per thing. */
export function* buildProps(c:Contents,year:Year,shop:Workshop){
  const {scene,batches,mats,meshes,shapes,ground}=shop;
  for(const court of c.courts){hockeyCourt(court.points,batches,mats,shop,court.style,court.boardHeight);yield;}
  for(const stop of c.stops){busShelter(stop,batches,mats,shop);yield;}
  for(const landmark of c.landmarks){
    shop.tops.push(...stairGround(landmark),...playObjectGround(landmark));
    const footing=landmark.kind==='globe-lamp'?ground(...landmark.position as Point):undefined;
    renderLandmark(scene,landmark,batches,mats,shop,meshes,footing);
    renderPlayObject(scene,landmark,batches,shop,year);yield;
  }
  if(c.water.length){shop.tops.push(...renderWater(scene,c.water,year,batches,shop,meshes));yield;}
  renderTrafficLights(scene,c.lights,batches,shop);
  for(const {line,i} of c.towers){renderTower(scene,line,i,year,shop,meshes);yield;}
  for(const hedge of c.hedges)renderHedge(scene,hedge,batches,shop);
  yield;
  for(const sport of c.sports)sportsDetails(sport,batches,mats);
  if(c.fences.length){yield;yield* fencesInSteps(scene,c.fences,batches,shop,meshes,shapes);}
  yield;
}

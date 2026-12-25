import {bakeGround,type BakedSector} from '../environment/ground-bake';
import {openGround} from '../environment/ground-format';
import {pavingHeights} from '../environment/packed-ground';
import {lawnHeight} from '../environment/lawn';
import {woodTrees} from '../environment/generator';
import {grow,sectorKey,type Rect} from '../environment/sector';
import {inside,type Scope} from '../editor/edit-scope';
import {roadsAt,terrainCutsAt} from '../timeline/environment';
import {blindScene} from './blind-scene';
import {installElevation,installTerrainCuts} from './elevation';
import {cityLayout,type Layout} from './layout';
import {WalkGround} from './walk-ground';
import type {Elevation,WorldData,Year} from './types';

export interface PatchJob {
  data:WorldData;dem:Elevation;year:Year;
  /** Only these places, over what the build has finished. Without it: the whole city. */
  patch?:{scope:Scope;layout:Layout};
}
export interface CityPatch {sectors:[string,BakedSector][];layout:Layout}

/** Lay out the ground and what stands on it anew. Takes seconds for a square and minutes for the city:
 * this is work for the build or for a worker, never for the page itself. */
export function patchCity({data,dem,year,patch}:PatchJob):CityPatch{
  installElevation(dem);installTerrainCuts(terrainCutsAt(data,year));
  const scope=patch?.scope,wanted=scope&&new Set(scope.sectors),walk=new WalkGround();
  walk.soil=lawnHeight(roadsAt(data,year));
  const sectors=wanted&&!wanted.size?[]:[...bakeGround(data,year,scope?.areas).sectors].filter(([key])=>!wanted||wanted.has(key));
  for(const [key,{chunks,columns}] of sectors){
    const ground=openGround(year,key,chunks,columns),box:Rect=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=0;i<ground.xyz.length;i+=3)grow(box,[ground.xyz[i],ground.xyz[i+2]]);
    walk.pave(key,box,pavingHeights(ground));
  }
  const scene=blindScene(),steps=cityLayout(scene,data,year,walk);
  let step=steps.next();while(!step.done)step=steps.next();
  scene.getEngine().dispose();
  return {sectors,layout:patch?joinLayouts(data,patch.layout,step.value,patch.scope):step.value};
}

/** The finished layout of the city with these places taken from the new one. */
export function joinLayouts(data:WorldData,built:Layout,fresh:Layout,{sectors,areas}:Scope):Layout{
  // A tree is known by its number in one long row of candidates, so the two rows are merged by it.
  const at=new Map([...woodTrees(data,built.trees,1),...woodTrees(data,fresh.trees,1)].map(t=>[t.id,[t.x,t.z] as const]));
  const rows=[built,fresh].flatMap(({trees:t},k)=>t.at.map((id,i)=>({id,kind:t.kind[i],height:t.height[i],fresh:!!k})))
    .filter(t=>inside(areas,...at.get(t.id)!)===t.fresh).sort((a,b)=>a.id-b.id);
  const here=new Set((data.environment?.trees??[]).filter(t=>inside(areas,...t.position)).map(t=>t.id));
  const trees={at:rows.map(t=>t.id),kind:rows.map(t=>t.kind),height:rows.map(t=>t.height),
    withheld:[...built.trees.withheld.filter(id=>!here.has(id)),...fresh.trees.withheld.filter(id=>here.has(id))]};
  if(!sectors.length)return {...built,trees};
  const own=new Set(sectors),moved=(x:number,z:number)=>own.has(sectorKey(x,z)),cars=new Set(fresh.cars.map(c=>c.id));
  return {trees,
    lamps:[...built.lamps.filter(l=>!moved(...l.position)),...fresh.lamps.filter(l=>moved(...l.position))],
    globes:[...built.globes.filter(g=>!moved(g.x,g.z)),...fresh.globes.filter(g=>moved(g.x,g.z))],
    // The number of cars is limited for the city as a whole: none are added, those in the way leave.
    cars:built.cars.filter(c=>!moved(...c.position)||cars.has(c.id))};
}

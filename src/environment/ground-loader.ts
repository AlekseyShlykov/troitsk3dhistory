import type {WorldData,Year} from '../world/types';
import {openLayout,type Layout} from '../world/layout';
import {withTerrainCuts} from '../world/elevation';
import {terrainCutsAt} from '../timeline/environment';
import type {PackedGround} from './packed-ground';
import {openGround,unpack} from './ground-format';

export async function digest(bytes:ArrayBuffer){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}

/** Ground of one year by sectors, and where its trees, lamps and cars stand. */
export interface EraGround {
  /** Sectors that have ground. */
  sectors:Set<string>;
  /** Only known when the build has made it; otherwise the game lays the city out itself. */
  layout?:Layout;
  /** Bytes come at once from memory or later from the network; opening them is a short step of its own. */
  sector(key:string):Promise<()=>PackedGround>;
}
export interface EraFile {year:Year;stamp:string;sectors:string[];layout:string}
/** The data a pack was made from: a page left open must not mix two versions of the city. */
export const groundStamp=(world:string,dem:string,edits:string)=>[world,dem,edits].join('|');

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function gunzip(path:string,tries=3):Promise<ArrayBuffer>{
  for(let attempt=1;;attempt++)try{
    const res=await fetch(import.meta.env.BASE_URL+import.meta.env.VITE_GROUND_PREFIX+path,{signal:AbortSignal.timeout(60000),cache:'force-cache'});
    if(!res.ok||!res.body)throw Error('HTTP '+res.status);
    return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }catch(error){if(attempt>=tries)throw error;await wait(attempt*700);}
}

/** Finished ground comes sector by sector as the walk goes on. An edited map, or a missing or foreign
 * pack, is resolved in the browser instead: slower, but the same city. */
export class GroundLoader{
  private eras=new Map<Year,Promise<EraGround>>();
  private edited=false;
  constructor(private city:Promise<{data:WorldData;stamp:string}>){}
  invalidate(){this.edited=true;this.eras.clear();}
  /** Fetch ahead only what is a short download. */
  prefetch(year:Year){if(!this.edited&&import.meta.env.VITE_GROUND_PREFIX)void this.get(year).catch(()=>{/* asked again when needed */});}
  get(year:Year){
    let era=this.eras.get(year);
    if(!era){
      era=this.published(year).catch(async error=>{
        console.warn('Resolving the ground in the browser',year,error);
        return this.local(year);
      });
      this.eras.set(year,era);era.catch(()=>this.eras.delete(year));
    }
    return era;
  }
  private async published(year:Year):Promise<EraGround>{
    if(this.edited)throw Error('The map was edited');
    if(!import.meta.env.VITE_GROUND_PREFIX||!globalThis.DecompressionStream)throw Error('No finished ground');
    const [bytes,{stamp}]=await Promise.all([gunzip(year+'/plan.bin'),this.city]);
    const file:EraFile=JSON.parse(new TextDecoder().decode(bytes));
    if(file.year!==year||file.stamp!==stamp)throw Error('Ground of another version');
    return {sectors:new Set(file.sectors),layout:openLayout(file.layout),
      sector:async key=>{const raw=new Uint8Array(await gunzip(year+'/'+key.replace(':','_')+'.bin'));return ()=>unpack(raw,year,key);}};
  }
  private async local(year:Year):Promise<EraGround>{
    const [{bakeGround},{data}]=await Promise.all([import('./ground-bake'),this.city]);
    const {sectors}=withTerrainCuts(terrainCutsAt(data,year),()=>bakeGround(data,year));
    return {sectors:new Set(sectors.keys()),sector:async key=>{const {chunks,columns}=sectors.get(key)!;return ()=>openGround(year,key,chunks,columns);}};
  }
}

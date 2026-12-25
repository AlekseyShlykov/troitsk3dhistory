import type {Point,WorldData,Year} from '../world/types';
import {openLayout,type Layout} from '../world/layout';
import {withTerrainCuts} from '../world/elevation';
import {terrainCutsAt} from '../timeline/environment';
import type {PackedGround} from './packed-ground';
import {openGround,unpack} from './ground-format';
import {openHouses,type HousePack} from '../world/house-pack';
import {rectDistance,sectorRect} from './sector';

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
  /** Houses of a part of the city as the build has finished them, if it has. */
  houses?(part:string):Promise<()=>HousePack>|undefined;
}
/** What the build tells about its finished houses. */
export interface HousePlan {year:Year;stamp:string;parts:string[]}
export const fileOf=(part:string)=>part.replace(':','_')+'.bin';
export interface EraFile {year:Year;stamp:string;sectors:string[];layout:string}
/** The data a pack was made from: a page left open must not mix two versions of the city. */
export const groundStamp=(world:string,dem:string,edits:string)=>[world,dem,edits].join('|');

/** The files of the squares near a place, the nearest first. */
export const filesNear=(parts:Iterable<string>,[x,z]:Point,distance:number)=>[...parts].filter(key=>/^-?\d+:-?\d+$/.test(key))
  .map(key=>({key,d:rectDistance(sectorRect(key),x,z)})).filter(p=>p.d<distance).sort((a,b)=>a.d-b.d).map(p=>p.key);

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function gunzip(path:string,tries=3):Promise<ArrayBuffer>{
  for(let attempt=1;;attempt++)try{
    const res=await fetch(import.meta.env.BASE_URL+path,{signal:AbortSignal.timeout(60000),cache:'force-cache'});
    if(!res.ok||!res.body)throw Error('HTTP '+res.status);
    return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }catch(error){if(attempt>=tries)throw error;await wait(attempt*700);}
}

/** Finished ground comes sector by sector as the walk goes on. An edited map, or a missing or foreign
 * pack, is resolved in the browser instead: slower, but the same city. */
export class GroundLoader{
  private eras=new Map<Year,Promise<EraGround>>();
  private edited=false;
  /** Files asked for before anyone needs them, by path. Each is handed out once. */
  private early=new Map<string,Promise<ArrayBuffer>>();
  /** What a year has near the place where the walk is to begin. */
  private first?:{year:Year;at:Point;distance:number};
  private parts=new Map<Year,{folder:string;keys:string[]}[]>();
  constructor(private city:Promise<{data:WorldData;stamp:string}>){}
  invalidate(){this.edited=true;this.eras.clear();this.early.clear();}
  /** Ask for a year and, without waiting for the map of the city, for what stands around the beginning of the walk. */
  begin(year:Year,at:Point,distance:number){this.first={year,at,distance};this.prefetch(year);}
  /** The walk is about to go on here in this year: ask for the nearest squares at once. */
  around(year:Year,at:Point,distance:number){
    if(this.edited)return;
    for(const {folder,keys} of this.parts.get(year)??[])this.fetchEarly(folder,filesNear(keys,at,distance));
  }
  /** The same with time to spare: the browser keeps the files, not the page. Two at a time. */
  async store(year:Year,at:Point,distance:number,signal:AbortSignal){
    if(this.edited||!import.meta.env.VITE_GROUND_PREFIX)return;
    await this.get(year);
    const paths=(this.parts.get(year)??[]).flatMap(({folder,keys})=>filesNear(keys,at,distance).map(key=>folder+fileOf(key)));
    const next=async()=>{for(let path=paths.shift();path&&!signal.aborted;path=paths.shift())
      await (await fetch(import.meta.env.BASE_URL+path,{signal,cache:'force-cache',priority:'low'})).arrayBuffer();};
    await Promise.all([next(),next()]);
  }
  private fetchEarly(folder:string,keys:string[]){
    for(const key of keys){
      const path=folder+fileOf(key);if(this.early.has(path))continue;
      const file=gunzip(path);file.catch(()=>{/* asked again when needed */});this.early.set(path,file);
      // What nobody came for, such as a square passed by, is not kept for long.
      setTimeout(()=>{if(this.early.get(path)===file)this.early.delete(path);},45000);
    }
  }
  private take(path:string){
    const file=this.early.get(path);if(!file)return gunzip(path);
    this.early.delete(path);return file.catch(()=>gunzip(path));
  }
  private has(year:Year,folder:string,keys:string[]){
    this.parts.set(year,[...(this.parts.get(year)??[]).filter(p=>p.folder!==folder),{folder,keys}]);
    if(this.first?.year===year)this.fetchEarly(folder,filesNear(keys,this.first.at,this.first.distance));
  }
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
    const ground=import.meta.env.VITE_GROUND_PREFIX+year+'/';
    const plan=gunzip(ground+'plan.bin').then(bytes=>{const file:EraFile=JSON.parse(new TextDecoder().decode(bytes));this.has(year,ground,file.sectors);return file;});
    const [file,houses,{stamp}]=await Promise.all([plan,this.houses(year),this.city]);
    if(file.year!==year||file.stamp!==stamp)throw Error('Ground of another version');
    return {sectors:new Set(file.sectors),layout:openLayout(file.layout),
      sector:async key=>{const raw=new Uint8Array(await this.take(ground+fileOf(key)));return ()=>unpack(raw,year,key);},houses};
  }
  /** Without this the houses are built in the browser from their descriptions. */
  private async houses(year:Year):Promise<EraGround['houses']>{
    if(!import.meta.env.VITE_HOUSES_PREFIX)return;
    const folder=import.meta.env.VITE_HOUSES_PREFIX+year+'/';
    try{
      const file=gunzip(folder+'plan.bin').then(bytes=>{const plan:HousePlan=JSON.parse(new TextDecoder().decode(bytes));this.has(year,folder,plan.parts);return plan;});
      const [plan,{stamp}]=await Promise.all([file,this.city]),parts=new Set(plan.parts);
      if(plan.year!==year||plan.stamp!==stamp)throw Error('Houses of another version');
      return part=>parts.has(part)?this.take(folder+fileOf(part)).then(raw=>()=>openHouses(new Uint8Array(raw),year,part)):undefined;
    }catch(error){console.warn('Building the houses in the browser',year,error);}
  }
  private async local(year:Year):Promise<EraGround>{
    const [{bakeGround},{data}]=await Promise.all([import('./ground-bake'),this.city]);
    const {sectors}=withTerrainCuts(terrainCutsAt(data,year),()=>bakeGround(data,year));
    return {sectors:new Set(sectors.keys()),sector:async key=>{const {chunks,columns}=sectors.get(key)!;return ()=>openGround(year,key,chunks,columns);}};
  }
}

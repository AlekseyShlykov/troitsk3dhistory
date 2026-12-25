import type {Elevation,Point,WorldData,Year} from '../world/types';
import {openLayout,type Layout} from '../world/layout';
import {nearby,scopeOf,type Scope} from '../editor/edit-scope';
import type {MapEdits} from '../editor/map-edits';
import type {CityPatch,PatchJob} from '../world/patch-city';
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
  layout:Layout;
  /** Bytes come at once from memory or later from the network; opening them is a short step of its own. */
  sector(key:string):Promise<()=>PackedGround>;
  /** Houses of a part of the city as the build has finished them, if it has. */
  houses?(part:string):Promise<()=>HousePack>|undefined;
  /** Places that a draft of the map in this browser has changed. `same`: its ground and trees came out as they were. */
  edited?:Scope&{same:boolean};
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

const wait=(ms:number)=>new Promise<undefined>(resolve=>setTimeout(resolve,ms));
/** The site has been published anew while this page kept its older program. */
export class Outdated extends Error{}
async function gunzip(path:string,tries=3):Promise<ArrayBuffer>{
  for(let attempt=1;;attempt++)try{
    const res=await fetch(import.meta.env.BASE_URL+path,{signal:AbortSignal.timeout(60000),cache:'force-cache'});
    if(res.status===404)throw new Outdated('Вышла новая версия города. Обновите страницу.');
    if(!res.ok||!res.body)throw Error('HTTP '+res.status);
    return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }catch(error){
    if(error instanceof Outdated)throw error;
    if(attempt>=tries)throw Error('Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.',{cause:error});
    await wait(attempt*700);
  }
}
/** Lay out a part of the city beside the page. It takes seconds for a square and minutes for
 * everything: done by the page itself, that would freeze it. */
function calculate(job:PatchJob):Promise<CityPatch>{
  const worker=new Worker(new URL('../world/patch-worker.ts',import.meta.url),{type:'module'});
  return new Promise<CityPatch>((resolve,reject)=>{
    worker.onmessage=({data}:MessageEvent<{patch?:CityPatch;error?:string}>)=>data.patch?resolve(data.patch):reject(Error(data.error));
    worker.onerror=event=>reject(Error(event.message||'The worker did not start'));
    worker.postMessage(job);
  }).finally(()=>worker.terminate());
}
export interface CityFiles {data:WorldData;stamp:string;dem:Elevation;/** Edits shown in this browser. */ mapEdits:MapEdits;/** Those the published city was made with. */ builtEdits:MapEdits}

/** Finished ground comes sector by sector as the walk goes on. Where the map was edited in this
 * browser, only the squares around the edits are laid out anew, by a worker. */
export class GroundLoader{
  private eras=new Map<Year,Promise<EraGround>>();
  /** Years with the places changed in this browser: on their way, and at hand. */
  private drafts=new Map<Year,Promise<EraGround>>();private ready=new Map<Year,EraGround>();
  /** Files asked for before anyone needs them, by path. Each is handed out once. */
  private early=new Map<string,Promise<ArrayBuffer>>();
  /** What a year has near the place where the walk is to begin. */
  private first?:{year:Year;at:Point;distance:number};
  private parts=new Map<Year,{folder:string;keys:string[]}[]>();
  constructor(private city:Promise<CityFiles>,private work=calculate){}
  /** The map was edited: the finished files stay, the changed places are laid out again. */
  invalidate(){this.drafts.clear();this.ready.clear();if(!import.meta.env.VITE_GROUND_PREFIX)this.eras.clear();}
  /** Ask for a year and, without waiting for the map of the city, for what stands around the beginning of the walk. */
  begin(year:Year,at:Point,distance:number){this.first={year,at,distance};this.prefetch(year);}
  /** The walk is about to go on here in this year: ask for the nearest squares at once. */
  around(year:Year,at:Point,distance:number){
    for(const {folder,keys} of this.parts.get(year)??[])this.fetchEarly(folder,filesNear(keys,at,distance));
  }
  /** The same with time to spare: the browser keeps the files, not the page. Two at a time. */
  async store(year:Year,at:Point,distance:number,signal:AbortSignal){
    if(!import.meta.env.VITE_GROUND_PREFIX)return;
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
  prefetch(year:Year){if(import.meta.env.VITE_GROUND_PREFIX)void this.get(year).catch(()=>{/* asked again when needed */});}
  /** A year as far as it is at hand. Nobody waits for a draft of the map: see `complete`. */
  get(year:Year):Promise<EraGround>{
    const ready=this.ready.get(year);if(ready)return Promise.resolve(ready);
    let era=this.eras.get(year);
    if(!era){
      const mine:Promise<EraGround>=era=import.meta.env.VITE_GROUND_PREFIX?this.published(year):this.whole(year);
      this.eras.set(year,era);era.catch(()=>{if(this.eras.get(year)===mine)this.eras.delete(year);});
    }
    return era;
  }
  /** The year with the places changed in this browser, which a worker lays out while the walk goes on. */
  complete(year:Year):Promise<EraGround>{
    let draft=this.drafts.get(year);
    if(!draft){
      const mine:Promise<EraGround>=draft=this.amended(year);this.drafts.set(year,draft);
      draft.then(era=>{if(this.drafts.get(year)===mine)this.ready.set(year,era);},()=>{if(this.drafts.get(year)===mine)this.drafts.delete(year);});
    }
    return draft;
  }
  private async amended(year:Year):Promise<EraGround>{
    const {data,dem,mapEdits,builtEdits}=await this.city,era=await this.get(year),scope=import.meta.env.VITE_GROUND_PREFIX?scopeOf(mapEdits.edits,builtEdits.edits,year):undefined;
    return scope?this.patched(year,era,scope,data,dem):era;
  }
  private async patched(year:Year,era:EraGround,scope:Scope,data:WorldData,dem:Elevation):Promise<EraGround>{
    const {sectors,layout}=await this.work({data:nearby(data,scope.areas),dem,year,patch:{scope,layout:era.layout}}),own=new Map(sectors);
    const {at,kind,height}=layout.trees,was=era.layout.trees;
    const same=!own.size&&at.length===was.at.length&&at.every((id,i)=>id===was.at[i]&&kind[i]===was.kind[i]&&height[i]===was.height[i]);
    return {...era,sectors:new Set([...era.sectors,...own.keys()]),layout,edited:{...scope,same},
      sector:async key=>{const s=own.get(key);return s?()=>openGround(year,key,s.chunks,s.columns):era.sector(key);}};
  }
  private async published(year:Year):Promise<EraGround>{
    if(!globalThis.DecompressionStream)throw Error('Этот браузер не умеет распаковывать город. Обновите браузер.');
    const ground=import.meta.env.VITE_GROUND_PREFIX+year+'/';
    const plan=gunzip(ground+'plan.bin').then(bytes=>{const file:EraFile=JSON.parse(new TextDecoder().decode(bytes));this.has(year,ground,file.sectors);return file;});
    const [file,houses,{stamp}]=await Promise.all([plan,this.houses(year),this.city]);
    if(file.year!==year||file.stamp!==stamp)throw new Outdated('Вышла новая версия города. Обновите страницу.');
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
  /** Only while developing without finished files: everything is laid out here, which takes minutes. */
  private async whole(year:Year):Promise<EraGround>{
    const {data,dem}=await this.city,{sectors,layout}=await this.work({data,dem,year}),all=new Map(sectors);
    return {sectors:new Set(all.keys()),layout,sector:async key=>{const {chunks,columns}=all.get(key)!;return ()=>openGround(year,key,chunks,columns);}};
  }
}

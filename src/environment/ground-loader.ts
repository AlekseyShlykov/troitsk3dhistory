import type {Year} from '../world/types';
import type {PackedGround} from './packed-ground';
import {unpack} from './ground-format';

export async function digest(text:string){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
}

/** Cache at most three compact descriptions, never three live GPU scenes.
 * An edited map or an unsupported, corrupt or missing pack uses the generator. */
export class GroundLoader{
  private loaded=new Map<Year,Promise<PackedGround|undefined>>();
  private disabled=false;
  constructor(private world:string,private dem:string,private edits:string){}
  invalidate(){this.disabled=true;this.loaded.clear();}
  get(year:Year){
    if(this.disabled||!import.meta.env.VITE_GROUND_PREFIX||!globalThis.DecompressionStream)return;
    const cached=this.loaded.get(year);if(cached)return cached;
    // On a slow or metered connection local generation costs less than
    // transferring another 16–22 MB, even for the first visit to an era.
    const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
    if(connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType??''))return;
    const task=this.fetch(year).catch(e=>{
      this.loaded.delete(year);
      console.warn('Using procedural ground',year,e);
      return undefined;
    });
    this.loaded.set(year,task);return task;
  }
  private async fetch(year:Year){
    const res=await fetch(import.meta.env.BASE_URL+import.meta.env.VITE_GROUND_PREFIX+year+'.bin',
      {signal:AbortSignal.timeout(25000),cache:'force-cache'});
    if(!res.ok||!res.body)throw Error('HTTP '+res.status);
    const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return unpack(new Uint8Array(raw),year,this.world,this.dem,this.edits);
  }
}

/** CPU vertex buffers shared across eras. Materials/year are deliberately not
 * keys; footprints, profiles and installed ground datums are supplied by callers.
 * Bounded storage avoids retaining three complete scenes or their GPU textures. */
export interface BuildingGeometry {positions:number[];normals:number[];indices:number[];uvs:number[]}
export class BuildingGeometryCache {
  private entries=new Map<string,{value:BuildingGeometry;bytes:number}>();
  private bytes=0;private hits=0;private misses=0;
  constructor(private limit=48*1024*1024){}
  get(key:string,create:()=>BuildingGeometry){
    const old=this.entries.get(key);
    if(old){this.hits++;this.entries.delete(key);this.entries.set(key,old);return old.value;}
    this.misses++;const value=create(),bytes=Object.values(value).reduce((n,a)=>n+a.length*8,0);
    if(bytes>this.limit)return value;
    while(this.bytes+bytes>this.limit&&this.entries.size){const first=this.entries.keys().next().value!;this.bytes-=this.entries.get(first)!.bytes;this.entries.delete(first);}
    this.entries.set(key,{value,bytes});this.bytes+=bytes;return value;
  }
  stats(){return {entries:this.entries.size,estimatedArrayBytes:this.bytes,hits:this.hits,misses:this.misses,limitBytes:this.limit};}
  clear(){this.entries.clear();this.bytes=0;}
}

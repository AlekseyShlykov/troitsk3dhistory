import type {GroundStrip} from './surfaces';
/** Ground queries touch local triangles rather than scanning the entire city. */
export class GroundIndex {
 private cells=new Map<string,GroundStrip[]>();
 constructor(strips:GroundStrip[],private cell=8){
  for(const s of strips)for(let x=Math.floor(s.bounds[0]/cell);x<=Math.floor(s.bounds[2]/cell);x++)for(let z=Math.floor(s.bounds[1]/cell);z<=Math.floor(s.bounds[3]/cell);z++){
   const key=x+':'+z;if(!this.cells.has(key))this.cells.set(key,[]);this.cells.get(key)!.push(s);
  }
 }
 at(x:number,z:number){return this.cells.get(Math.floor(x/this.cell)+':'+Math.floor(z/this.cell))??[];}
}

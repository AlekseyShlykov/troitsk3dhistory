export type Bounds=[number,number,number,number];
/** Conservative broad phase only; callers retain their exact geometry tests. */
export class SpatialIndex<T> {
 private cells=new Map<string,T[]>();
 constructor(private cell=24){}
 add(value:T,b:Bounds){
  for(let x=Math.floor(b[0]/this.cell);x<=Math.floor(b[2]/this.cell);x++)for(let z=Math.floor(b[1]/this.cell);z<=Math.floor(b[3]/this.cell);z++){
   const key=x+':'+z;let list=this.cells.get(key);if(!list)this.cells.set(key,list=[]);list.push(value);
  }
 }
 /** Everything whose bounds touch the cell of one point, in the order it was added. */
 at(x:number,z:number):readonly T[]{return this.cells.get(Math.floor(x/this.cell)+':'+Math.floor(z/this.cell))??[];}
 query(b:Bounds):Set<T>{
  const result=new Set<T>();
  for(let x=Math.floor(b[0]/this.cell);x<=Math.floor(b[2]/this.cell);x++)for(let z=Math.floor(b[1]/this.cell);z<=Math.floor(b[3]/this.cell);z++)for(const value of this.cells.get(x+':'+z)??[])result.add(value);
  return result;
 }
}

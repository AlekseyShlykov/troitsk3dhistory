/** How far one sees. A walk begins with what stands around it; the haze then moves back as the
 * city behind it is built, and never uncovers a street that is not there yet. */
export class Sight{
  range:number;
  constructor(private near:number,full:number){this.range=Math.min(near,full);}
  /** Start again from near, at a new place or in another year. */
  restart(full:number){this.range=Math.min(this.near,full);}
  /** `ready`: distance to the nearest place still to be built. Returns whether the haze has moved. */
  update(dt:number,ready:number,full:number){
    const free=Math.min(full,Math.max(this.near,ready)),was=this.range;
    this.range=was>full?full:free>was?Math.min(free,was+(free-was)*Math.min(1,dt*2.2)+20*dt):was;
    return this.range!==was;
  }
}

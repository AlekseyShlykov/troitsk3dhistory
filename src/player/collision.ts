import { inPolygon, nearestOnSegment } from '../world/math';
import type { Point } from '../world/types';

export interface Collider { id: string; polygon: Point[]; bottom: number; top: number }
export class CollisionWorld {
  colliders: Collider[]=[];
  bounds: [number,number,number,number]=[-500,-500,500,500];
  areas?:Point[][];
  isFree(p: Point,radius=.32): boolean {
    if(p[0]<this.bounds[0]+radius||p[0]>this.bounds[2]-radius||p[1]<this.bounds[1]+radius||p[1]>this.bounds[3]-radius) return false;
    if(this.areas){
      const covered=(x:number,z:number)=>this.areas!.some(area=>inPolygon([x,z],area));
      if(!covered(...p))return false;
      // Sample the body perimeter against the union, so overlapping research
      // regions have no invisible seams when walking between them.
      for(let i=0;i<8;i++)if(!covered(p[0]+Math.cos(i*Math.PI/4)*radius,p[1]+Math.sin(i*Math.PI/4)*radius))return false;
    }
    return !this.colliders.some(c=>{
      if(inPolygon(p,c.polygon)) return true;
      return c.polygon.some((a,i)=>{
        const q=nearestOnSegment(p,a,c.polygon[(i+1)%c.polygon.length]);
        return Math.hypot(p[0]-q[0],p[1]-q[1])<radius;
      });
    });
  }
  /** Substeps prevent tunneling; independent axes permit sliding around corners. */
  move(from: Point,delta: Point,radius=.32): Point {
    const count=Math.max(1,Math.ceil(Math.hypot(...delta)/.15));
    const p: Point=[...from];
    for(let i=0;i<count;i++) {
      const next: Point=[p[0]+delta[0]/count,p[1]+delta[1]/count];
      if(this.isFree(next,radius)) {p[0]=next[0];p[1]=next[1];}
      else {
        if(this.isFree([next[0],p[1]],radius)) p[0]=next[0];
        if(this.isFree([p[0],next[1]],radius)) p[1]=next[1];
      }
    }
    return p;
  }
  safePosition(p: Point): Point {
    if(this.isFree(p,.5)) return [...p];
    for(let radius=.5;radius<250;radius+=.5) {
      const count=Math.ceil(radius*14);
      for(let i=0;i<count;i++) {
        const a=i/count*Math.PI*2,q: Point=[p[0]+Math.cos(a)*radius,p[1]+Math.sin(a)*radius];
        if(this.isFree(q,.5)) return q;
      }
    }
    throw new Error('No safe position within 250 metres');
  }
  /** Closest segment/polygon intersection including camera body clearance. */
  cameraDistance(start: [number,number,number], end: [number,number,number], radius=.25): number {
    const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
    const length=Math.hypot(dx,dy,dz);
    let nearest=length;
    for(const c of this.colliders) {
      for(let i=0;i<c.polygon.length;i++) {
        const a=c.polygon[i],b=c.polygon[(i+1)%c.polygon.length];
        const sx=b[0]-a[0],sz=b[1]-a[1],den=dx*sz-dz*sx;
        if(Math.abs(den)<1e-8) continue;
        const ax=a[0]-start[0],az=a[1]-start[2];
        const t=(ax*sz-az*sx)/den,u=(ax*dz-az*dx)/den,y=start[1]+dy*t;
        if(t>=0&&t<=1&&u>=0&&u<=1&&y>=c.bottom-radius&&y<=c.top+radius) nearest=Math.min(nearest,Math.max(.25,t*length-radius));
      }
    }
    return nearest;
  }
}

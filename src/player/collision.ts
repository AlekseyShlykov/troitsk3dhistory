import { inPolygon, nearestOnSegment, polygonTester } from '../world/math';
import {SpatialIndex,type Bounds} from '../world/spatial-index';
import type { Point } from '../world/types';

interface RoundOpening {center:Point;axis:Point;y:number;radius:number;halfDepth:number}
export interface Collider { id: string; polygon: Point[]; bottom: number; top: number; opening?:RoundOpening }
/** Whatever collects the solid parts of what is being built. */
export interface Solids { colliders: Collider[] }

function insideOpening(o:RoundOpening,x:number,z:number,r:number,bottom:number,top:number){
  const across=(x-o.center[0])*o.axis[0]+(z-o.center[1])*o.axis[1];
  return Math.hypot(Math.abs(across)+r,Math.max(o.y-bottom,top-o.y))<o.radius;
}

// The opening is convex. Test the camera at both ends of the portion of
// its ray within the wall thickness, including when it starts inside.
function throughOpening(o:RoundOpening,[x,y,z]:[number,number,number],dx:number,dy:number,dz:number,r:number){
  const start=(z-o.center[1])*o.axis[0]-(x-o.center[0])*o.axis[1];
  const delta=dz*o.axis[0]-dx*o.axis[1],half=o.halfDepth+r;
  const fits=(t:number)=>insideOpening(o,x+dx*t,z+dz*t,r,y+dy*t-r,y+dy*t+r);
  if(Math.abs(delta)<1e-8)return Math.abs(start)<=half&&fits(0)&&fits(1);
  const a=(-half-start)/delta,b=(half-start)/delta;
  return fits(Math.max(0,Math.min(a,b)))&&fits(Math.min(1,Math.max(a,b)));
}
/** Colliders of one part of the city. The list may still grow while that part is being built. */
class Group {
  private index=new SpatialIndex<Collider>();private count=0;private box:Bounds=[Infinity,Infinity,-Infinity,-Infinity];
  constructor(readonly colliders:Collider[]){}
  current(list:Collider[]){return this.colliders===list&&this.count<=list.length;}
  find([x0,z0,x1,z1]:Bounds,found:Collider[]){
    const b=this.box;
    for(;this.count<this.colliders.length;this.count++){
      const c=this.colliders[this.count];let a0=Infinity,b0=Infinity,a1=-Infinity,b1=-Infinity;
      for(const [x,z] of c.polygon){a0=Math.min(a0,x);b0=Math.min(b0,z);a1=Math.max(a1,x);b1=Math.max(b1,z);}
      this.index.add(c,[a0,b0,a1,b1]);
      b[0]=Math.min(b[0],a0);b[1]=Math.min(b[1],b0);b[2]=Math.max(b[2],a1);b[3]=Math.max(b[3],b1);
    }
    if(x0>b[2]||x1<b[0]||z0>b[3]||z1<b[1])return;
    for(const c of this.index.query([x0,z0,x1,z1]))found.push(c);
  }
}
export class CollisionWorld {
  colliders: Collider[]=[];
  bounds: [number,number,number,number]=[-500,-500,500,500];
  areas?:Point[][];
  private areaTestsFor?:Point[][];private areaTests:{box:number[];inside:(p:Point)=>boolean}[]=[];
  private own?:Group;private parts=new Map<string,Group>();
  readonly metrics={queries:0,candidates:0};
  invalidate(){this.own=undefined;}
  /** A sector brings its walls when it is built and takes them along when it is left behind. */
  add(key:string,colliders:Collider[]){this.parts.set(key,new Group(colliders));}
  remove(key:string){this.parts.delete(key);}
  all():Collider[]{return [this.colliders,...[...this.parts.values()].map(p=>p.colliders)].flat();}
  private nearby(bounds:Bounds){
    if(!this.own?.current(this.colliders))this.own=new Group(this.colliders);
    const candidates:Collider[]=[];
    this.own.find(bounds,candidates);
    for(const part of this.parts.values())part.find(bounds,candidates);
    this.metrics.queries++;this.metrics.candidates+=candidates.length;return candidates;
  }
  isFree(p: Point,radius=.32,bottom=-Infinity,top=Infinity): boolean {
    if(p[0]<this.bounds[0]+radius||p[0]>this.bounds[2]-radius||p[1]<this.bounds[1]+radius||p[1]>this.bounds[3]-radius) return false;
    if(this.areas){
      if(this.areaTestsFor!==this.areas){
        this.areaTestsFor=this.areas;
        this.areaTests=this.areas.map(a=>({box:[Math.min(...a.map(v=>v[0])),Math.min(...a.map(v=>v[1])),Math.max(...a.map(v=>v[0])),Math.max(...a.map(v=>v[1]))],inside:polygonTester(a)}));
      }
      const covered=(x:number,z:number)=>this.areaTests.some(({box:b,inside})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inside([x,z]));
      if(!covered(...p))return false;
      // Sample the body perimeter against the union, so overlapping research
      // regions have no invisible seams when walking between them.
      for(let i=0;i<8;i++)if(!covered(p[0]+Math.cos(i*Math.PI/4)*radius,p[1]+Math.sin(i*Math.PI/4)*radius))return false;
    }
    return !this.nearby([p[0]-radius,p[1]-radius,p[0]+radius,p[1]+radius]).some(c=>{
      if(c.top<bottom||c.bottom>top)return false;
      if(c.opening&&insideOpening(c.opening,...p,radius,bottom,top))return false;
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
  /** Swept three-dimensional movement: roofs stay solid, air above them is free. */
  moveAir(from:[number,number,number],delta:[number,number,number],radius=.9,height=1.6){
    const p:[number,number,number]=[...from],count=Math.max(1,Math.ceil(Math.hypot(...delta)/.2));
    for(let i=0;i<count;i++){
      const next=p.map((v,k)=>v+delta[k]/count) as [number,number,number];
      if(this.isFree([next[0],next[2]],radius,next[1],next[1]+height)){p.splice(0,3,...next);continue;}
      for(const k of [1,0,2]){const q:[number,number,number]=[...p];q[k]=next[k];if(this.isFree([q[0],q[2]],radius,q[1],q[1]+height))p[k]=q[k];}
    }
    return p;
  }
  /** Closest segment/polygon intersection including camera body clearance. */
  cameraDistance(start: [number,number,number], end: [number,number,number], radius=.25): number {
    const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
    const length=Math.hypot(dx,dy,dz);
    let nearest=length;
    for(const c of this.nearby([Math.min(start[0],end[0])-radius,Math.min(start[2],end[2])-radius,Math.max(start[0],end[0])+radius,Math.max(start[2],end[2])+radius])) {
      if(c.opening&&throughOpening(c.opening,start,dx,dy,dz,radius))continue;
      // A flying camera can enter a roof without crossing a footprint edge.
      // Test both horizontal caps as well as the existing vertical walls.
      if(Math.abs(dy)>1e-8)for(const y of [c.bottom-radius,c.top+radius]){
        const t=(y-start[1])/dy;
        if(t>=0&&t<=1){
          const point:Point=[start[0]+dx*t,start[2]+dz*t];
          const hits=inPolygon(point,c.polygon)||c.polygon.some((a,i)=>{const q=nearestOnSegment(point,a,c.polygon[(i+1)%c.polygon.length]);return Math.hypot(point[0]-q[0],point[1]-q[1])<radius;});
          if(hits)nearest=Math.min(nearest,Math.max(.25,t*length));
        }
      }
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

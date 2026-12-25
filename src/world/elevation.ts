import type { Elevation, Point, TerrainCut } from './types';

let field:Elevation|undefined;
export function installElevation(value:Elevation) {
  if(value.heights.length!==value.columns*value.rows||value.step<=0||!value.heights.every(Number.isFinite))throw new Error('Invalid elevation grid');
  field=value;
}
/** Sample the same two triangles rendered by the ground mesh, avoiding floating feet. */
export function sampleElevation(grid:Elevation,x:number,z:number):number {
  const u=Math.max(0,Math.min(grid.columns-1,(x-grid.x0)/grid.step));
  const v=Math.max(0,Math.min(grid.rows-1,(z-grid.z0)/grid.step));
  const i=Math.min(grid.columns-2,Math.floor(u)),j=Math.min(grid.rows-2,Math.floor(v)),a=u-i,b=v-j;
  const at=(dx:number,dz:number)=>grid.heights[(j+dz)*grid.columns+i+dx];
  // Ground indices use SW–NE diagonal, with one triangle on either side.
  return a+b<=1?at(0,0)+(at(1,0)-at(0,0))*a+(at(0,1)-at(0,0))*b
    :at(1,1)+(at(0,1)-at(1,1))*(1-a)+(at(1,0)-at(1,1))*(1-b);
}
export const elevation=()=>field;
export const absoluteHeight=(x:number,z:number)=>field?sampleElevation(field,x,z):0;
/** Original conditioned DEM, ignoring local cuts (used for building bases). */
export const uncutGroundHeight=(x:number,z:number)=>field?sampleElevation(field,x,z)-field.reference:0;

type PreparedCut={cut:TerrainCut;box:[number,number,number,number];corridors:{seg:{a:Point;b:Point;len:number;d0:number;d1:number;s0:number}[];halfWidth:number;blend:number;hard:{side:number;start:number;end:number;fade?:number}[]}[]};
let cuts:PreparedCut[]=[];
// Local copy avoids an import cycle with math.ts (which re-exports ground height).
function inside(p:Point,ring:Point[]){let r=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;}
/** Install the period's evidenced cuts; an empty list restores the plain DEM. */
export function installTerrainCuts(list:TerrainCut[]){
  cuts=list.map(cut=>{
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    const corridors=cut.corridors.map(c=>{
      if(c.points.length!==c.depths.length||c.points.length<2)throw new Error('Invalid terrain cut corridor: '+cut.id);
      const seg=[];let s=0;
      for(let i=1;i<c.points.length;i++){const a=c.points[i-1],b=c.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push({a,b,len,d0:c.depths[i-1],d1:c.depths[i],s0:s});s+=len;}
      const r=c.halfWidth+c.blend;for(const p of c.points){x0=Math.min(x0,p[0]-r);z0=Math.min(z0,p[1]-r);x1=Math.max(x1,p[0]+r);z1=Math.max(z1,p[1]+r);}
      return {seg,halfWidth:c.halfWidth,blend:c.blend,hard:c.hard??[]};
    });
    return {cut,box:[x0,z0,x1,z1] as [number,number,number,number],corridors};
  });
}
/** Look at the ground of another year for a moment; the year on display keeps its own cuts. */
export function withTerrainCuts<T>(list:TerrainCut[],look:()=>T):T{
  const shown=cuts;
  try{installTerrainCuts(list);return look();}finally{cuts=shown;}
}
export const terrainCutBounds=()=>cuts.map(c=>c.box);
/** Hard boundaries behind retaining walls cannot be interpolated across. */
export const terrainCutExclusions=()=>cuts.flatMap(c=>c.cut.exclusions??[]);
/** Signed depth (negative for raised ground) removed from the DEM at a point by installed cuts. */
export function cutDepth(x:number,z:number):number{
  let depth=0,raise=0;
  for(const c of cuts){
    const [x0,z0,x1,z1]=c.box;if(x<x0||x>x1||z<z0||z>z1)continue;
    let local=0;
    for(const k of c.corridors)for(const g of k.seg){
      const dx=g.b[0]-g.a[0],dz=g.b[1]-g.a[1],t=Math.max(0,Math.min(1,((x-g.a[0])*dx+(z-g.a[1])*dz)/(g.len*g.len||1)));
      const px=x-g.a[0]-dx*t,pz=z-g.a[1]-dz*t,apart=px*px+pz*pz,reach=k.halfWidth+k.blend;
      if(apart>reach*reach)continue;
      const lateral=Math.sqrt(apart);
      // Side: +1 = left of travel direction.
      const side=dx*(z-g.a[1])-dz*(x-g.a[0])>0?1:-1,arc=g.s0+t*g.len;
      // Hardness 1 behind a retaining wall; it fades out past the wall end so
      // the outside ground slopes down instead of stepping at the pier.
      let hard=0;for(const h of k.hard)if(h.side===side){const f=h.fade??0,out=arc<h.start?h.start-arc:arc>h.end?arc-h.end:0;hard=Math.max(hard,out===0?1:f>0?Math.max(0,1-out/f):0);}
      let w=1;
      if(lateral>k.halfWidth){if(hard>=1||k.blend<=0)continue;const u=(lateral-k.halfWidth)/k.blend;w=(1-u*u*(3-2*u))*(1-hard);}
      local=Math.max(local,(g.d0+(g.d1-g.d0)*t)*w);
    }
    if(local>0&&c.cut.exclusions?.some(e=>inside([x,z],e)))local=0;
    if(c.cut.raise)raise=Math.max(raise,local);
    else depth=Math.max(depth,local);
  }
  return depth-raise;
}
export const groundHeight=(x:number,z:number)=>uncutGroundHeight(x,z)-(cuts.length?cutDepth(x,z):0);

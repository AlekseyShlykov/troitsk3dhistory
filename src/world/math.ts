import type { Point, Land } from './types';
import { groundHeight, uncutGroundHeight } from './elevation';

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const damp = (a: number, b: number, rate: number, dt: number) => a + (b-a) * (1-Math.exp(-rate*dt));
export const angleDifference = (from: number, to: number) => Math.atan2(Math.sin(to-from), Math.cos(to-from));
export function seeded(seed: number): () => number {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function hash(s: string): number {
  let h=2166136261; for (const c of s) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0;
}
export function geoToLocal(lon: number, lat: number, origin: {lon: number; lat: number}): Point {
  const r=6378137, rad=Math.PI/180;
  return [(lon-origin.lon)*rad*r*Math.cos(origin.lat*rad), (lat-origin.lat)*rad*r];
}
export function localToGeo(x: number, z: number, origin: {lon: number; lat: number}): Point {
  const r=6378137, rad=Math.PI/180;
  return [origin.lon + x/(rad*r*Math.cos(origin.lat*rad)), origin.lat+z/(rad*r)];
}
export function nearestOnSegment(p: Point, a: Point, b: Point): Point {
  const dx=b[0]-a[0], dz=b[1]-a[1];
  const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return [a[0]+dx*t,a[1]+dz*t];
}
export function inPolygon(p: Point, polygon: Point[]): boolean {
  let inside=false;
  for(let i=0,j=polygon.length-1; i<polygon.length; j=i++) {
    const [xi,zi]=polygon[i], [xj,zj]=polygon[j];
    if ((zi>p[1])!==(zj>p[1]) && p[0]<(xj-xi)*(p[1]-zi)/(zj-zi)+xi) inside=!inside;
  }
  return inside;
}
/** The same test as inPolygon for a ring that is asked many times: only the edges
 * that cross the band of the point are looked at. */
export function polygonTester(polygon:Point[],band=16):(p:Point)=>boolean {
  if(polygon.length<24)return p=>inPolygon(p,polygon);
  const bands=new Map<number,number[]>();
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const zi=polygon[i][1],zj=polygon[j][1];
    if(zi===zj)continue;
    for(let k=Math.floor(Math.min(zi,zj)/band);k<=Math.floor(Math.max(zi,zj)/band);k++){
      let list=bands.get(k);if(!list)bands.set(k,list=[]);list.push(i,j);
    }
  }
  return p=>{
    const list=bands.get(Math.floor(p[1]/band));if(!list)return false;
    let inside=false;
    for(let n=0;n<list.length;n+=2) {
      const [xi,zi]=polygon[list[n]],[xj,zj]=polygon[list[n+1]];
      if((zi>p[1])!==(zj>p[1])&&p[0]<(xj-xi)*(p[1]-zi)/(zj-zi)+xi)inside=!inside;
    }
    return inside;
  };
}
export const inLand=(p:Point,land:Pick<Land,'points'|'holes'>)=>inPolygon(p,land.points)&&!land.holes?.some(ring=>inPolygon(p,ring));
/** Winding, unlike a centroid test, also works on concave building wings. */
export function outwardNormal(points:Point[],edge:number):Point {
  const a=points[edge],b=points[(edge+1)%points.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)||1;
  const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  return area>0?[dz/length,-dx/length]:[-dz/length,dx/length];
}
export const center = (points: Point[]): Point => {
  const p=points.length>1 && points[0][0]===points.at(-1)![0] && points[0][1]===points.at(-1)![1] ? points.slice(0,-1) : points;
  return [p.reduce((a,b)=>a+b[0],0)/p.length, p.reduce((a,b)=>a+b[1],0)/p.length];
};
/** Real georeferenced DEM, relative to the shared origin's orthometric height. */
export const terrainHeight = groundHeight;
export const originalTerrainHeight = uncutGroundHeight;

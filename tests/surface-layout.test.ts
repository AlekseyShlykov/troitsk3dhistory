import {describe,it,expect} from 'vitest';
import {resolveSurfaces,SurfaceMask,subtractSurface} from '../src/environment/surface-layout';
import {stripQuads,stripHeight,type GroundStrip} from '../src/environment/surfaces';
import {installElevation} from '../src/world/elevation';
import type {Point} from '../src/world/types';
import {WalkGround} from '../src/world/walk-ground';
import {fieldGround} from '../src/environment/public-spaces';
import {inPolygon,terrainHeight} from '../src/world/math';
const flat={source:'test',url:'',sourceResolutionMetres:10,verticalDatum:'test',x0:-30,z0:-30,step:10,columns:7,rows:7,reference:0,min:0,max:0,heights:Array(49).fill(0)};
installElevation(flat);
const contains=(q:GroundStrip,p:Point)=>stripHeight(q,...p)!==null;
describe('one physical surface at road intersections',()=>{
 it('grounds on the visible road after underlying grass has been cut away',()=>{
  const walk=new WalkGround();
  walk.deck('road',[{points:[[-2,-2],[2,-2],[-2,2],[2,2]],heights:[-.4,-.4,-.4,-.4],bounds:[-2,-2,2,2]}]);
  expect(walk.at(0,0)).toBeCloseTo(-.4,6);expect(walk.at(8,8)).toBeCloseTo(0,6);
  walk.undeck('road');expect(walk.at(0,0)).toBeCloseTo(0,6);
 });
 it('lays a ploughed field exactly on the relief, up to a concave outline',()=>{
  installElevation({...flat,heights:Array.from({length:49},(_,i)=>Math.sin(i*1.7)*2)});
  const outline:Point[]=[[-24,-22],[21,-17],[3,2],[23,24],[-19,17]],field=fieldGround(outline,.01);
  const shoelace=(p:Point[])=>Math.abs(p.reduce((n,a,i)=>{const b=p[(i+1)%p.length];return n+a[0]*b[1]-b[0]*a[1];},0))/2;
  expect(field.reduce((n,q)=>n+shoelace(q.points.slice(0,3)),0)).toBeCloseTo(shoelace(outline),0);
  for(let x=-28.3;x<29;x+=1.7)for(let z=-28.1;z<29;z+=1.9){
   const heights=field.map(q=>stripHeight(q,x,z)).filter((h):h is number=>h!==null);
   if(inPolygon([x,z],outline))expect(heights[0]).toBeCloseTo(terrainHeight(x,z)+.01,6);
   else expect(heights.length).toBe(0);
  }
  installElevation(flat);
 });
 it('removes overlaps and grass under every route without erasing junctions',()=>{
  const roads=[{id:'car',quads:stripQuads([[-12,0],[12,0]],5,.035),material:'asphalt',priority:20},{id:'walk',quads:stripQuads([[0,-12],[0,12]],2,.15),material:'walk',priority:50},{id:'grass-apron',quads:stripQuads([[-12,0],[12,0]],12,.01),material:'grass',priority:0}];
  const resolved=resolveSurfaces(roads);
  const area=(q:GroundStrip)=>{const p=[q.points[0],q.points[1],q.points[3],q.points[2]];return Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%4];return s+a[0]*b[1]-b[0]*a[1];},0))/2;};
  expect(resolved.layers.reduce((s,l)=>s+l.quads.reduce((a,q)=>a+area(q),0),0)).toBeCloseTo(312,5);
  for(let x=-10.17;x<11;x+=.41)for(let z=-10.13;z<11;z+=.43){const p:Point=[x,z],original=roads.flatMap(l=>l.quads.filter(q=>contains(q,p))),visible=resolved.layers.flatMap(l=>l.quads.filter(q=>contains(q,p)).map(q=>({q,material:l.material})));
   expect(new Set(visible.map(v=>v.material)).size,`coverage at${p}`).toBe(original.length?1:0);
   if(Math.abs(x)<1&&Math.abs(z)<10)expect(visible[0].material).toBe('walk');
   if(Math.abs(x)>1.05&&Math.abs(z)<2.4)expect(visible[0].material).toBe('asphalt');
  }
 });
 it('retains a sloping surface diagonal and cuts a clean hole in the terrain',()=>{
  const q:GroundStrip={points:[[-5,-5],[5,-5],[-5,5],[5,5]],heights:[0,1,2,4],bounds:[-5,-5,5,5]},mask=new SurfaceMask();mask.add({points:[[-1,-8],[1,-8],[-1,8],[1,8]],heights:[0,0,0,0],bounds:[-1,-8,1,8]});
  const out=mask.cut(q);expect(out.length).toBeGreaterThan(1);
  for(let x=-4.8;x<5;x+=.37)for(let z=-4.9;z<5;z+=.39){const pieces=out.filter(t=>contains(t,[x,z]));expect(pieces.length>0).toBe(Math.abs(x)>=1);if(pieces.length)expect(stripHeight(pieces[0],x,z)).toBeCloseTo(stripHeight(q,x,z)!,6);}
 });
 it('does not remove adjacent polygons that share only an edge',()=>{
  const a:Point[]=[[0,0],[2,0],[2,2],[0,2]],b:Point[]=[[2,0],[4,0],[4,2],[2,2]];
  const out=subtractSurface(a,b);const area=(p:Point[])=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;expect(out.reduce((s,p)=>s+area(p),0)).toBeCloseTo(4);
 });
 it('retains disjoint diagonal strips without fragmenting their overlapping bounding boxes',()=>{
  const mask=new SurfaceMask(),q=stripQuads([[0,0],[20,20]],1,.12,0,undefined,100)[0];
  mask.add(stripQuads([[0,0],[20,20]],1,.17,3,undefined,100)[0]);
  const out=mask.cut(q);expect(out).toHaveLength(1);expect(out[0]).toBe(q);
 });
 it('preserves coverage and sloping heights through oblique convex crossings',()=>{
  for(const angle of [.07,.43,.91,1.53,2.4,3.8]){
   const q=stripQuads([[-10,-2],[10,2]],6,.14,0,undefined,100)[0];q.heights=[0,1,2,4];
   const mask=new SurfaceMask(),clip=stripQuads([[-12*Math.cos(angle),-12*Math.sin(angle)],[12*Math.cos(angle),12*Math.sin(angle)]],.6,.2,0,undefined,100)[0];mask.add(clip);const out=mask.cut(q);
   for(let x=-8.17;x<8;x+=.71)for(let z=-4.13;z<4;z+=.67){
    const height=stripHeight(q,x,z),pieces=out.filter(t=>contains(t,[x,z]));
    expect(pieces.length>0,`${angle}:${x},${z}`).toBe(height!==null&&!contains(clip,[x,z]));
    if(pieces.length)expect(stripHeight(pieces[0],x,z)).toBeCloseTo(height!,6);
   }
  }
 });
 it('lowers a raised approach and its kerbs flush with a drive without a terminal step',()=>{
  const points:Point[]=[[0,0],[8,0]],terminal={endLift:.035,length:2};
  const path=stripQuads(points,2,.14,0,terminal),kerb=stripQuads(points,.14,.16,1.07,terminal);
  const at=(quads:GroundStrip[],x:number,z:number)=>quads.map(q=>stripHeight(q,x,z)).find(h=>h!==null)!;
  expect(at(path,5,0)).toBeCloseTo(.14,6);
  expect(at(path,6,0)).toBeCloseTo(.14,6);
  expect(at(path,7,0)).toBeCloseTo(.0875,6);
  expect(at(path,8,0)).toBeCloseTo(.035,6);
  expect(at(kerb,8,1.07)).toBeCloseTo(.035,6);
 });
});

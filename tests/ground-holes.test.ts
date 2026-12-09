import {describe,it,expect} from 'vitest';
import {installElevation} from '../src/world/elevation';
import {resolveSurfaces} from '../src/environment/surface-layout';
import {stripQuads,stripHeight,type GroundStrip} from '../src/environment/surfaces';
import type {Point} from '../src/world/types';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Ray} from '@babylonjs/core/Culling/ray.core';
import {surfaceMesh} from '../src/environment/generator';
const flat={source:'test',url:'',sourceResolutionMetres:10,verticalDatum:'test',x0:-30,z0:-30,step:10,columns:7,rows:7,reference:0,min:0,max:0,heights:Array(49).fill(0)};
installElevation(flat);
const contains=(q:GroundStrip,p:Point)=>stripHeight(q,...p)!==null;
// Owner bug 2026-12-09: white "wedges" on lawns were holes to the sky. A verge
// band folded at a tight bend is a non-convex quad; using it as a convex mask
// removed grass that nothing else covered.
describe('no holes where a folded band masks the lawn',()=>{
 it('a slanted view cannot pass under the higher of two adjacent lawn bands',()=>{
  // The actual cause of the white wedges: verge (raised) and blend bands meet at
  // different heights with nothing below the seam; sealed rims reach below the DEM.
  const engine=new NullEngine(),scene=new Scene(engine),mat=new StandardMaterial('grass',scene);
  const low=stripQuads([[-4,0],[0,0]],4,.05,0,undefined,10),high=stripQuads([[0,0],[4,0]],4,.2,0,undefined,10);
  const ray=new Ray(new Vector3(-3,.1,0),new Vector3(1,0,0),6);
  const open=[surfaceMesh(scene,'low',low,mat),surfaceMesh(scene,'high',high,mat)];
  expect(ray.intersectsMeshes(open)).toHaveLength(0);open.forEach(m=>m.dispose());
  const sealed=[surfaceMesh(scene,'low',low,mat,true,-.03),surfaceMesh(scene,'high',high,mat,true,-.03)];
  const hits=ray.intersectsMeshes(sealed);expect(hits.length).toBeGreaterThan(0);expect(hits[0].pickedPoint!.x).toBeCloseTo(0);
  scene.dispose();engine.dispose();
 });
 it('every point is covered by exactly one visible surface',()=>{
  const folded:GroundStrip={points:[[-4,-3],[3,3],[-3,3],[4,-3]],heights:[.15,.15,.15,.15],bounds:[-4,-3,4,3]};
  const grass=stripQuads([[-8,0],[8,0]],12,0,0,undefined,100);
  const result=resolveSurfaces([{id:'edge',quads:[folded],material:'edge',priority:20},{id:'grass',quads:grass,material:'grass',priority:0}]);
  for(let x=-7.83;x<8;x+=.31)for(let z=-5.87;z<6;z+=.29){
   const visible=new Set(result.layers.filter(l=>l.quads.some(q=>contains(q,[x,z]))).map(l=>l.material));
   expect([...visible],`${x},${z}`).toEqual([contains(folded,[x,z])?'edge':'grass']);
  }
 });
});

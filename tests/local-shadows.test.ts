import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import {LocalShadows} from '../src/environment/local-shadows';
describe('local static shadow cache',()=>{
 for(const dynamic of [false,true])it(dynamic?'retains animated actor shadows in high quality':'reuses static shadows until the player changes cells',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),near=MeshBuilder.CreateBox('near',{},scene),far=MeshBuilder.CreateBox('far',{},scene),actor=MeshBuilder.CreateBox('actor',{},scene);far.position.x=1000;near.freezeWorldMatrix();far.freezeWorldMatrix();
  let refreshes=0;const map={refreshRate:1,renderList:[] as AbstractMesh[],resetRefreshCounter:()=>refreshes++},shadow={getShadowMap:()=>map} as unknown as ShadowGenerator,sun={position:Vector3.Zero()} as DirectionalLight;
  const city={version:1,castersNear:()=>[near,far]},local=new LocalShadows(shadow,sun,city,[actor],dynamic);
  local.update(new Vector3(0,0,0));expect(map.renderList.includes(near)).toBe(true);expect(map.renderList.includes(far)).toBe(false);expect(map.renderList.includes(actor)).toBe(dynamic);
  local.update(new Vector3(2,80,2));expect(refreshes).toBe(1);expect(map.refreshRate).toBe(dynamic?2:0);expect(sun.position.y).toBe(dynamic?180:100);
  local.update(new Vector3(32,0,0));expect(refreshes).toBe(2);
  // A sector that arrives out of sight costs nothing; one that arrives beside the walker is drawn at once.
  city.version++;local.update(new Vector3(32,0,0));expect(refreshes).toBe(2);
  const porch=MeshBuilder.CreateBox('porch',{},scene);porch.position.x=30;porch.freezeWorldMatrix();city.castersNear=()=>[near,far,porch];city.version++;
  local.update(new Vector3(32,0,0));expect(refreshes).toBe(3);expect(map.renderList.includes(porch)).toBe(true);scene.dispose();engine.dispose();
 });
});

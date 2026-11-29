import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import raw from '../public/data/world.json';
import {church} from '../src/buildings/generator';
import {stageAt} from '../src/timeline/snapshot';
import type {WorldData} from '../src/world/types';
const data=raw as unknown as WorldData,b=data.buildings.find(b=>b.osmId===503221002)!;
describe('primary church levels and total silhouette height',()=>{
 it('distinguishes the two liturgical levels from an apartment floor fallback',()=>{
  expect(b.floors.value).toBe(2);expect(b.floors.confidence).toBe('verified');
  expect(b.floors.note).toContain('upper/lower');
  expect(b.height.value).toBe(30);expect(b.height.confidence).toBe('inferred');
  expect(b.height.note).toContain('pre-project');
  for(const year of [1985,2005] as const)expect(stageAt(b,year)).toBe('absent');
 });
 it('joins the drum and dome to the same roof datum and reaches the data height at the cross',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[];
  try{
   const wall=new StandardMaterial('white',scene),roof=new StandardMaterial('roof',scene);
   church(scene,b,wall,roof,meshes);
   for(const m of meshes)m.computeWorldMatrix(true);
   const top=meshes.find(m=>m.name==='cross-stem')!.getBoundingInfo().boundingBox.maximumWorld.y;
   const body=meshes.find(m=>m.name===b.id)!,positions=body.getVerticesData('position')!;
   const bodyTop=Math.max(...positions.filter((_,i)=>i%3===1)),base=bodyTop-10*b.height.value/28.6;
   expect(top-base).toBeCloseTo(b.height.value,4);
   const drum=meshes.find(m=>m.name==='church-drum')!,dome=meshes.find(m=>m.name==='church-dome')!;
   expect(drum.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(bodyTop,4);
   expect(dome.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(drum.getBoundingInfo().boundingBox.maximumWorld.y,4);
   const domeMaterial=dome.material as StandardMaterial;
   expect(domeMaterial.name).not.toBe('church-cross-metal');
   expect(domeMaterial.diffuseColor.r).toBeLessThan(.4);
  }finally{scene.dispose();engine.dispose();}
 });
});

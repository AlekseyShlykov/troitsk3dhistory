import {describe,it,expect,vi} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Logger} from '@babylonjs/core/Misc/logger';
import raw from '../public/data/world.json';
import type {Building} from '../src/world/types';
import {footprintMesh} from '../src/buildings/generator';

const prototype=raw.buildings[0] as unknown as Building;
describe('facades with separately finished walls',()=>{
 for(const edges of [[0,1,2,3],[0,2]])it('preserves visible walls without an empty buffer: '+edges.join(','),()=>{
  const engine=new NullEngine(),scene=new Scene(engine),warn=vi.spyOn(Logger,'Warn');
  try{
   const b:Building={...prototype,id:'finished-test',footprint:[[0,0],[20,0],[20,10],[0,10]],floors:{value:3,confidence:'inferred',evidence:[]},height:{value:9,confidence:'inferred',evidence:[]},verticalProfile:undefined,civic:undefined,facadeWindows:undefined,panelDetail:undefined,wallFinishes:{value:[{from:2025,edges,finish:'paint',color:'#deded5'}],confidence:'inferred',evidence:[]}};
   const mat=new StandardMaterial('wall-paint-#deded5',scene),roof=new StandardMaterial('roof',scene);
   const result=footprintMesh(scene,b,mat,roof);
   expect(result.meshes[0].id).toBe(b.id);
   expect(result.meshes[0].metadata.buildingId).toBe(b.id);
   expect(result.meshes[0].getTotalVertices()>0).toBe(edges.length<4);
   const faces=result.walls.flatMap(m=>Array.from(m.getVerticesData('position')??[]));
   expect(Math.min(...faces.filter((_,i)=>i%3===0))).toBe(0);
   expect(Math.max(...faces.filter((_,i)=>i%3===0))).toBe(20);
   expect(Math.min(...faces.filter((_,i)=>i%3===2))).toBe(0);
   expect(Math.max(...faces.filter((_,i)=>i%3===2))).toBe(10);
   expect(result.meshes[1].getTotalIndices()).toBe(6);
   expect(warn.mock.calls.flat().some(message=>String(message).includes('empty array'))).toBe(false);
  }finally{warn.mockRestore();scene.dispose();engine.dispose();}
 });
});

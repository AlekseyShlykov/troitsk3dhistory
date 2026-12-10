import {it,expect} from 'vitest';
import {entranceAprons} from '../src/buildings/entrance';
import {installElevation} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {stripHeight,stripQuads} from '../src/environment/surfaces';
import {resolveSurfaces} from '../src/environment/surface-layout';
import type {Building,Entrance} from '../src/world/types';

it('keeps a porch approach visible and walkable on a sloping lawn',()=>{
 installElevation({source:'test',url:'',sourceResolutionMetres:1,verticalDatum:'test',x0:-10,z0:-10,step:10,columns:3,rows:3,reference:0,min:-3,max:3,heights:[-3,-2,-1,-1,0,1,1,2,3]});
 const b={id:'slope',footprint:[[-3,-3],[3,-3],[3,0],[-3,0]]} as Building;
 const entry:Entrance={position:[0,0],normal:[0,1],side:'front',label:'1'};
 const aprons=entranceAprons(b,entry,2025);
 const layers=resolveSurfaces([{id:'apron',quads:aprons,material:'paving',priority:42},{id:'lawn',quads:stripQuads([[-5,2],[5,2]],6,0),material:'grass',priority:0}]).layers;
 for(const x of [-1,0,1])for(const z of [1.2,1.7,2.2]){
  const visible=layers.filter(l=>l.quads.some(q=>stripHeight(q,x,z)!==null));
  expect(visible.map(l=>l.material)).toEqual(['paving']);
  const height=visible[0].quads.map(q=>stripHeight(q,x,z)).find(h=>h!==null)!;
  expect(height).toBeCloseTo(terrainHeight(x,z)+.05,6);
 }
});

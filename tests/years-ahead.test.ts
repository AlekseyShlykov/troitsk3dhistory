import {expect,it} from 'vitest';
import {YearsAhead} from '../src/environment/years-ahead';
import {soften} from '../src/environment/soft-shadows';
import {shadowsFragmentFunctions} from '@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions';
import type {Point,Year} from '../src/world/types';

const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
it('fetches the other years of a place where the walker rests, once',async()=>{
  const asked:[Year,Point,number][]=[];
  const ahead=new YearsAhead({store:async(year:Year,at:Point,distance:number)=>{asked.push([year,at,distance]);}},300,()=>false);
  ahead.consider(2025,[0,0],true,1000);ahead.consider(2025,[0,0],false,2000);ahead.consider(2025,[0,0],false,4000);await settle();
  expect(asked).toEqual([]);
  ahead.consider(2025,[0,0],false,5200);await settle();
  expect(asked.map(a=>a[0])).toEqual([1985,2005]);expect(asked[0].slice(1)).toEqual([[0,0],300]);
  ahead.consider(2025,[20,5],false,9000);await settle();expect(asked).toHaveLength(2);
  // Somewhere else, but only after a stop.
  ahead.consider(2025,[400,0],true,10000);ahead.consider(2025,[400,0],false,11000);await settle();expect(asked).toHaveLength(2);
  ahead.consider(2025,[400,0],false,15000);await settle();expect(asked).toHaveLength(4);
});
it('spares a connection that asks for it',async()=>{
  let asked=0;const ahead=new YearsAhead({store:async()=>{asked++;}},300,()=>true);
  for(let t=1;t<30000;t+=1000)ahead.consider(2005,[0,0],false,t);
  await settle();expect(asked).toBe(0);
});
it('finds the way Babylon reads a shadow map and replaces that alone',()=>{
  const {shader}=shadowsFragmentFunctions,ours=soften(shader);
  expect(ours).toContain('texelFetch(shadowSampler');expect(ours.split('float computeShadow(')).toHaveLength(shader.split('float computeShadow(').length);
  expect(ours).toContain('computeShadowCube');
  expect(()=>soften('something else')).toThrow();
});

import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {applyMapEdits,clipPolyline,emptyEdits,pristineOf} from '../src/editor/map-edits';
import {roadsAt,landAt} from '../src/timeline/environment';
import {inLand} from '../src/world/math';

describe('owner debug-map edits',()=>{
 it('clips polylines out of eraser circles',()=>{
  const runs=clipPolyline([[0,0],[20,0]],[[10,0,2]]);
  expect(runs).toHaveLength(2);expect(runs[0].at(-1)![0]).toBeCloseTo(8,5);expect(runs[1][0][0]).toBeCloseTo(12,5);
  expect(clipPolyline([[0,0],[20,0]],[[10,0,30]])).toHaveLength(0);
 });
 it('adds and erases per era without touching other eras',()=>{
  const data=structuredClone(raw) as unknown as WorldData,pristine=pristineOf(data),edits=emptyEdits();
  const route=roadsAt(data,2005).find(r=>r.points.length>=2&&r.width<3)!,mid=route.points[0];
  const wood=landAt(data,2005).find(l=>l.kind==='wood')!,inner=wood.points[0];
  edits.edits.push({id:'a1',op:'add',kind:'trail',years:[1985],points:[[0,0],[5,5]],created:''});
  edits.edits.push({id:'e1',op:'erase',target:'all',years:[2005],circles:[[mid[0],mid[1],3],[inner[0],inner[1],5]],created:''});
  applyMapEdits(data,pristine,edits);
  expect(roadsAt(data,1985).some(r=>r.id==='owner-edit-a1')).toBe(true);expect(roadsAt(data,2005).some(r=>r.id==='owner-edit-a1')).toBe(false);
  expect(roadsAt(data,2005).some(r=>r.points.some(p=>Math.hypot(p[0]-mid[0],p[1]-mid[1])<2.9))).toBe(false);
  expect(roadsAt(data,2025).length).toBe(roadsAt({...structuredClone(raw)} as unknown as WorldData,2025).length);
  const probe:[number,number]=[inner[0]+(wood.points[2][0]-inner[0])*.05,inner[1]+(wood.points[2][1]-inner[1])*.05];
  if(Math.hypot(probe[0]-inner[0],probe[1]-inner[1])<4)expect(landAt(data,2005).filter(l=>l.kind==='wood').some(l=>inLand(probe,l)&&l.id.startsWith(wood.id))).toBe(false);
  applyMapEdits(data,pristine,emptyEdits());expect(roadsAt(data,1985).some(r=>r.id==='owner-edit-a1')).toBe(false);
 });
});

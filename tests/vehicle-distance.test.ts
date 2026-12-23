import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {distantVehicle,type VehicleModel} from '../src/environment/vehicles';

const models:VehicleModel[]=JSON.parse(readFileSync(new URL('../public/assets/vehicles/models.json',import.meta.url),'utf8')).models;
const box=(p:number[])=>[0,1,2].flatMap(k=>{const v=p.filter((_,i)=>i%3===k);return [Math.min(...v),Math.max(...v)];});

describe('light car models for distant parking',()=>{
 it('keeps the outline of every car with less than half of its triangles',()=>{
  for(const m of models.filter(m=>m.indices.length>1500)){
   const far=distantVehicle(m);
   expect(far.indices.length,m.id).toBeLessThan(m.indices.length*.5);
   box(far.positions).forEach((v,i)=>expect(Math.abs(v-box(m.positions)[i]),m.id).toBeLessThan(.02));
   expect(far.uvs.length/2).toBe(far.positions.length/3);expect(Math.max(...far.indices)).toBeLessThan(far.positions.length/3);
   expect(far.normals.every(Number.isFinite)).toBe(true);
  }
 });
});

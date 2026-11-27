import type { Elevation } from './types';

let field:Elevation|undefined;
export function installElevation(value:Elevation) {
  if(value.heights.length!==value.columns*value.rows||value.step<=0||!value.heights.every(Number.isFinite))throw new Error('Invalid elevation grid');
  field=value;
}
/** Sample the same two triangles rendered by the ground mesh, avoiding floating feet. */
export function sampleElevation(grid:Elevation,x:number,z:number):number {
  const u=Math.max(0,Math.min(grid.columns-1,(x-grid.x0)/grid.step));
  const v=Math.max(0,Math.min(grid.rows-1,(z-grid.z0)/grid.step));
  const i=Math.min(grid.columns-2,Math.floor(u)),j=Math.min(grid.rows-2,Math.floor(v)),a=u-i,b=v-j;
  const at=(dx:number,dz:number)=>grid.heights[(j+dz)*grid.columns+i+dx];
  // Ground indices use SW–NE diagonal, with one triangle on either side.
  return a+b<=1?at(0,0)+(at(1,0)-at(0,0))*a+(at(0,1)-at(0,0))*b
    :at(1,1)+(at(0,1)-at(1,1))*(1-a)+(at(1,0)-at(1,1))*(1-b);
}
export const elevation=()=>field;
export const absoluteHeight=(x:number,z:number)=>field?sampleElevation(field,x,z):0;
export const groundHeight=(x:number,z:number)=>field?sampleElevation(field,x,z)-field.reference:0;

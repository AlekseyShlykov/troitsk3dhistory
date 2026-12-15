import {elevation,sampleElevation,terrainCutBounds} from '../world/elevation';
import {terrainHeight} from '../world/math';
import type {Road} from '../world/types';
import {crossSection} from './surfaces';

/** A continuous displacement field on the actual DEM diagonal. Raise the
 * lawn beside kerbed ways, then feather into the unmodified terrain over a
 * grid cell. Never add individual raised ribbons with exposed end faces.
 * Buildings, roads, retaining walls and the survey datum keep their levels. */
export function lawnHeight(roads:Road[]){
  const grid=elevation();
  if(!grid)return terrainHeight;
  const {step,x0,z0,columns,rows}=grid,heights=new Array<number>(rows*columns).fill(0);
  const cuts=terrainCutBounds();
  for(const road of roads){
    const s=crossSection(road);
    if(!s.kerbSides?.length||!s.vergeWidth)continue;
    const rise=Math.min(s.vergeLift??s.kerbLift-.02,s.kerbLift-.02,.15);
    const reach=road.width/2+s.kerbWidth+s.vergeWidth;
    const fade=Math.max(step,s.vergeBlend??2),radius=reach+fade;
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[u,v]=road.points[i],dx=u-x,dz=v-z,len2=dx*dx+dz*dz;
      const left=Math.max(0,Math.ceil((Math.min(x,u)-radius-x0)/step));
      const right=Math.min(columns-1,Math.floor((Math.max(x,u)+radius-x0)/step));
      const bottom=Math.max(0,Math.ceil((Math.min(z,v)-radius-z0)/step));
      const top=Math.min(rows-1,Math.floor((Math.max(z,v)+radius-z0)/step));
      for(let j=bottom;j<=top;j++)for(let k=left;k<=right;k++){
        const px=x0+k*step,pz=z0+j*step;
        if(cuts.some(([a,b,c,d])=>px>=a-step&&px<=c+step&&pz>=b-step&&pz<=d+step))continue;
        const t=Math.max(0,Math.min(1,((px-x)*dx+(pz-z)*dz)/(len2||1)));
        const distance=Math.hypot(px-x-t*dx,pz-z-t*dz);
        const w=Math.min(1,Math.max(0,(reach+fade-distance)/fade));
        const key=j*columns+k;
        heights[key]=Math.max(heights[key],rise*w*w*(3-2*w));
      }
    }
  }
  const field={...grid,heights};
  return (x:number,z:number)=>terrainHeight(x,z)+sampleElevation(field,x,z);
}

// Drop both sides of each material boundary below the survey surface.
// At a junction either neighbour can be higher than the other one.
export const rimDepth=.24;

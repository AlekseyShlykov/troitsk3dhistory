import type { Building,Point,Year } from '../world/types';
import {outwardNormal,originalTerrainHeight,terrainHeight} from '../world/math';

/** Shared finished-floor datum for procedural and adapted building shells. */
export function buildingDatum(b:Building){
  const heights=b.footprint.map(p=>originalTerrainHeight(...p)).sort((a,b)=>a-b),n=heights.length;
  return {base:(heights[Math.floor((n-1)/2)]+heights[Math.floor(n/2)])/2-.05,
    bottom:Math.min(heights[0],...b.footprint.map(p=>terrainHeight(...p)))-.4};
}

/** Floor-to-floor heights include slabs; they are not clear ceiling heights. */
export function buildingProfile(b:Building) {
  const p=b.verticalProfile?.value;
  const floors=p?.floorHeights??Array.from({length:b.floors.value},()=>b.architecture?.value.floorHeight??2.85);
  if(floors.length!==b.floors.value||floors.some(h=>!Number.isFinite(h)||h<=0))throw new Error('Invalid floor profile: '+b.id);
  const plinth=p?.plinth??.36,roofSlab=p?.roofSlab??.24,technicalHeight=p?.technicalHeight??0;
  const levels=[plinth];for(const h of floors)levels.push(levels.at(-1)!+h);
  const bodyHeight=p?levels.at(-1)!+roofSlab:b.height.value;
  // Existing unprofiled context retains its attributed overall height.
  if(!p){const factor=(bodyHeight-roofSlab-plinth)/(levels.at(-1)!-plinth);for(let i=1;i<levels.length;i++)levels[i]=plinth+(levels[i]-plinth)*factor;}
  return {levels,bodyHeight,technicalHeight,totalHeight:bodyHeight+technicalHeight};
}

/** The authored bowed facade projects beyond the source core footprint. Its
 * collision edge must follow the same sin curve as the visible glass. */
export function collisionFootprint(b:Building,year:Year):Point[]{
 const v=b.civic?.value.vault;if(!v||year<v.from)return b.footprint;
 const points:Point[]=[];
 for(const [i,a] of b.footprint.entries()){
  points.push(a);if(i!==v.edge)continue;
  const c=b.footprint[(i+1)%b.footprint.length],[nx,nz]=outwardNormal(b.footprint,i);
  for(let j=1;j<20;j++){const t=j/20,d=Math.sin(t*Math.PI)*v.bow;points.push([a[0]+(c[0]-a[0])*t+nx*d,a[1]+(c[1]-a[1])*t+nz*d]);}
 }
 return points;
}

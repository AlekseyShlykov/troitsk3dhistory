import type { Land, Road, WorldData, Year } from '../world/types';

/** No date evidence means unknown, never "present since 1985". */
export function supportedIn<T extends {periods?:{year:Year;confidence:string;evidence:string[]}[]}>(features:T[],year:Year):T[] {
  return features.filter(f=>f.periods?.some(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length>0));
}
export const roadsAt=(data:WorldData,year:Year):Road[]=>{
  const removed=new Set(data.environment?.removed_ids);
  return supportedIn([...data.roads,...(data.environment?.paths??[])],year).filter(r=>!removed.has(r.id))
    .map(r=>{const p=r.periods?.find(p=>p.year===year);return {...r,trafficIsland:p?.trafficIsland,width:p?.width??r.width,points:p?.points??r.points,surface:p?.surface??r.surface,crossSection:p?.crossSection??r.crossSection};});
};
export const landAt=(data:WorldData,year:Year):Land[]=>supportedIn(data.land,year);
export const spacesAt=(data:WorldData,year:Year)=>(data.environment?.spaces??[]).filter(s=>year>=s.from&&year<=s.to);
export const landmarksAt=(data:WorldData,year:Year)=>(data.environment?.landmarks??[]).filter(s=>year>=s.from&&year<=s.to);
export const courtsAt=(data:WorldData,year:Year)=>(data.environment?.courts??[]).filter(s=>year>=s.from&&year<=s.to);

export const hedgesAt=(data:WorldData,year:Year)=>(data.environment?.hedges??[]).filter(h=>year>=h.from&&year<=h.to);
export const fencesAt=(data:WorldData,year:Year)=>(data.environment?.fences??[]).filter(s=>year>=s.from&&year<=s.to);
export const sportsAt=(data:WorldData,year:Year)=>(data.environment?.sports??[]).filter(s=>year>=s.from&&year<=s.to);

export const terrainCutsAt=(data:WorldData,year:Year)=>(data.environment?.terrainCuts??[]).filter(c=>year>=c.from&&year<=c.to);

export const parkingAt=(data:WorldData,year:Year)=>(data.environment?.parkingAreas??[]).filter(p=>year>=p.from&&year<=p.to);

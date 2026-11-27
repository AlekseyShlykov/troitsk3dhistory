import type { Land, Road, WorldData, Year } from '../world/types';

/** No date evidence means unknown, never "present since 1985". */
export function supportedIn<T extends {periods?:{year:Year;confidence:string;evidence:string[]}[]}>(features:T[],year:Year):T[] {
  return features.filter(f=>f.periods?.some(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length>0));
}
export const roadsAt=(data:WorldData,year:Year):Road[]=>supportedIn([...data.roads,...(data.environment?.paths??[])],year)
  .filter(r=>!data.environment?.removed_ids.includes(r.id))
  .map(r=>{const width=r.periods?.find(p=>p.year===year)?.width;return width===undefined?r:{...r,width};});
export const landAt=(data:WorldData,year:Year):Land[]=>supportedIn(data.land,year);

import {snapshot} from '../timeline/snapshot';
import type {WorldData,Year} from '../world/types';

/** Owner-selected visual convention, independent of evidence capture dates.
 * Presence/construction and geography still follow the selected historical year.
 * Source attributes retain their original dates: this is not historical proof.
 */
export const BUILDING_MODEL_YEAR:Year=2025;

export function buildingModelsAt(data:WorldData,year:Year){
  const modern=new Map(snapshot(data,BUILDING_MODEL_YEAR).map(b=>[b.id,b]));
  return snapshot(data,year).map(b=>{
    const appearance=modern.get(b.id);
    return appearance?{...b,facade:appearance.facade}:b;
  });
}

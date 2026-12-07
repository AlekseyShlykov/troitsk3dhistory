import {snapshot} from '../timeline/snapshot';
import type {Building,WorldData,Year} from '../world/types';

/** Owner-selected visual convention, independent of evidence capture dates.
 * Presence/construction and geography still follow the selected historical year.
 * Source attributes retain their original dates: this is not historical proof.
 */
export const BUILDING_MODEL_YEAR:Year=2025;

/** Unknown historic finishes keep the modern fallback. A later reference is
 * explicitly an inference, never proof that repainting happened before2005. */
export function buildingFinishAt(b:Building,year:Year){
  const dated=b.finishPeriods?.find(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length);
  const state=b.states.find(s=>year>=s.from&&(s.to===undefined||year<=s.to)&&s.facade&&['verified','inferred'].includes(s.confidence)&&s.evidence.length);
  return {materialYear:dated||state?year:BUILDING_MODEL_YEAR,facade:dated?.facade??state?.facade??b.facade.value,
    wallColor:dated?.wallColor,observation:dated,evidence:dated?.evidence??state?.evidence??[],fallback:!dated&&!state};
}

export function buildingModelsAt(data:WorldData,year:Year){
  const modern=new Map(snapshot(data,BUILDING_MODEL_YEAR).map(b=>[b.id,b]));
  return snapshot(data,year).map(b=>{
    const appearance=modern.get(b.id);
    return appearance?{...b,facade:appearance.facade}:b;
  });
}

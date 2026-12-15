import {snapshot} from '../timeline/snapshot';
import type {Building,BuildingVisualKey,WorldData,Year} from '../world/types';

/** Fallback for addresses without a supported, separate era interpretation.
 * Presence/construction and geography follow the historical year independently.
 */
export const BUILDING_MODEL_YEAR:Year=2025;

const VISUAL_KEYS:BuildingVisualKey[]=['facade','floors','height','architecture','appearance','verticalProfile','entrances','entranceDesign','facadeWindows','wallFinishes','lowRise','civic','towerDetail','panelDetail','modelAsset','lowPanelAsset','siteModel','eraModel','pitchedRoof'];
export const presentationAt=(b:Building,year:Year)=>b.presentationPeriods?.find(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length>0);

export function applyPresentation(b:Building,year:Year):Building{
  const period=presentationAt(b,year);if(!period)return b;
  const result={...b} as Building&Record<string,unknown>;
  for(const key of VISUAL_KEYS){
    if(!Object.prototype.hasOwnProperty.call(period.model,key))continue;
    const value=period.model[key];
    if(value===null){if(!['facade','floors','height'].includes(key))delete result[key];}
    else if(value!==undefined)result[key]=value as never;
  }
  return result;
}

/** Unknown historic finishes keep the modern fallback. A later reference is
 * explicitly an inference, never proof that repainting happened before2005. */
export function buildingFinishAt(b:Building,year:Year){
  const model=presentationAt(b,year);
  if(model){const visual=applyPresentation(b,year);return {materialYear:year,facade:visual.facade.value,wallColor:visual.appearance?.value.facadeColor??visual.architecture?.value.facadeColor,observation:model,evidence:model.evidence,fallback:false};}
  const dated=b.finishPeriods?.find(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length);
  const state=b.states.find(s=>year>=s.from&&(s.to===undefined||year<=s.to)&&s.facade&&['verified','inferred'].includes(s.confidence)&&s.evidence.length);
  return {materialYear:dated||state?year:BUILDING_MODEL_YEAR,facade:dated?.facade??state?.facade??b.facade.value,
    wallColor:dated?.wallColor,observation:dated,evidence:dated?.evidence??state?.evidence??[],fallback:!dated&&!state};
}

export function buildingModelsAt(data:WorldData,year:Year){
  const modern=new Map(snapshot(data,BUILDING_MODEL_YEAR).map(b=>[b.id,b]));
  return snapshot(data,year).map(b=>{
    const appearance=modern.get(b.id);
    const visual=applyPresentation(appearance?{...b,facade:appearance.facade}:b,year);
    // Keep the tower footprint and access model. Only the mix of balcony
    // finishes and frames varies with the date of the observations.
    const tower=visual.towerDetail,loggias=tower?.value.loggias,period=loggias?.periods?.[year];
    if(!tower||!loggias||!period)return visual;
    return {...visual,towerDetail:{...tower,value:{...tower.value,loggias:{...loggias,...period}}}};
  });
}

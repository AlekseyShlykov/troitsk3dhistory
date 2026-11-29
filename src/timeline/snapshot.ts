import type { Building, HistoricalDate, WorldData, Year } from '../world/types';

export function dateBounds(date: HistoricalDate): [number, number] | null {
  if(date===null) return null;
  if(typeof date==='number') return [date,date];
  if(date.approximate!==undefined) return [date.earliest??date.approximate-1,date.latest??date.approximate+1];
  return [date.earliest??-Infinity,date.latest??Infinity];
}
export function stageAt(building: Building, year: number): 'absent' | 'construction' | 'complete' {
  // Unresolved historical presence of manually added structures is hidden;
  // this is a coverage boundary, never a fabricated construction date.
  if(building.observedPeriods&&!building.observedPeriods.includes(year as Year))return 'absent';
  const demolished=dateBounds(building.demolished.value);
  if(demolished && year>=demolished[1]) return 'absent';
  const state=building.states.find(s=>year>=s.from && (s.to===undefined||year<=s.to));
  const supported=(a:{confidence:string;evidence:string[]}|undefined)=>!!a&&['verified','inferred'].includes(a.confidence)&&a.evidence.length>0;
  if(year>=2025||supported(state)) {
    if(state?.stage==='demolished') return 'absent';
    if(state?.stage==='construction') return 'construction';
    if(state?.stage==='complete') return 'complete';
  }
  const completed=dateBounds(building.completed.value);
  const observed=building.presencePeriods?.some(p=>p.year===year&&supported(p));
  // Today's OSM outline, an organisation's founding date or an allowlist alone
  // cannot establish that this particular building already existed.
  if(year<2025&&!(completed&&supported(building.completed))&&!observed)return 'absent';
  if(completed && year<completed[1]) {
    const start=dateBounds(building.started.value);
    return start&&year>=start[0]&&(year>=2025||supported(building.started)) ? 'construction' : 'absent';
  }
  return 'complete';
}
export function snapshot(data: WorldData, year: Year): Building[] {
  return data.buildings.filter(b=>stageAt(b,year)!=='absent').map(b=>{
    const state=b.states.find(s=>year>=s.from&&(s.to===undefined||year<=s.to));
    return state ? {...b,footprint:state.geometry??b.footprint,
      kind:state.function??b.kind,
      facade:state.facade?{value:state.facade,confidence:state.confidence,evidence:state.evidence}:b.facade} : b;
  });
}
export function deepMerge<T>(base: T, patch: unknown): T {
  if(!patch||typeof patch!=='object'||Array.isArray(patch)) return patch as T;
  const result={...(base as Record<string,unknown>)};
  for(const [key,value] of Object.entries(patch)) {
    result[key]=value&&typeof value==='object'&&!Array.isArray(value)
      ? deepMerge(result[key]??{},value) : value;
  }
  return result as T;
}

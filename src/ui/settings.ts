import type { Settings } from '../world/types';
export const defaults:Settings={sensitivity:1,distance:4.8,quality:'medium',renderDistance:500,shadows:true,vegetation:.6,volume:.35,adaptive:true};
export function loadSettings():Settings {
  try {
    const raw=JSON.parse(localStorage.getItem('solnechnaya-settings-v1')??'{}'),s={...defaults};
    for(const [key,min,max] of [['sensitivity',.3,2],['distance',2,8],['renderDistance',180,700],['vegetation',.2,1],['volume',0,1]] as const) {
      if(typeof raw[key]==='number'&&Number.isFinite(raw[key]))s[key]=Math.min(max,Math.max(min,raw[key]));
    }
    if(['low','medium','high'].includes(raw.quality))s.quality=raw.quality;
    for(const key of ['shadows','adaptive'] as const)if(typeof raw[key]==='boolean')s[key]=raw[key];
    return s;
  } catch{return {...defaults};}
}
export function saveSettings(settings:Settings){try{localStorage.setItem('solnechnaya-settings-v1',JSON.stringify(settings));}catch{/* Private browsing may disable persistence. */}}

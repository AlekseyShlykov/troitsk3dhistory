import {clamp} from '../world/math';

export const weatherTypes=['sunny','cloudy','rain'] as const;
export type Weather=typeof weatherTypes[number];
export interface Climate {hour:number;cycle:boolean;weather:Weather}
export const initialClimate:Climate={hour:10,cycle:false,weather:'sunny'};
export const gameMinutesPerSecond=10;
export const advanceHour=(hour:number,dt:number)=>(hour+dt*gameMinutesPerSecond/60)%24;
export function clockText(hour:number){
  const minute=minutesOfDay(hour);
  return [Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export const minutesOfDay=(hour:number)=>Math.floor(hour*60+1e-8)%1440;
export function readClimate():Climate{
  try {
    const {hour,cycle,weather}=JSON.parse(localStorage.getItem('troitsk-climate-v1')??'{}');
    return {hour:Number.isFinite(hour)&&hour>=0&&hour<24?hour:initialClimate.hour,
      cycle:cycle===true,weather:weatherTypes.includes(weather)?weather:'sunny'};
  }catch{return {...initialClimate};}
}
export function saveClimate(c:Climate){
  try{localStorage.setItem('troitsk-climate-v1',JSON.stringify(c));}catch{/* Optional preference. */}
}
function smooth(x:number){const v=clamp(x,0,1);return v*v*(3-2*v);}

/** Summer household routine, independent of the street-lamp photocycle: rooms are dark from
 * eight in the morning till the light goes in the evening.
 * A window has a stable rank. Only thresholds change as residents wake or sleep. */
const occupancy=[[0,.235],[1,.155],[2,.095],[3,.062],[4,.042],[5.7,.036],
  [6,.052],[6.4,.136],[7,.25],[8,0],[19,0],[20.25,.14],[22,.40],[23,.332],[24,.235]];
export function windowActivity(hour:number){
  const h=((hour%24)+24)%24;
  const i=occupancy.findIndex(([end])=>end>h);
  const [start,a]=occupancy[i-1],[end,b]=occupancy[i];
  return a+(b-a)*smooth((h-start)/(end-start));
}

/** Artistic summer cycle, not an ephemeris or a historical weather record. */
export function daylight(hour:number,weather:Weather){
  const angle=(hour-12.5)*Math.PI/12;
  const height=.73*Math.cos(angle)+.18;
  const day=smooth((height+.16)/.44),dusk=(1-smooth(Math.abs(height)/.47))*smooth((height+.22)/.23);
  const lamps=1-smooth((height+.04)/.21);
  const rain=weather==='rain'?1:0,cloud=rain?1:weather==='cloudy'?.8:0;
  return {day,dusk,lamps,rain,cloud,height,angle};
}

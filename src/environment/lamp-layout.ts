import plan from '../../data/overrides/street-lighting.json';
import type {LightRun,Point,WorldData,Year} from '../world/types';
import {stopsAt} from './stops';
import {roadsAt,landmarksAt} from '../timeline/environment';
import {roadClearance} from './generator';
import {inPolygon} from '../world/math';

export type LampStyle='oval'|'paired'|'reverse'|'slim'|'lantern'|'globe'|'twin';
export interface Lamp {id:string;position:Point;yaw:number;style:LampStyle;basis:string}
export const lampStyle=(style:string,year:Year):LampStyle=>{
  if(style==='avenue')return year===2025?'paired':year===2005?'reverse':'oval';
  if(style==='road')return year===2025?'slim':'oval';
  if(style==='twin'||style==='globe'||style==='paired'||style==='lantern'||style==='oval'||style==='reverse')return style;
  throw new Error('Unknown light style '+style);
};

/** Lay out only on the current, edited route geometry. Fixed observations take
 * precedence. A blocked estimated station is skipped, never moved into a path. */
export function lampLayout(data:WorldData,year:Year,free:(p:Point)=>boolean){
  const roads=roadsAt(data,year),routes=new Map(roads.map(r=>[r.id,r]));
  const clear=roadClearance(roads,.42),stops=stopsAt(data,year);
  const taken=landmarksAt(data,year).filter(l=>l.kind==='globe-lamp').map(l=>l.position);
  const parking=data.environment?.parkingAreas?.filter(p=>p.from<=year&&p.to>=year)??[];
  const result:Lamp[]=[];
  function place(l:Lamp,gap:number){
    const [x,z]=l.position;
    if(data.environment?.removed_ids.includes(l.id)||!clear(l.position)||!free(l.position))return false;
    if(taken.some(p=>Math.hypot(x-p[0],z-p[1])<gap)||stops.some(s=>Math.hypot(x-s.platformPoint[0],z-s.platformPoint[1])<5))return false;
    if(parking.some(p=>inPolygon(l.position,p.points)))return false;
    taken.push(l.position);result.push(l);return true;
  }
  for(const o of data.environment?.objects??[]){
    if(o.kind!=='lamp'||year<(o.from??0)||year>(o.to??Infinity))continue;
    place({id:o.id,position:o.position,yaw:o.yaw??0,style:o.id.startsWith('boulevard-')?'twin':'slim',basis:o.evidence?.[0]??'unknown'},4);
  }
  for(const p of plan.points)if(p.years.includes(year)){
    place({id:p.id,position:[p.position[0],p.position[1]],yaw:0,style:lampStyle(p.style,year),basis:p.basis},6);
  }
  // Lines recorded with a quarter's own ground data replace the general plan of that street.
  const local=(data.environment?.lightRuns??[]).filter(r=>r.years.includes(year)),own=new Set(local.map(r=>r.route));
  const runs:(LightRun&{endMargin?:number})[]=[...local,...plan.runs.filter(r=>!own.has(r.route))];
  for(const run of runs){
    const road=routes.get(run.route);
    if(!road||!run.years.includes(year))continue;
    const points=road.points,lengths=points.slice(1).map(([x,z],i)=>Math.hypot(x-points[i][0],z-points[i][1]));
    const end=lengths.reduce((a,b)=>a+b,0)-(run.endMargin??6);
    let at=0,station=run.start,index=0;
    for(const [i,length] of lengths.entries()){
      const a=points[i],b=points[i+1];
      if(length<1e-6)continue;
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
      for(;station<at+length&&station<end;station+=run.step,index++){
        const sides=run.sides==='both'?[1,-1]:[run.sides==='left'||run.sides==='alternate'&&index%2===0?1:-1];
        for(const side of sides){
          const suffix=run.basis.startsWith('alley-')?run.basis+'-':'';
          // A row seen in photographs stands behind the pavement when a walk
          // or a parking bay takes the strip next to the kerb.
          for(const back of own.has(run.route)?[0,1,2,3.2,4.4]:[0]){
            const offset=(road.width/2+run.offset+back)*side;
            const position:Point=[a[0]+ux*(station-at)-uz*offset,a[1]+uz*(station-at)+ux*offset];
            if(place({id:`light-${road.id}-${suffix}${index}-${side}`,style:lampStyle(run.style,year),position,
              yaw:Math.atan2(uz*side,-ux*side),basis:run.basis},run.style==='globe'?12:9))break;
          }
        }
      }
      at+=length;
    }
  }
  return result;
}

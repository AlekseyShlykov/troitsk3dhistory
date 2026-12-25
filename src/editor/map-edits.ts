import type {Hedge,Land,Point,Road,WorldData,Year} from '../world/types';

/** Owner debug-map edits (M). Stored separately from geography and applied on
 * top of the generated world at load, so every change stays reviewable and can
 * later be folded into data/overrides by the pipeline. */
export type EditKind='road'|'footway'|'trail'|'forest'|'hedge';
export type EraseTarget='all'|'roads'|'paths'|'forest';
export interface AddEdit{id:string;op:'add';kind:EditKind;years:Year[];points:Point[];created:string}
export interface EraseEdit{id:string;op:'erase';target:EraseTarget;years:Year[];circles:[number,number,number][];created:string}
export type MapEdit=AddEdit|EraseEdit;
export interface MapEdits{version:1;note:string;edits:MapEdit[]}

export const EDIT_EVIDENCE='owner-map-edits';
const STORAGE_KEY='solnechnaya-map-edits-v1';
export const emptyEdits=():MapEdits=>({version:1,note:'Owner corrections drawn in the debug map (M). Applied after the generated world; not independent evidence.',edits:[]});

const isEdits=(x:unknown):x is MapEdits=>!!x&&typeof x==='object'&&(x as MapEdits).version===1&&Array.isArray((x as MapEdits).edits);

/** Saved file first; an unsaved local draft (e.g. on a static host) wins if newer.
 * `built`: the edits that the published city was made with. */
export async function loadMapEdits(base:string):Promise<{edits:MapEdits;built:MapEdits}>{
  let file=emptyEdits();
  try{const r=await fetch(`${base}data/owner-map-edits.json`,{cache:'no-store'});if(r.ok){const j=await r.json();if(isEdits(j))file=j;}}catch{/* optional file */}
  try{const local=JSON.parse(localStorage.getItem(STORAGE_KEY)??'null');if(local?.unsaved&&isEdits(local.data)&&local.data.edits.length>=file.edits.length)return {edits:local.data,built:file};}catch{/* storage may be blocked */}
  return {edits:structuredClone(file),built:file};
}

/** Web visitors' edits are suggestions: stored on the API server for the
 * owner's weekly review and never applied to the shared map. */
const suggestionsEndpoint=import.meta.env.VITE_MAP_SUGGESTIONS_API_URL||(import.meta.env.VITE_COMMENTS_API_URL?import.meta.env.VITE_COMMENTS_API_URL.replace(/\/comments\/?$/,'/map-suggestions'):`${import.meta.env.BASE_URL}api/map-suggestions`);
export async function submitSuggestion(edits:MapEdit[],author:string,note:string):Promise<string>{
  const r=await fetch(suggestionsEndpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),
    body:JSON.stringify({requestId:crypto.randomUUID(),author,note,edits:{version:1,edits}})});
  const body=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(body.error??'Сервер предложений недоступен.');
  return body.suggestion?.id??'';
}

/** Dev server writes data/overrides + public/data; otherwise keep a local draft. */
export async function saveMapEdits(edits:MapEdits):Promise<'file'|'local'>{
  try{
    const r=await fetch('/__map-edits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(edits)});
    if(r.ok){try{localStorage.setItem(STORAGE_KEY,JSON.stringify({unsaved:false,data:edits}));}catch{/* ignore */}return 'file';}
  }catch{/* static host */}
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify({unsaved:true,data:edits}));}catch{/* ignore */}
  return 'local';
}

export interface Pristine{roads:Road[];paths:Road[];land:Land[];hedges:Hedge[]}
export const pristineOf=(data:WorldData):Pristine=>structuredClone({roads:data.roads,paths:data.environment?.paths??[],land:data.land,hedges:data.environment?.hedges??[]});

const ROUTE={road:{kind:'residential',width:6,surface:'asphalt'},footway:{kind:'footway',width:1.8,surface:'asphalt'},trail:{kind:'path',width:1.2,surface:'ground'}} as const;
const period=(year:Year,points?:Point[])=>({year,confidence:'inferred' as const,evidence:[EDIT_EVIDENCE],note:'Нарисовано владельцем в отладочной карте.',...(points?{points}:{})});

/** Parameter intervals of segment a→b inside a circle. */
function inside(a:Point,b:Point,[cx,cz,r]:[number,number,number]):[number,number]|null{
  const dx=b[0]-a[0],dz=b[1]-a[1],fx=a[0]-cx,fz=a[1]-cz,A=dx*dx+dz*dz,B=2*(fx*dx+fz*dz),C=fx*fx+fz*fz-r*r;
  if(A<1e-9)return C<=0?[0,1]:null;
  const D=B*B-4*A*C;if(D<=0)return null;
  const s=Math.sqrt(D),t0=Math.max(0,(-B-s)/(2*A)),t1=Math.min(1,(-B+s)/(2*A));return t1>t0?[t0,t1]:null;
}
/** Polyline minus circles, as runs of at least 0.5 m. */
export function clipPolyline(points:Point[],circles:[number,number,number][]):Point[][]{
  const runs:Point[][]=[];let run:Point[]=[];
  const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  for(let i=0;i+1<points.length;i++){
    const a=points[i],b=points[i+1],cuts=circles.map(c=>inside(a,b,c)).filter((x):x is [number,number]=>!!x).sort((x,y)=>x[0]-y[0]);
    const merged:[number,number][]=[];for(const c of cuts){const last=merged.at(-1);if(last&&c[0]<=last[1])last[1]=Math.max(last[1],c[1]);else merged.push([...c]);}
    let t=0;
    for(const [t0,t1] of merged){
      if(t0>t){if(!run.length)run.push(lerp(a,b,t));run.push(lerp(a,b,t0));}
      if(run.length)runs.push(run);run=[];t=t1;
    }
    if(t<1){if(!run.length)run.push(lerp(a,b,t));run.push(b);}
  }
  if(run.length)runs.push(run);
  const length=(r:Point[])=>r.reduce((s,p,i)=>i?s+Math.hypot(p[0]-r[i-1][0],p[1]-r[i-1][1]):0,0);
  return runs.filter(r=>r.length>1&&length(r)>=.5);
}
const circleRing=([x,z,r]:[number,number,number]):Point[]=>Array.from({length:16},(_,k)=>[x+Math.cos(k/16*Math.PI*2)*r,z+Math.sin(k/16*Math.PI*2)*r]);
const bbox=(pts:Point[])=>pts.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
const touches=(b:number[],[x,z,r]:[number,number,number])=>x+r>=b[0]&&x-r<=b[2]&&z+r>=b[1]&&z-r<=b[3];
const isPath=(r:Road)=>['footway','path','pedestrian','cycleway','steps','track'].includes(r.kind);

/** Rebuild roads/paths/land from the pristine copy plus every edit, in order. */
export function applyMapEdits(data:WorldData,pristine:Pristine,edits:MapEdits){
  const roads=structuredClone(pristine.roads),paths=structuredClone(pristine.paths),land=structuredClone(pristine.land);let hedges=structuredClone(pristine.hedges??[]);
  for(const edit of edits.edits){
    if(edit.op==='add'){
      if(edit.kind==='hedge'){if(edit.points.length>=2)for(const y of edit.years)hedges.push({id:`owner-edit-${edit.id}-${y}`,points:edit.points,kind:'hedge',width:1,height:1.1,from:y,to:y,confidence:'inferred',evidence:[EDIT_EVIDENCE],note:'Нарисовано владельцем в отладочной карте.'});continue;}
      if(edit.kind==='forest'){if(edit.points.length>=3)land.push({id:'owner-edit-'+edit.id,kind:'wood',points:edit.points,periods:edit.years.map(y=>period(y))});continue;}
      if(edit.points.length<2)continue;
      const spec=ROUTE[edit.kind];
      (edit.kind==='road'?roads:paths).push({id:'owner-edit-'+edit.id,name:'',kind:spec.kind,width:spec.width,surface:spec.surface,points:edit.points,periods:edit.years.map(y=>period(y)),geometryNote:'Owner debug-map edit.'});
      continue;
    }
    for(const year of edit.years){
      for(const list of [roads,paths]){
        if(edit.target==='forest')break;
        for(const r of [...list]){
          if(edit.target==='roads'&&isPath(r)||edit.target==='paths'&&!isPath(r))continue;
          const p=r.periods?.find(q=>q.year===year);if(!p)continue;
          const pts=p.points??r.points,box=bbox(pts),hit=edit.circles.filter(c=>touches([box[0]-r.width,box[1]-r.width,box[2]+r.width,box[3]+r.width],c));
          if(!hit.length)continue;
          const runs=clipPolyline(pts,hit.map(([x,z,rad])=>[x,z,rad+r.width/2] as [number,number,number]));
          if(runs.length===1&&runs[0].length===pts.length&&runs[0].every((q,i)=>q[0]===pts[i][0]&&q[1]===pts[i][1]))continue;
          r.periods=r.periods!.filter(q=>q!==p);
          runs.forEach((run,k)=>list.push({...structuredClone(r),id:`${r.id}~${year}e${edit.id.slice(-4)}${k}`,points:run,periods:[{...structuredClone(p),points:run}]}));
        }
      }
      if(edit.target==='all')hedges=hedges.flatMap(h=>{
        if(year<h.from||year>h.to)return [h];
        const runs=clipPolyline(h.points,edit.circles.map(([x,z,r])=>[x,z,r+h.width/2] as [number,number,number]));
        if(runs.length===1&&runs[0].length===h.points.length)return [h];
        const keep=[...(h.from<year?[{...h,to:(year===2025?2005:1985) as Year}]:[]),...(h.to>year?[{...h,id:h.id+'~after'+year,from:(year===1985?2005:2025) as Year}]:[])];
        return [...keep,...runs.map((run,k)=>({...h,id:`${h.id}~${year}e${k}`,points:run,from:year,to:year}))];
      });
      if(edit.target!=='all'&&edit.target!=='forest')continue;
      for(const l of [...land]){
        if(!['wood','forest'].includes(l.kind))continue;
        const p=l.periods?.find(q=>q.year===year);if(!p)continue;
        const box=bbox(l.points),hit=edit.circles.filter(c=>touches(box,c));if(!hit.length)continue;
        let target=l;
        if(l.periods!.length>1){l.periods=l.periods!.filter(q=>q!==p);target={...structuredClone(l),id:`${l.id}~${year}`,periods:[p]};land.push(target);}
        target.holes=[...(target.holes??[]),...hit.map(circleRing)];
      }
    }
  }
  data.roads=roads;if(data.environment){data.environment.paths=paths;data.environment.hedges=hedges;}data.land=land;
  if(!data.evidence.some(e=>e.id===EDIT_EVIDENCE))data.evidence.push({id:EDIT_EVIDENCE,title:'Правки владельца в отладочной карте (M)',url:'',kind:'owner correction',license:'Project-authored',status:'Applied at load from data/owner-map-edits.json',notes:'Нарисованные дороги, тропинки и лес; стирание существующих.',accessed:''});
}

import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import plan from '../data/overrides/sites-2026-12-21.json';
import {eraGeometry} from '../src/buildings/era-model';
import {siteGeometry,siteSurface} from '../src/buildings/site-model';
import {passageColliders,passageCut,passageOf} from '../src/buildings/passage';
import {CollisionWorld} from '../src/player/collision';
import {stripHeight} from '../src/environment/surfaces';
import {terrainCutsAt,roadsAt,sportsAt,spacesAt} from '../src/timeline/environment';
import {stageAt} from '../src/timeline/snapshot';
import {installElevation,installTerrainCuts,groundHeight,uncutGroundHeight} from '../src/world/elevation';
import {inPolygon,outwardNormal} from '../src/world/math';
import type {WorldData,Point,Building} from '../src/world/types';

const data=raw as unknown as WorldData;
const building=(key:string)=>data.buildings.find(b=>b.id===(key.startsWith('osm-')?key:'osm-way-'+key))!;
const years=[1985,2005,2025] as const;
installElevation(dem);
function along(b:Building,edge:number,s:number,d:number):Point{
 const a=b.footprint[edge],z=b.footprint[(edge+1)%b.footprint.length],n=outwardNormal(b.footprint,edge);
 const t=s/Math.hypot(z[0]-a[0],z[1]-a[1]);
 return [a[0]+(z[0]-a[0])*t+n[0]*d,a[1]+(z[1]-a[1])*t+n[1]*d];
}

describe('Сиреневый, Солнечная и Октябрьский, декабрьская сверка',()=>{
 for(const y of years)it('обе полосы прохода к ЗАГСу, Книжник и излом дома 6 — '+y,()=>{
  for(const key of ['41902202','84301838','138246207']){
   const b=building(key),p=passageOf(b)!,world=new CollisionWorld();
   const cuts=b.footprint.filter((_,i)=>passageCut(b,i)).length;
   if(key==='138246207')expect(cuts).toBeGreaterThanOrEqual(2);
   else expect(cuts).toBe(2);
   world.colliders.push(...passageColliders(b,b.footprint).map((polygon,i)=>({id:String(i),polygon,bottom:-20,top:50})));
   world.colliders.push(...eraGeometry(b,y)!.colliders);
   const dx=p.to[0]-p.from[0],dz=p.to[1]-p.from[1],l=Math.hypot(dx,dz);
   for(const offset of key==='41902202'?[-2,2]:[-1,0,1]){
    for(let i=0;i<=100;i++){
     const a:Point=[p.from[0]+dx*i/100-dz*offset/l,p.from[1]+dz*i/100+dx*offset/l];
     expect(world.isFree(a,.4),key+' '+a).toBe(true);
    }
   }
   if(key==='41902202')for(const d of plan.arcade.supports)expect(world.isFree(along(b,0,21.8,d))).toBe(false);
  }
  expect(roadsAt(data,y).find(r=>r.id==='osm-way-691939293')!.points).toEqual([[366.635,299.211],[362.6,303.4],[356.9,321.9],[353.386,326.01]]);
 });
 it('лестница за углом видна и на стройке, отделка появляется позднее',()=>{
  const b=building('41902200');
  const g=eraGeometry(b,1985,true)!;
  expect(stageAt(b,1985)).toBe('construction');
  expect(g.surfaces).toHaveLength(24);
  expect(g.buffers.has('louvre')).toBe(false);
  const parts=b.eraModel!.value.parts;
  const flight=parts.find(p=>p.kind==='stairs'),wall=parts.find(p=>p.kind==='arch-wall');
  if(flight?.kind!=='stairs'||wall?.kind!=='arch-wall')throw new Error('Нет марша или арки у Детского мира');
  expect([flight.steps,flight.edge,wall.edge]).toEqual([24,7,7]);
  expect(wall.d[1]).toBeLessThan(flight.across[0]);
  expect(wall.arch.spring+(wall.arch.d[1]-wall.arch.d[0])/2).toBeLessThan(wall.y[1]);
 });
 it('у дома 4 можно спуститься к правой двери, остальные входы сохранены',()=>{
  const b=building('44104640'),g=siteGeometry(b)!;
  const h=(d:number)=>siteSurface(g,...along(b,6,2.58,d),stripHeight)!;
  expect(h(5)-h(1)).toBeCloseTo(1.25);
  expect(b.entrances!.value).toHaveLength(5);
 });
 it('корт, горка и грунтовые тропы привязаны к своим периодам',()=>{
  try{
   for(const y of years){
    installTerrainCuts(terrainCutsAt(data,y));
    expect(groundHeight(198,284.35)-uncutGroundHeight(198,284.35)).toBeCloseTo(y===1985?0:1.62,1);
    expect(sportsAt(data,y).some(s=>s.id==='review21-central14-tennis')).toBe(y===2005);
    expect(spacesAt(data,y).some(s=>s.id.startsWith('review21-thirteen-play-'))).toBe(y>=2005);
    const trails=roadsAt(data,y).filter(r=>r.id.startsWith('review21-trail-'));
    expect(trails).toHaveLength(y===2005?8:0);
    for(const t of trails){
     expect(t.surface).toBe('dirt');
     for(let i=1;i<t.points.length;i++){
      const a=t.points[i-1],z=t.points[i];
      for(let j=0;j<=20;j++){
       const p:Point=[a[0]+(z[0]-a[0])*j/20,a[1]+(z[1]-a[1])*j/20];
       expect(data.buildings.some(b=>inPolygon(p,b.footprint)&&stageAt(b,y)!=='absent'),t.id).toBe(false);
      }
     }
    }
   }
  }finally{installTerrainCuts([]);}
 });
 it('входы на проспекте и ссылки на источники не теряются при сборке',()=>{
  const sources=new Set(data.evidence.map(e=>e.id));
  for(const k of Object.keys(plan.october)){
   const b=building(k);
   if(b.kind==='apartments')expect(b.entrances?.value.length,k).toBeGreaterThan(0);
   for(const id of b.entrances?.evidence??[])expect(sources.has(id),id).toBe(true);
  }
  for(const r of [...data.environment!.spaces!,...data.environment!.objects,...data.environment!.paths]){
   if(!r.id.startsWith('review21-'))continue;
   const refs='periods' in r?r.periods![0].evidence:('evidence' in r?r.evidence:[]);
   expect(refs!.length).toBeGreaterThan(0);
   for(const id of refs!)expect(sources.has(id),id).toBe(true);
  }
 });
});

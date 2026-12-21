import {describe,it,expect,beforeAll} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import type {Building,Point,WorldData} from '../src/world/types';
import {installElevation,installTerrainCuts} from '../src/world/elevation';
import {terrainCutsAt,spacesAt,roadsAt} from '../src/timeline/environment';
import {siteGeometry,sitePalette,siteSurface} from '../src/buildings/site-model';
import {spaceGround} from '../src/environment/public-spaces';
import {stripHeight} from '../src/environment/surfaces';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {entranceSurface,entranceColliders} from '../src/buildings/entrance';
import {inPolygon,originalTerrainHeight,terrainHeight} from '../src/world/math';
import {buildingModelsAt} from '../src/buildings/presentation';

const data=raw as unknown as WorldData,id='osm-relation-9604729';
const house=()=>data.buildings.find(b=>b.id===id)! as Building;
installElevation(dem as never);
beforeAll(()=>installTerrainCuts(terrainCutsAt(data,2025)));
const edgePoint=(b:Building,edge:number,s:number,d:number):Point=>{
  const a=b.footprint[edge],q=b.footprint[(edge+1)%b.footprint.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L;
  const area=b.footprint.reduce((v,p,i)=>{const r=b.footprint[(i+1)%b.footprint.length];return v+p[0]*r[1]-r[0]*p[1];},0),[nx,nz]=area>0?[dz,-dx]:[-dz,dx];
  return [a[0]+dx*s+nx*d,a[1]+dz*s+nz*d];
};

describe('Сиреневый 15 authored house/yard model',()=>{
 it('is present with the same geometry in every era and differs only by palette',()=>{
  const g=siteGeometry(house())!,model=house().siteModel!.value;
  for(const year of [1985,2005,2025] as const){
   const b=buildingModelsAt(data,year).find(b=>b.id===id)!;
   expect(b,String(year)).toBeDefined();
   const again=siteGeometry(b)!;
   expect([...again.buffers.keys()]).toEqual([...g.buffers.keys()]);
   for(const [k,v] of g.buffers)expect(again.buffers.get(k)!.p).toEqual(v.p);
   const palette=sitePalette(model,year);for(const key of g.buffers.keys())expect(palette[key],`${year} ${key}`).toBeDefined();
  }
  const changed=[...g.buffers.keys()].filter(k=>JSON.stringify(sitePalette(model,1985)[k])!==JSON.stringify(sitePalette(model,2025)[k]));
  expect(changed.length).toBeGreaterThan(10);
  expect(siteGeometry(house())!.surfaces.length).toBe(g.surfaces.length);
 });
 it('separates dated post-office decoration and inferred glazing from permanent access geometry',()=>{
  const model=house().siteModel!.value;
  expect(model.parts.filter(p=>p.id?.startsWith('post-doors-'))).toHaveLength(2);
  expect(model.parts.filter(p=>p.kind==='column'&&p.mat==='postPillar')).toHaveLength(4);
  const posts=siteGeometry(house())!.buffers.get('metal')!;
  for(let i=0;i<posts.n.length;i+=3)expect(Math.hypot(posts.n[i],posts.n[i+1],posts.n[i+2])).toBeCloseTo(1);
  const glazing=([1985,2005,2025] as const).map(year=>{
    const b=buildingModelsAt(data,year).find(b=>b.id===id)!;
    expect(!!sitePalette(model,year).postBoard.legend).toBe(year===2005);
    return b.towerDetail!.value.loggias!.openShare!;
  });
  expect(glazing[0]).toBeGreaterThan(glazing[1]);expect(glazing[1]).toBeGreaterThan(glazing[2]);
  expect(house().towerDetail!.value.loggias!.openShare).toBe(.15);
 });
 it('joins both eastern stair axes to the boulevard and keeps tree trunks out of the paving',()=>{
  for(const year of [1985,2005,2025] as const){
   const paths=spacesAt(data,year).filter(s=>s.id.startsWith('sirenevy15-east-'));
   expect(paths.length).toBe(2);
   for(const s of paths){
    const granite=s.id.includes('granite');
    for(const d of [granite?7.51:5.01,12,18,23])expect(inPolygon(edgePoint(house(),2,granite?30.65:12.5,d),s.points)).toBe(true);
    for(const t of data.environment!.trees.filter(t=>(t.from??1985)<=year&&(t.to??2025)>=year))expect(inPolygon(t.position,s.points),t.id).toBe(false);
    if(year===2025){
      const uv=spaceGround(s)[0].surfaceUV!;
      expect(uv(...s.points[0])[1]).toBeCloseTo(0);expect(uv(...s.points[3])[1]).toBeCloseTo(1);
    }
   }
  }
 });
 it('keeps the shared paving outlines identical across eras with era finishes',()=>{
  const outline=(year:1985|2005|2025)=>spacesAt(data,year).filter(s=>s.id.startsWith('sirenevy15-')).map(s=>JSON.stringify(s.points));
  expect(outline(1985)).toEqual(outline(2025));expect(outline(2005)).toEqual(outline(2025));
  expect(new Set([1985,2005,2025].map(y=>spacesAt(data,y as 1985).find(s=>s.id.startsWith('sirenevy15-east-granite'))!.style)).size).toBe(3);
  // Yard asphalt is one shared outline; it is a convention, never a dated road period.
  for(const year of [1985,2005,2025] as const)expect(spacesAt(data,year).filter(s=>s.style==='asphalt'&&s.id.startsWith('sirenevy15-')).length).toBe(3);
  expect(roadsAt(data,1985).some(r=>r.id.startsWith('sirenevy15-'))).toBe(false);
 });
 it('lowers the west court and keeps the boulevard and north strip at original ground',()=>{
  const b=house(),west=edgePoint(b,6,14,6),east=edgePoint(b,2,22,8),north=edgePoint(b,6,-2,1.5);
  expect(originalTerrainHeight(...west)-terrainHeight(...west)).toBeGreaterThan(.6);
  expect(originalTerrainHeight(...east)-terrainHeight(...east)).toBeLessThan(.02);
  expect(originalTerrainHeight(...north)-terrainHeight(...north)).toBeLessThan(.02);
  // Paving above the stair must not straddle the cut boundary (it would dip).
  for(const p of spacesAt(data,2025).find(s=>s.id==='sirenevy15-nw-stair-top-2025')!.points)expect(originalTerrainHeight(...p)-terrainHeight(...p)).toBeLessThan(.01);
 });
 it('has walkable landings at the raised ground storey and plausible stair rises',()=>{
  const b=house(),g=siteGeometry(b)!,base=buildingDatum(b).base,at=(p:Point)=>siteSurface(g,...p,stripHeight);
  for(const [edge,s,d] of [[6,14,1.2],[2,30.65,5.5]] as const)expect(at(edgePoint(b,edge,s,d))).toBeCloseTo(base+.6,3);
  // West porch: 9 risers; the raised main boulevard stair has10.
  const westRise=(base+.6-terrainHeight(...edgePoint(b,6,13.8,5.2)))/9,eastRise=(base+1.55-terrainHeight(...edgePoint(b,2,12.5,5.1)))/10;
  expect(westRise).toBeGreaterThan(.12);expect(westRise).toBeLessThan(.18);
  expect(eastRise).toBeGreaterThan(.11);expect(eastRise).toBeLessThan(.17);
  // North-west stair climbs from the forecourt to the original ground north of the house.
  const bottom=at(edgePoint(b,6,1.55,1.5))!,top=at(edgePoint(b,6,-.1,1.5))!;
  expect(top-bottom).toBeGreaterThan(.5);expect(Math.abs(top-terrainHeight(...edgePoint(b,6,-.8,1.5)))).toBeLessThan(.05);
  // Side ramp descends along the facade to the court.
  const r0=at(edgePoint(b,6,17.6,1.6))!,r1=at(edgePoint(b,6,24.4,1.6))!;expect(r0-r1).toBeGreaterThan(1);
 });

 it('separates the high boulevard/service level from the sunken basement door',()=>{
  const b=house(),g=siteGeometry(b)!,base=buildingDatum(b).base;
  const at=(edge:number,s:number,d:number)=>siteSurface(g,...edgePoint(b,edge,s,d),stripHeight)!-base;
  expect(at(2,12.5,1)).toBeCloseTo(1.55,3);
  expect(at(1,8.5,2)).toBeCloseTo(1.55,3);
  expect(at(5,7.5,1.5)).toBeCloseTo(1.55,3);
  expect(at(2,30.65,5.5)).toBeCloseTo(.6,3);
  expect(at(2,30.65,1.8)).toBeCloseTo(-.85,3);
  const descent=[4.8,4,3.2,2.3].map(d=>at(2,30.65,d));
  expect(descent.every((h,i)=>!i||h<descent[i-1])).toBe(true);
  // Five-metre vehicle ramp rises continuously to its full-width turning platform.
  const road=[-12,-6,0,4.7].map(s=>at(1,s,7.5));
  expect(road.every((h,i)=>!i||h>road[i-1])).toBe(true);
  expect(at(1,4.7,7.5)).toBeCloseTo(1.55,1);
  const body=b.siteModel!.value.parts.find(p=>p.id==='south-car-ramp')!;
  expect(body.kind==='ramp'&&body.across[1]-body.across[0]).toBeCloseTo(5,6);
 });
 it('keeps the canopies below the first loggia slab and the old generic porch out of the scene',()=>{
  const b=house(),base=buildingDatum(b).base,slab=base+buildingProfile(b).levels[1];
  for(const p of b.siteModel!.value.parts)if(p.kind==='box'&&!p.onGround)expect(base+p.y[1],JSON.stringify(p)).toBeLessThanOrEqual(slab+.005);
  for(const e of b.entrances!.value){expect(entranceSurface(b,e,...e.position)).toBeNull();expect(entranceColliders(b,e,2025)).toEqual([]);}
 });
 it('leaves every door landing, stair and ramp free of colliders',()=>{
  const b=house(),g=siteGeometry(b)!;
  const free=(p:Point)=>!g.colliders.some(c=>inPolygon(p,c.polygon));
  for(const [edge,s,d] of [[6,14,1.2],[6,13.8,4],[6,21,1.65],[6,4,1.5],[6,.8,1.5],[2,12.5,1],[2,12,2.6],[2,30.65,2.5],[2,30.65,4.2],[1,8.5,1],[1,8.5,2.4]] as const)expect(free(edgePoint(b,edge,s,d)),`${edge}:${s},${d}`).toBe(true);
  expect(g.colliders.some(c=>c.id.includes('site-wall-south-drive-north'))).toBe(true);
 });
 it('keeps the walled drive clear of the mapped service road',()=>{
  const b=house(),road=data.roads.find(r=>r.id==='osm-way-41817335')!;
  const walls=b.siteModel!.value.walls!.filter(w=>w.id.startsWith('south-drive'));
  const dist=(p:Point,a:Point,c:Point)=>{const dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
  for(const w of walls)for(const p of w.points)expect(Math.min(...road.points.slice(1).map((q,i)=>dist(p,road.points[i],q)))).toBeGreaterThan(road.width/2+.3);
 });
});

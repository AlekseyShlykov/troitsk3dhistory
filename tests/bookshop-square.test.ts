import {describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Batches} from '../src/environment/batch';
import {bookshopMaterials} from '../src/environment/bookshop-materials';
import {renderBookshop} from '../src/environment/render-bookshop';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import plan from '../data/overrides/bookshop-square.json';
import {bookshopSquare,squarePoint,squareLocal,galleryRise} from '../src/environment/bookshop-square';
import {stripHeight} from '../src/environment/surfaces';
import {resolveSurfaces} from '../src/environment/surface-layout';
import {landmarksAt,spacesAt} from '../src/timeline/environment';
import {installElevation} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {CollisionWorld} from '../src/player/collision';
import type {WorldData,Year} from '../src/world/types';

const data=raw as unknown as WorldData;
installElevation(dem);
const space=(year:Year)=>spacesAt(data,year).find(s=>s.id==='bookshop-plaza-'+year)!;
const model=(year:Year)=>bookshopSquare(space(year),year);

describe('Сиреневый бульвар · площадь у Книжника',()=>{
  it('combines slats, stone, water and flower colours in one static mesh',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),batches=new Batches(scene,[]);
    try{
      const standIn=new StandardMaterial('test',scene);
      const palette=bookshopMaterials(scene,{metal:standIn,plinth:standIn,trim:standIn,panelGlass:standIn},2025);
      renderBookshop(scene,model(2025),{tint:palette.tint,get:()=>standIn},batches);
      expect(batches.meshes.map(m=>m.name).sort()).toEqual(['bookshop-facing','bookshop-paint','bookshop-panelGlass','bookshop-redBrick']);
      const paint=batches.meshes.find(m=>m.name==='bookshop-paint')!;
      expect(paint.getVerticesData('color')?.length).toBe(paint.getTotalVertices()*4);
      expect(paint.getTotalIndices()/3).toBeLessThan(8000);
    }finally{scene.dispose();engine.dispose();}
  });
  for(const year of [1985,2005,2025] as const)it('retains the evidence limits, clear walks and ramp grades in '+year,()=>{
    const p=space(year),m=model(year);
    expect(p.confidence).toBe('inferred');
    for(const id of p.evidence)expect(data.evidence.find(e=>e.id===id)?.license,id).toBeTruthy();
    expect(landmarksAt(data,year).some(l=>plan.replace.includes(l.id))).toBe(false);
    const wall=new CollisionWorld();wall.colliders=m.colliders;
    const floor=resolveSurfaces(m.layers).layers.flatMap(l=>l.quads);
    const height=(u:number,v:number)=>{
      const xz=squarePoint(u,v);
      return Math.max(...floor.map(q=>stripHeight(q,...xz)??-Infinity))-terrainHeight(...xz)-p.lift;
    };
    for(let v=-13;v<40;v+=.4){
      for(const u of [-7.8,17.1])expect(wall.isFree(squarePoint(u,v)),u+' / '+v).toBe(true);
    }
    for(let u=-30;u<19;u+=.4)expect(wall.isFree(squarePoint(u,-13.6))).toBe(true);
    for(const t of plan.terraces){
      const u=t.front+t.direction*(t.steps*t.tread+.82);
      for(const f of [.01,.25,.5,.75,.99]){
        const south=t.start-t.ramp*(1-f),north=t.end+t.ramp*(1-f);
        expect(height(u,south)).toBeCloseTo(t.height*f+galleryRise(u,south),2);
        expect(height(u,north)).toBeCloseTo(t.height*f+galleryRise(u,north),2);
      }
      for(let i=0;i<t.steps;i++)
        expect(height(t.front+t.direction*(i+.5)*t.tread,16)).toBeCloseTo(t.height*(i+1)/t.steps+galleryRise(u,16),2);
    }
    expect(height(0,11)).toBeCloseTo(0,2);
    expect(height(12.15,11)).toBeCloseTo(.16,2);
    expect(height(17.1,11)).toBeCloseTo(.32,2);
    expect(m.parts.some(p=>p.mat==='pool')).toBe(year===2025);
    expect(m.parts.some(p=>p.mat==='boards')).toBe(year===2005);
    expect(m.layers[0].material).toBe(({1985:'slabs',2005:'aged',2025:'grey'})[year]);
  });

  it('only carries the high 2005 deck and its usable side stair, with no dance apron',()=>{
    const {decks,colliders}=model(2005),[top,...steps]=decks;
    expect(model(1985).decks).toHaveLength(0);expect(model(2025).decks).toHaveLength(0);
    expect(steps).toHaveLength(plan.eras[2005].stage.stairs);
    const wall=new CollisionWorld();wall.colliders=colliders;
    for(const [i,t] of steps.entries()){
      const [x,z]=t.points[0],[a,b]=t.points[3];
      expect(wall.isFree([(x+a)/2,(z+b)/2])).toBe(true);
      const rise=t.heights[0]-(steps[i-1]?.heights[0]??terrainHeight(x,z)+.08+plan.galleryGrade.rise);
      expect(rise).toBeGreaterThan(.13);expect(rise).toBeLessThan(.2);
    }
    expect(top.heights[0]).toBe(steps.at(-1)!.heights[0]);
    expect(top.heights[0]-terrainHeight(...squarePoint(7,20))-.08).toBeCloseTo(1.48,2);
    expect(stripHeight(top,...squarePoint(7,13))).toBeNull();
    expect(wall.isFree(squarePoint(7,17.4))).toBe(false);
    expect(wall.isFree(squarePoint(7,13))).toBe(true);
  });

  it('aligns the inlay and grid with the shop after clipping',()=>{
    const {layers}=resolveSurfaces(model(2025).layers);
    const sample=(u:number,v:number)=>layers.find(l=>l.quads.some(q=>stripHeight(q,...squarePoint(u,v))!==null));
    expect(sample(1.2,12.4)?.material).toBe('carpet');
    expect(sample(17,12.7)?.material).toBe('grey');
    expect(sample(13.45,7)?.material).toBe('band');
    const [u,v]=plan.medallion,centre=sample(u,v);
    expect(centre?.material).toBe('inlay');
    for(const t of centre!.quads[0].surfaceUV!(...squarePoint(u,v)))expect(t).toBeCloseTo(.5,6);
    expect(squareLocal(...squarePoint(-7,13))[0]).toBeCloseTo(-7,6);
  });
});

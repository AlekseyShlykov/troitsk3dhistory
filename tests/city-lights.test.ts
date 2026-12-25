import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {lightSurface,type Lighting,type StreetMap} from '../src/environment/illumination';
import {World} from '../src/world/world';
import type {WorldData} from '../src/world/types';
import {hash} from '../src/world/math';
import {cottageGeometry} from '../src/buildings/cottage';
import {FIRST,RANKS,REPEATS,rankPanes,windowRank} from '../src/buildings/window-ranks';
import {windowActivity} from '../src/environment/climate';
import raw from '../public/data/world.json';

/** The parts of the city that this needs: how a piece of building work ends, and how a year is given up. */
interface Works {step<T>(work:()=>T):T;closing():Generator<void>;sweep():void;mats:Record<string,StandardMaterial>;thaw():void}
let engine:NullEngine,scene:Scene,world:World,works:Works;
const light:Lighting={night:1,wet:0,day:0,modern:1,windows:.4};
beforeEach(()=>{
  engine=new NullEngine();scene=new Scene(engine);
  world=new World(scene,{meta:{bounds:[0,0,1,1],playableAreas:[]}} as unknown as WorldData);
  world.onMaterial=m=>lightSurface(m,light,{} as StreetMap);
  works=world as unknown as Works;works.mats={};
});
afterEach(()=>{scene.dispose();engine.dispose();});
const plugins=(m:StandardMaterial)=>['StreetLighting','RoomLighting'].filter(name=>m.pluginManager?.getPlugin(name));

describe('light of the hour on city materials',()=>{
  it('reaches paving and windows before the work that made them is over',()=>{
    const [asphalt,windows,balcony,roof]=works.step(()=>{
      const list=['ground-asphalt','facade-2025-panel-0','balcony-glass','roof'].map(name=>new StandardMaterial(name,scene));
      // No canvas here: the name of the mask is what counts.
      list[1].emissiveTexture={name:'lit-facade-2025-panel-0',getTextureMatrix(){}} as unknown as DynamicTexture;
      return list;
    });
    // No waiting: Babylon announces new materials only in a later task.
    expect(plugins(asphalt)).toEqual(['StreetLighting']);
    expect(plugins(windows)).toEqual(['RoomLighting']);
    expect(plugins(balcony)).toEqual(['RoomLighting']);
    expect(plugins(roof)).toEqual([]);
    windows.emissiveTexture=null;
  });
  it('lets the engine skip checks of finished materials, except the lamps that follow the clock',()=>{
    const [wall,lamp]=works.step(()=>['wall','lamp-diffuser'].map(name=>new StandardMaterial(name,scene)));
    expect([wall.checkReadyOnlyOnce,lamp.checkReadyOnlyOnce]).toEqual([true,false]);
    works.thaw();expect(wall.checkReadyOnlyOnce).toBe(false);
  });
  it('leaves materials of others alone and gives up its own with the year',()=>{
    const jacket=new StandardMaterial('jacket',scene);
    const first=works.step(()=>new StandardMaterial('ground-asphalt',scene));
    works.step(()=>{});
    expect(plugins(first)).toEqual(['StreetLighting']);
    for(const _ of works.closing()){/* to the end */}
    expect(scene.materials).toContain(jacket);expect(scene.materials).not.toContain(first);
  });
  it('sweeps out what nothing on display uses',()=>{
    const [used,idle]=works.step(()=>['used','idle'].map(name=>new StandardMaterial(name,scene)));
    MeshBuilder.CreateBox('house',{},scene).material=used;
    works.sweep();
    expect(scene.materials).toContain(used);expect(scene.materials).not.toContain(idle);
  });
});

describe('windows that go dark one after another',()=>{
  /** What the shader reads back from a texture coordinate. */
  const pane=(u:number,tile=1)=>Math.floor(u/tile/REPEATS)-FIRST;
  const data=raw as unknown as WorldData;
  it('spreads the windows of one house over the night',()=>{
    for(const id of ['a','b','c']){
      const ranks=Array.from({length:200},(_,i)=>windowRank(hash(id),i));
      expect(Math.min(...ranks)).toBeGreaterThanOrEqual(0);expect(Math.max(...ranks)).toBeLessThan(RANKS);
      expect(new Set(ranks).size).toBeGreaterThan(24);
      // The share that is lit follows the clock: many at ten, few at four.
      const lit=(hour:number)=>ranks.filter(r=>(r+.5)/RANKS<windowActivity(hour)).length/ranks.length;
      expect(lit(22)).toBeGreaterThan(lit(1));expect(lit(1)).toBeGreaterThan(lit(4));expect(lit(4)).toBeLessThan(.12);
    }
  });
  it('numbers the glass of private houses and nothing else',()=>{
    let several=0;
    for(const b of data.buildings.filter(b=>b.cottage).slice(0,150)){
      const {lines:g}=cottageGeometry(b,2025),numbers=new Set<number>();
      for(let k=0;k<g.uv.length/2;k++){
        // Glass is the only bluish grey of these houses' palette.
        const glass=Math.abs(g.c[k*4]-0x46/255)<1e-6&&Math.abs(g.c[k*4+2]-0x5c/255)<1e-6,n=pane(g.uv[k*2]);
        expect(n>=0).toBe(glass);if(glass)numbers.add(n);
      }
      if(numbers.size>1)several++;
    }
    // Sheds and garages among them have no windows at all.
    expect(several).toBeGreaterThan(100);
  });
  it('keeps the picture of a pane and tells a long strip from a room',()=>{
    const box=(length:number)=>Array.from({length:6},()=>[0,0,length,0,length,1.4,0,1.4]).flat(),uv=[...box(1.2),...box(30)],out=rankPanes(uv,hash('x'),2);
    for(let k=0;k<uv.length;k++){const shift=(out[k]-uv[k])/2;expect(Math.abs(shift-Math.round(shift))).toBeLessThan(1/2048);}
    expect(pane(out[0],2)).toBeLessThan(RANKS);expect(pane(out[48],2)).toBeGreaterThanOrEqual(RANKS);
    for(let k=0;k<48;k+=2)expect(pane(out[k],2)).toBe(pane(out[0],2));
    for(let k=48;k<96;k+=2)expect(pane(out[k],2)).toBe(pane(out[48],2));
  });
  it('gives glass finishes the night light and leaves walls without it',()=>{
    const [glass,cottage,wall]=works.step(()=>['era-finish-glass','cottage-lines','era-finish-brick'].map(name=>new StandardMaterial(name,scene)));
    // The recipe marks its glass when the material is painted, before the step ends.
    const marked=works.step(()=>{const m=new StandardMaterial('site-glass',scene);m.metadata={panes:2};return m;});
    expect([glass,cottage,wall,marked].map(m=>!!m.pluginManager?.getPlugin('PaneLighting'))).toEqual([false,true,false,true]);
  });
});

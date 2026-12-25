import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe,expect,it,vi} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {inside,nearby,scopeOf,type Scope} from '../src/editor/edit-scope';
import {applyMapEdits,emptyEdits,pristineOf,type MapEdit} from '../src/editor/map-edits';
import {GroundLoader,type CityFiles,type EraGround} from '../src/environment/ground-loader';
import {sectorRect} from '../src/environment/sector';
import {World} from '../src/world/world';
import {patchCity,type CityPatch,type PatchJob} from '../src/world/patch-city';
import type {Layout} from '../src/world/layout';
import type {Elevation,WorldData,Year} from '../src/world/types';

const read=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'));
const world=read('world') as WorldData,dem=read('elevation') as Elevation;
/** The draft that kept a visitor waiting for 203 seconds on 25 December 2026. */
const wood:MapEdit={id:'w',op:'add',kind:'forest',years:[2025],points:[[603.67,496],[562.98,446.28],[582.83,467.05],[604.28,494.56]],created:''};
const walk:MapEdit={id:'p',op:'add',kind:'footway',years:[1985,2025],points:[[300,20],[340,40]],created:''};
const rub:MapEdit={id:'e',op:'erase',target:'all',years:[2025],circles:[[-19,26,6]],created:''};

describe('places changed in the map editor',()=>{
  it('are none when the browser shows what the city was built with, or another year was edited',()=>{
    expect(scopeOf([],[],2025)).toBeUndefined();expect(scopeOf([wood],[structuredClone(wood)],2025)).toBeUndefined();
    expect(scopeOf([wood],[],2005)).toBeUndefined();expect(scopeOf([wood],[],1985)).toBeUndefined();
  });
  it('need no new ground for a wood or a hedge',()=>{
    const scope=scopeOf([wood,{...wood,id:'h',kind:'hedge'},{...rub,target:'forest'}],[],2025)!;
    expect(scope.sectors).toEqual([]);expect(inside(scope.areas,590,470)).toBe(true);expect(inside(scope.areas,700,470)).toBe(false);
  });
  it('are the squares around a way, also when a published edit was taken back',()=>{
    expect(scopeOf([walk],[],1985)!.sectors.sort()).toEqual(['0:-1','0:0','1:-1','1:0']);
    expect(scopeOf([],[walk],2025)).toEqual(scopeOf([walk],[],2025));
  });
  it('are worked out from what stands near them, not from the whole city',()=>{
    const crop=nearby(world,scopeOf([wood],[],2025)!.areas);
    expect(crop.buildings.length).toBeLessThan(world.buildings.length/20);expect(crop.roads.length).toBeLessThan(world.roads.length/10);
    expect(crop.meta).toBe(world.meta);expect(crop.environment!.fleet).toBe(world.environment!.fleet);
    expect(crop.environment!.lightRuns!.length).toBe(world.environment!.lightRuns!.length);
  });
});

describe('a square laid out by itself',()=>{
  const nothing:Layout={trees:{at:[],kind:[],height:[],withheld:[]},lamps:[],globes:[],cars:[]};
  const lay=(data:WorldData,sectors:string[],layout=nothing)=>{
    const areas=sectors.map(sectorRect);return patchCity({data:nearby(data,areas),dem,year:1985,patch:{scope:{sectors,areas},layout}});
  };
  it('is the same as in a larger piece of the city, and joins the finished layout without a change',()=>{
    const alone=lay(world,['0:-1']),both=lay(world,['0:-1','0:0']);
    expect(alone.sectors.map(s=>s[0])).toEqual(['0:-1']);
    const same=both.sectors.find(s=>s[0]==='0:-1')![1];
    for(const [i,column] of alone.sectors[0][1].columns.entries())expect(Buffer.compare(Buffer.from(column.buffer),Buffer.from(same.columns[i].buffer))).toBe(0);
    expect(alone.layout.trees.at.length).toBeGreaterThan(50);
    expect(lay(world,['0:-1'],both.layout).layout).toEqual({...both.layout,lamps:expect.arrayContaining(both.layout.lamps)});
  },60000);
  it('shows a new walk',()=>{
    const data=structuredClone(world);applyMapEdits(data,pristineOf(data),{...emptyEdits(),edits:[walk]});
    const faces=(p:CityPatch)=>p.sectors[0][1].chunks.filter(c=>c.material==='sidewalk').reduce((n,c)=>n+c.faces,0);
    expect(faces(lay(data,['1:0']))).toBeGreaterThan(faces(lay(world,['1:0'])));
  },60000);
});

describe('squares ahead of the walk',()=>{
  it('are fetched once, however often the walker looks around',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),city=new World(scene,{meta:{bounds:[-2000,-2000,2000,2000],playableAreas:[]}} as unknown as WorldData);
    const asked:string[]=[],sectors=new Set<string>(),units=new Map<string,unknown>();
    for(let i=-7;i<7;i++)for(let j=-7;j<7;j++){
      const key=i+':'+j;sectors.add(key);units.set(key,{key,reach:sectorRect(key),contents:{buildings:[]},square:true,state:'away',meshes:[],casters:[],thin:[]});
    }
    const inner=city as unknown as {era:unknown;units:unknown;focus(at:number[],distance:number):void;work(budget:number):boolean};
    inner.units=units;inner.era={sectors,sector:(key:string)=>{asked.push(key);return new Promise(()=>{});}};
    for(let i=0;i<30;i++){inner.focus([-19,26],250);inner.work(1000);}
    expect(asked.length).toBeGreaterThan(20);expect(asked.length).toBe(new Set(asked).size);
    scene.dispose();engine.dispose();
  });
});

describe('loading with a draft of the map',()=>{
  const layout:Layout={trees:{at:[1],kind:[0],height:[1],withheld:[]},lamps:[],globes:[],cars:[]};
  const houses=()=>undefined,file=()=>({} as never),published:EraGround={sectors:new Set(['0:0','1:0']),layout,sector:async()=>file,houses};
  type Inner=Pick<GroundLoader,'get'|'complete'|'invalidate'>&{published:unknown;patched(year:Year,era:EraGround,scope:Scope,data:WorldData,dem:Elevation):Promise<EraGround>};
  const loader=(work:(job:PatchJob)=>Promise<CityPatch>)=>{
    const g=new GroundLoader(Promise.resolve({data:world,dem,stamp:'',mapEdits:emptyEdits(),builtEdits:emptyEdits()} as CityFiles),work) as unknown as Inner;
    g.published=async()=>published;return g;
  };
  it('keeps the finished houses and every square that was not edited',async()=>{
    const fresh={...layout,trees:{...layout.trees,at:[1,2]}},ground={chunks:[],columns:[new Int32Array(),new Int32Array(),new Int32Array(),new Float32Array(),new Uint32Array(),new Uint32Array(),new Uint8Array()]} as never;
    const work=vi.fn(async(_job:PatchJob):Promise<CityPatch>=>({sectors:[['1:0',ground]],layout:fresh}));
    const era=await loader(work).patched(2025,published,scopeOf([walk],[],2025)!,world,dem);
    expect(era.houses).toBe(houses);expect(era.layout).toBe(fresh);expect(era.edited!.same).toBe(false);expect(await era.sector('0:0')).toBe(file);
    expect((await era.sector('1:0'))().sector).toBe('1:0');expect(work.mock.calls[0][0].data.buildings.length).toBeLessThan(world.buildings.length/5);
  });
  it('says when a draft changes nothing, so that nothing is built again for it',async()=>{
    const era=await loader(async()=>({sectors:[],layout:structuredClone(layout)})).patched(2025,published,scopeOf([wood],[],2025)!,world,dem);
    expect(era.edited!.same).toBe(true);
  });
  it('never makes a year wait for the draft',()=>{
    // A year is asked for in one place, and that way does not lead through the worker.
    const source=readFileSync('src/environment/ground-loader.ts','utf8'),get=source.slice(source.indexOf('  get(year:Year)'),source.indexOf('  /** The year with the places changed'));
    expect(get).toContain('this.published(year)');expect(get).not.toMatch(/amended|patched|complete\(/);
    const main=readFileSync('src/main.ts','utf8');
    expect(main.match(/grounds\.complete\(/g)).toHaveLength(1);expect(main).not.toMatch(/world\.open\([^)]*complete/);
  });
  it('never lays the ground out on the page itself',()=>{
    const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):e.name.endsWith('.ts')?[join(dir,e.name)]:[]);
    const users=(name:string)=>files('src').filter(f=>new RegExp(`^import (?!type ).*/${name}'`,'m').test(readFileSync(f,'utf8'))||readFileSync(f,'utf8').includes(`import('./${name}')`)).map(f=>f.split('/').at(-1));
    expect(users('ground-bake')).toEqual(['patch-city.ts']);expect(users('patch-city')).toEqual(['patch-worker.ts']);expect(users('patch-worker')).toEqual([]);
  });
});

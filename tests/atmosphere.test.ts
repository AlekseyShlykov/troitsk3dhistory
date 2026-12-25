import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Batches} from '../src/environment/batch';
import raw from '../public/data/world.json';
import plan from '../data/overrides/street-lighting.json';
import evidence from '../data/processed/evidence/street-lighting.json';
import {advanceHour,clockText,minutesOfDay,daylight,weatherTypes,windowActivity} from '../src/environment/climate';
import {lampLayout} from '../src/environment/lamp-layout';
import {roadClearance} from '../src/environment/generator';
import {roadsAt} from '../src/timeline/environment';
import {dashSpans,paintGeometry} from '../src/environment/road-markings';
import {streetGround} from '../src/environment/street-ground';
import type {WorldData,Road} from '../src/world/types';

const data=raw as unknown as WorldData;
it('preserves flat entrance canopies when simplifying leafy tree crowns',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[];
  try{
    const b=new Batches(scene,meshes),mat=new StandardMaterial('test',scene);
    b.add('entry-canopy-slabs','box',mat,Vector3.Zero(),Vector3.One());
    b.add('observed-canopy-birch','sphere',mat,Vector3.One(),Vector3.One());
    b.finish();
    expect(meshes[0].getTotalIndices()).toBe(36);
    expect(meshes[0].isVerticesDataPresent('color')).toBe(false);
    expect(meshes[1].getTotalIndices()).toBe(48*3);
    expect(meshes[1].isVerticesDataPresent('color')).toBe(true);
  }finally{scene.dispose();engine.dispose();}
});
describe('independent summer clock',()=>{
  it('advances ten minutes per second and wraps in 144 real seconds',()=>{
    expect(clockText(advanceHour(23+55/60,1))).toBe('00:05');
    expect(advanceHour(23,12)).toBeCloseTo(1);
    expect(advanceHour(7,144)).toBeCloseTo(7);
    expect(clockText(23.5)).toBe('23:30');
    expect(clockText(0)).toBe('00:00');
    for(let i=0;i<1440;i++)expect(minutesOfDay(i/60)).toBe(i);
  });
  it('sleeps gradually across midnight and wakes at six independently of street lamps',()=>{
    for(let i=22*60;i<29*60;i++)expect(windowActivity(i/60)).toBeGreaterThan(windowActivity((i+1)/60));
    expect(windowActivity(24)).toBe(windowActivity(0));
    expect(windowActivity(5)).toBeGreaterThan(0);
    expect(windowActivity(6)).toBeGreaterThan(windowActivity(5.8));
    expect(windowActivity(7)).toBeGreaterThan(windowActivity(6));
    expect(windowActivity(7.5)).toBeGreaterThan(0);
  });
  it('leaves every window dark by day, from eight in the morning till dusk',()=>{
    for(let i=8*60;i<=19*60;i++)expect(windowActivity(i/60)).toBe(0);
    // The first lamps in the rooms come on as the daylight goes.
    for(let h=0;h<24;h+=.125)if(h>12&&windowActivity(h)>.01)expect(daylight(h,'sunny').day).toBeLessThan(.6);
    expect(windowActivity(21)).toBeGreaterThan(.2);
  });
  it('keeps sunrise, lamps and rainfall independent of the historical year',()=>{
    for(const weather of weatherTypes){
      expect(daylight(23,weather).lamps).toBe(1);
      expect(daylight(10,weather).lamps).toBe(0);
      expect(daylight(12,weather).rain).toBe(Number(weather==='rain'));
      for(let h=0;h<24;h+=.125){
        const {day,lamps,dusk}=daylight(h,weather);
        expect([day,lamps,dusk].every(v=>v>=0&&v<=1)).toBe(true);
      }
    }
  });
});
describe('lamp reconstruction',()=>{
  it('keeps review URLs, actual proxy years and placement assumptions separate',()=>{
    for(const p of [...plan.runs,...plan.points]){
      const group=evidence.groups[p.basis as keyof typeof evidence.groups];
      expect(group.references.every(v=>v.url.startsWith('https://')&&!!v.license)).toBe(true);
    }
    expect(evidence.groups.october.references.some(v=>v.year===2010)).toBe(true);
    expect(evidence.groups.bookshop.references.some(v=>v.year===1985)).toBe(true);
  });
  for(const year of [1985,2005,2025] as const)it('uses supported roads and keeps paths open in '+year,()=>{
    const list=lampLayout(data,year,()=>true),clear=roadClearance(roadsAt(data,year),.42);
    expect(list.length).toBeGreaterThan(30);
    expect(list.every(p=>clear(p.position))).toBe(true);
    // Runs read from photographs name their own poles; the rest follows the general plan of the era.
    const runs=(data.environment!.lightRuns??[]).map(r=>'light-'+r.route+'-'),general=list.filter(p=>!runs.some(k=>p.id.startsWith(k)));
    expect(general.some(p=>p.style==='paired')).toBe(year===2025);
    expect(general.some(p=>p.style==='lantern')).toBe(year!==2025);
    expect(general.some(p=>p.style==='reverse')).toBe(year!==2025); // 1985 twin-armed avenue poles (PastVu 1984)
    expect(list).toEqual(lampLayout(data,year,()=>true));
    expect(lampLayout(data,year,()=>false)).toEqual([]);
  });
  it('removes a whole run with an edited street',()=>{
    const edited={...data,environment:{...data.environment!,removed_ids:['osm-way-47521029']}};
    expect(lampLayout(edited,2025,()=>true).some(p=>p.id.startsWith('light-osm-way-47521029-'))).toBe(false);
  });
});
describe('ground-following paint and kerbs',()=>{
  it('continues a dash across a node and handles short segments in a gap',()=>{
    expect(dashSpans(0,2)).toEqual([[0,2]]);
    expect(dashSpans(2,2)).toEqual([[0,1]]);
    expect(dashSpans(4,4)).toEqual([]);
    expect(dashSpans(8,3)).toEqual([[1,3]]);
  });
  it('keeps the edges on the actual slope and the centre line away from the crossing',()=>{
    const road:Road={id:'r',kind:'secondary',name:'',width:8,points:[[0,-7],[0,0],[0,7]],periods:[{year:2025,confidence:'inferred',evidence:['test'],note:''}]};
    const world={...data,roads:[road],environment:{...data.environment!,parkingAreas:[],paths:[],
      roadMarkings:[{...data.environment!.roadMarkings![0],route:'r',center:'solid',edges:false,from:2025,to:2025}],
      crossings:[{...data.environment!.crossings![0],position:[0,0],yaw:0,length:8,from:2025,to:2025}]}} as WorldData;
    const ground=(x:number,z:number)=>.03*x+.05*z;
    const g=paintGeometry(world,2025,ground);
    expect(g.positions.length).toBeGreaterThan(24);
    for(let i=0;i<g.positions.length;i+=3){
      const [x,y,z]=g.positions.slice(i,i+3);
      expect(y-ground(x,z)).toBeCloseTo(.009,6);
      if(Math.abs(x)<.1)expect(Math.abs(z)).toBeGreaterThanOrEqual(1.79);
    }
    expect(paintGeometry(world,1985,ground).indices).toEqual([]);
  });
  it('holds a kerb joint at the same station after clipping at a junction',()=>{
    const straight:Road={id:'test',name:'',kind:'secondary',width:6,points:[[0,0],[0,20]],crossSection:{kerbSides:['left']}};
    const {layers}=streetGround([straight,{...straight,id:'cross',width:3.3,points:[[-15,5],[15,5]]}]);
    const kerb=layers.find(l=>l.id==='test-curb-left')!;
    expect(kerb.quads.length).toBeGreaterThan(0);
    for(const q of kerb.quads)for(const p of q.points)expect(q.surfaceUV!(...p)[0]).toBeCloseTo(p[1]/4,5);
  });
});

import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import {installElevation,installTerrainCuts} from '../src/world/elevation';
import {inPolygon,terrainHeight} from '../src/world/math';
import {damDeck,waterAt,waterColliders,waterGeometry} from '../src/environment/water';
import {roadsAt} from '../src/timeline/environment';
import type {Elevation,WorldData} from '../src/world/types';

const data=JSON.parse(readFileSync('public/data/world.json','utf8')) as WorldData,dem=JSON.parse(readFileSync('public/data/elevation.json','utf8')) as Elevation;
const body=(id:string)=>data.environment!.water!.find(w=>w.id===id)!,level=(id:string)=>body(id).level!-dem.reference;
beforeAll(()=>{installElevation(dem);installTerrainCuts([]);});

describe('the Desna',()=>{
  it('is the same river in every era',()=>{
    for(const year of [1985,2005,2025] as const)expect(waterAt(data,year).map(w=>w.id)).toEqual(expect.arrayContaining(['desna-pond','desna-lower','desna-dam','stream-troitsky']));
  });
  it('fills a basin whose banks rise out of the water',()=>{
    const pond=body('desna-pond'),y=level('desna-pond'),ring=pond.shore!;
    let wet=0,all=0;
    for(let x=440;x<980;x+=12)for(let z=2780;z<3060;z+=12)if(inPolygon([x,z],ring)){all++;if(terrainHeight(x,z)<y)wet++;}
    expect(all).toBeGreaterThan(150);expect(wet/all).toBeGreaterThan(.7); // the rest is the island
    // The sheet ends under its bank, never in the air (the weir holds its own edge).
    for(const p of pond.points){if(p[0]>978||p[1]>3200)continue;expect(terrainHeight(...p)).toBeGreaterThan(y-.15);}
  });
  it('faces every water triangle upwards',()=>{
    for(const w of data.environment!.water!.filter(w=>w.kind!=='dam')){
      const {positions:p,indices:t}=waterGeometry(w);
      for(let i=0;i<t.length;i+=3){
        const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3];
        expect((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2])).toBeLessThanOrEqual(1e-6);
      }
    }
  });
  it('keeps the crest of the weir and the road bank free to walk',()=>{
    const solids=data.environment!.water!.flatMap(w=>waterColliders(w)),deck=damDeck(body('desna-dam'));
    for(const q of deck){
      const p:[number,number]=[(q.points[0][0]+q.points[3][0])/2,(q.points[0][1]+q.points[3][1])/2];
      expect(solids.every(s=>s.top<=q.heights[0]||!inPolygon(p,s.polygon))).toBe(true);
    }
    for(const year of [1985,2005,2025] as const)for(const r of roadsAt(data,year)){
      if(!['secondary','tertiary','residential','service','unclassified'].includes(r.kind))continue;
      for(const p of r.points)expect(solids.some(s=>inPolygon(p,s.polygon)&&s.top>terrainHeight(...p)),r.id+' '+p).toBe(false);
    }
  });
  it('lets a walker onto the piers and over the footbridge of each year',()=>{
    for(const year of [1985,2005,2025] as const){
      const water=waterAt(data,year),solids=water.flatMap(w=>waterColliders(w,year)).filter(s=>s.id==='desna-pond');
      // The raft and the staging by the islet lie off the bank on the image of 2004–2007.
      const piers=water.filter(w=>w.kind==='pier'&&!w.rails!.includes('S')&&!['desna-raft-05','desna-jetty-05-a'].includes(w.id));
      expect(piers.map(p=>p.id)).toEqual(year===1985?['desna-jetty-85']:year===2005?['desna-pier-north','desna-beach-deck-05','desna-jetty-05-b','desna-jetty-05-c','desna-jetty-05-d']:['desna-bridge','desna-pier-south','desna-pier-red','desna-pier-north','desna-beach-deck','desna-beach-deck-2','desna-north-platform','desna-north-jetty']);
      for(const w of piers){
        const y=w.level!-dem.reference,[a,b]=w.points;
        // The bank covers the start of the deck, so there is no step up.
        expect(terrainHeight(...a),w.id).toBeGreaterThan(y-.02);
        for(let t=0;t<=.97;t+=.02){const p:[number,number]=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];expect(solids.some(s=>inPolygon(p,s.polygon)),w.id+' '+t).toBe(false);}
      }
      expect(solids.some(s=>inPolygon([900,2800],s.polygon))).toBe(true);
    }
  });
});

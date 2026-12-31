import {stageAt} from '../src/timeline/snapshot';
import sites from '../data/overrides/sites-2026-12-21.json';
import boulevard from '../data/overrides/sirenevy-boulevard.json';
import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {installElevation,sampleElevation} from '../src/world/elevation';
import {terrainHeight,inPolygon,inLand} from '../src/world/math';
import {makeTerrain} from '../src/environment/generator';
import {roadsAt,landAt,supportedIn} from '../src/timeline/environment';
import {buildingProfile} from '../src/buildings/profile';
import {entranceDesign,entryRise} from '../src/buildings/entrance';
import {snapshot} from '../src/timeline/snapshot';
import raw from '../public/data/world.json';
import {standingNear} from './helpers/near';
import dem from '../public/data/elevation.json';
import sourceDem from '../data/processed/geography/elevation-fabdem.json';
import type {WorldData,Year} from '../src/world/types';
const data=raw as unknown as WorldData;

describe('georeferenced elevation and visible ground',()=>{
  it('covers the entire expanded playable map with source terrain and a buffer',()=>{
    expect(dem.x0).toBeLessThan(data.meta.bounds[0]-60);expect(dem.z0).toBeLessThan(data.meta.bounds[1]-60);
    expect(dem.x0+(dem.columns-1)*dem.step).toBeGreaterThan(data.meta.bounds[2]+60);
    expect(dem.z0+(dem.rows-1)*dem.step).toBeGreaterThan(data.meta.bounds[3]+60);
  });
  it('retains source resolution, absolute datum and non-synthetic local heights',()=>{
    expect(dem.sourceResolutionMetres).toBe(30);expect(dem.verticalDatum).toContain('EGM2008');
    // The Desna valley (2026-12-22 extension) lies just below 150 m.
    expect(dem.heights.length).toBe(dem.rows*dem.columns);expect(dem.min).toBeGreaterThan(145);expect(dem.max).toBeLessThan(250);
    installElevation(dem);expect(terrainHeight(0,0)).toBeCloseTo(0,6);
    expect(sampleElevation(dem,0,0)).toBeCloseTo(dem.reference,3);
  });
  it('matches physics to the rendered triangles, whose normals face upward',()=>{
    installElevation(dem);const engine=new NullEngine(),scene=new Scene(engine);
    const mesh=makeTerrain(scene,data.meta.bounds,new StandardMaterial('ground',scene));
    const positions=mesh.getVerticesData('position')!,normals=mesh.getVerticesData('normal')!,indices=mesh.getIndices()!;
    expect(normals.filter((_,i)=>i%3===1).every(y=>y>0)).toBe(true);
    for(let t=0;t<indices.length;t+=597) {
      const a=indices[t]*3,b=indices[t+1]*3,c=indices[t+2]*3;
      const x=positions[a]*.2+positions[b]*.3+positions[c]*.5,z=positions[a+2]*.2+positions[b+2]*.3+positions[c+2]*.5;
      expect(terrainHeight(x,z)).toBeCloseTo(positions[a+1]*.2+positions[b+1]*.3+positions[c+1]*.5,4);
    }
    scene.dispose();engine.dispose();
  });
  it('keeps metre scale and source heights while removing unsupported DEM foundation spikes',()=>{
    expect(dem.conditioning.verticalScale).toBe(1);expect(dem.conditioning.horizontalScale).toBe(1);
    expect(dem.conditioning.confidence).toBe('inferred');expect(sourceDem.step).toBe(20);
    const b=data.buildings.find(b=>b.id==='osm-way-116967651')!;
    const range=(grid:typeof sourceDem)=>{const values=b.footprint.map(p=>sampleElevation(grid,...p));return Math.max(...values)-Math.min(...values);};
    expect(range(dem)).toBeLessThan(range(sourceDem)*.4);
    expect(dem.min).toBeGreaterThanOrEqual(sourceDem.min);expect(dem.max).toBeLessThanOrEqual(sourceDem.max);
  });
});
describe('positive period-specific landscape evidence',()=>{
  it('keeps photographic trees and new west-side references within their evidenced periods',()=>{
    const ids=new Set(data.evidence.map(e=>e.id)),standing=new Map([1985,2005,2025].map(y=>[y,standingNear(data.buildings,y as Year)]));
    expect(data.environment!.trees.length).toBeGreaterThanOrEqual(38);
    for(const tree of data.environment!.trees) {
      // sp-/pk-/sh-/ls-/pi-: five-street photo review 2026-12-19 (planted through the same zones).
      if(tree.id.startsWith('district22-old-tree-')){
        expect(tree.to).toBe(tree.from);
        expect([1985,2005]).toContain(tree.from);
        expect(tree.evidence?.some(id=>/^district22-\d+$/.test(id))).toBe(true);
        expect(tree.confidence).toBe('inferred');
      }else if(tree.id.startsWith('g85-')){
        expect([tree.from,tree.to,tree.confidence]).toEqual([1985,1985,'inferred']);
        expect(tree.evidence?.some(id=>id.startsWith('g85-')||/^(sp|pk|sh|ls|pi|dec21|kw|kn|tx|dr|fz|aq|mv|in|gd)-/.test(id)||id.startsWith('okt-pastvu-')||id.startsWith('okt-ne-')||id==='landsat-1985')).toBe(true);
      }else if(tree.id.startsWith('g05-')||tree.id.startsWith('g25-')){
        // 2005 greenery pass and the Октябрьский NE review (2026-12-18): one era per planted tree.
        const year=tree.id.startsWith('g05-')?2005:2025;
        expect([tree.from,tree.to,tree.confidence]).toEqual([year,year,'inferred']);
        expect(tree.evidence?.some(id=>id.startsWith('g05-')||/^(sp|pk|sh|ls|pi|dec21|kw|kn|tx|dr|fz|aq|mv|in|gd)-/.test(id)||id.startsWith('okt-ne-')),tree.id).toBe(true);
      }else if(tree.id.startsWith('c17-')){
        expect(tree.from).toBe(tree.to);
        expect(tree.evidence?.some(id=>id.startsWith('c17-'))).toBe(true);
        expect(tree.confidence).toBe('inferred');
      }else if(tree.id.startsWith('yards-')){
        expect(tree.from).toBe(tree.to);
        expect(tree.evidence?.some(id=>id.startsWith('yards-'))).toBe(true);
        expect(tree.confidence).toBe('inferred');
      }else if(tree.id.startsWith('d16-')){
        expect(tree.confidence).toBe('inferred');
        if(tree.id.startsWith('d16-birch-'))expect([tree.from,tree.to]).toEqual([1985,2005]);
        else expect(tree.to).toBe(2025);
      }else if(tree.id.startsWith('sirenevy-blv-')){
        const group=boulevard.trees.find(g=>tree.evidence?.includes(g.ref))!;
        expect([tree.from,tree.to]).toEqual([group.from,group.to]);
        expect(tree.confidence).toBe('inferred');
        // Four boulevard limes by the pool were re-measured on the 2012–2025 panoramas (2026-12-16).
        if(tree.evidence?.includes('pool17-panoramas-2012-2025'))expect(group.points.some(p=>p[0]===tree.position[0]&&p[1]===tree.position[1]),tree.id).toBe(true);
        else if(['sirenevy-blv-617606-5','sirenevy-blv-1079399-7'].includes(tree.id)){
          expect(tree.evidence).toContain('dec21-owner');
          expect(tree.position).toEqual(sites.s15Lawn);
        }else expect(group.points).toContainEqual([...tree.position,tree.height]);
      }else if(tree.id.startsWith('sun-tree-')){
        expect([tree.from,tree.to]).toEqual([tree.evidence?.includes('sun-10-2010')?2005:2025,2025]);
        expect(tree.confidence).toBe('inferred');
      }else if(tree.id.startsWith('s15-tree-2005-')){
        expect([tree.from,tree.to]).toEqual([2005,2005]);
        expect(tree.evidence).toContain('pastvu-1080597');expect(tree.confidence).toBe('inferred');
      }else if(tree.id.startsWith('era-2010-proxy-')){
        expect(tree.from).toBe(2005);expect(tree.to).toBe(2005);
        expect(tree.evidence).toContain('era-panorama-2010-review');expect(tree.confidence).toBe('inferred');
      }else if(/^(market|school1|school3|school5)-/.test(tree.id)){
        // School and market grounds reviewed 2026-12-15: dated by photographs or panoramas.
        expect(tree.evidence!.some(id=>/^(pastvu-(market|school)|market-panoramas|school\d-panoramas)/.test(id)),tree.id).toBe(true);
        expect(tree.confidence).toBe('inferred');expect(tree.from).toBeLessThanOrEqual(tree.to!);
      }else if(/^(polyclinic5|kidclinic5|whitehouse|sirenevy8|druzhba)-/.test(tree.id)){
        // Civic grounds reviewed 2026-12-16 (polyclinic, children's clinic, administration, Сиреневый 8).
        expect(tree.evidence!.some(id=>/^(pastvu-(polyclinic5|kidclinic5|whitehouse|sirenevy8|boiler)|(polyclinic5|kidclinic5|whitehouse|sirenevy8|boiler)-panoramas)/.test(id)),tree.id).toBe(true);
        expect(tree.confidence).toBe('inferred');expect(tree.from).toBeLessThanOrEqual(tree.to!);
      }else if(/^(kg1|kg4|kg9|pool17|s11a)-/.test(tree.id)){
        // Kindergarten, pool and Сиреневый 11 grounds reviewed 2026-12-16: dated by photographs or panoramas.
        expect(tree.evidence!.some(id=>/^(kg1-west-fence|pastvu-(kg\d|pool17|sirenevy11a)|(kg\d|pool17|sirenevy11)-panoramas)/.test(id)),tree.id).toBe(true);
        expect(tree.confidence).toBe('inferred');expect(tree.from).toBeLessThanOrEqual(tree.to!);
      }else if(/^izmiran7-/.test(tree.id)){
        // The wood on the ИЗМИРАН ground, by photographs of 1975 and 1985 and panoramas (owner 2026-12-31).
        expect(tree.evidence).toContain('owner-izmiran7-trees-2026-12-31');expect(tree.evidence!.some(id=>/^izmiran7-(photographs|panoramas)/.test(id)),tree.id).toBe(true);
        expect(tree.confidence).toBe('inferred');expect(tree.from).toBe(tree.to);
      }else if(/^sirenevy1-/.test(tree.id)){
        // Сиреневый 1 grounds reviewed 2026-12-16: dated by 1977–2000 photographs or 2010–2025 panoramas.
        expect(tree.evidence!.some(id=>/^(pastvu-sirenevy1-|sirenevy1-panoramas)/.test(id)),tree.id).toBe(true);
        expect(tree.confidence).toBe('inferred');expect(tree.from).toBeLessThanOrEqual(tree.to!);
      }else{expect(tree.from).toBe(2025);expect(tree.to).toBe(2025);}
      expect(tree.evidence!.length).toBeGreaterThan(0);
      expect(tree.evidence!.filter(id=>!ids.has(id))).toEqual([]);
      // Only houses standing in the tree's own period (demolished 1-515 houses predate 2025 trees).
      expect(standing.get(tree.from!)!(tree.position).some(b=>inPolygon(tree.position,b.footprint)),tree.id).toBe(false);
    }
    // TP 502 is shown in every era by owner statement; other manual references stay out of 1985.
    // School 1 outbuildings are dated by 1985 photographs (review 2026-12-15).
    // Kindergarten annexes, verandas, links and sheds are dated by 1975–1987 photographs (review 2026-12-16).
    const kindergarten=snapshot(data,1985).filter(b=>/^reference-kg\d-/.test(b.id));
    expect(kindergarten.length).toBe(27);
    for(const b of kindergarten)expect(b.presencePeriods!.find(p=>p.year===1985)!.evidence.some(id=>/^pastvu-kg\d-/.test(id)),b.id).toBe(true);
    expect(snapshot(data,1985).filter(b=>b.id.startsWith('reference-')&&!/^reference-kg\d-/.test(b.id)).map(b=>b.id).sort()).toEqual(['reference-autobase-shed-0','reference-autobase-shed-1', // PastVu 721133 (Nov 1984)
      'reference-boiler-pump-house','reference-boiler-stacks',...Array.from({length:6},(_,i)=>'reference-metal-'+i),
      'reference-okt-ravine-garages-0','reference-okt-ravine-garages-1', // ГСК на овраге, aerial 1984 and PastVu 1981–88
      'reference-school1-garages','reference-school1-shed','reference-tp-502']);
    // 2005: pavilion seen in a 2010 panorama, ventilation structure by the owner's low-rise rule.
    expect(snapshot(data,2005).filter(b=>b.id.startsWith('reference-')).every(b=>b.presencePeriods?.some(p=>p.year===2005))).toBe(true);
    const pavilion=snapshot(data,2025).find(b=>b.id==='reference-pavilion-12a')!;
    expect(pavilion.floors.value).toBe(1);expect(pavilion.height.value).toBeLessThan(4.5);expect(pavilion.completed.value).toBeNull();
  },60000);
  it('never backdates an undated feature or a modern cycleway',()=>{
    expect(supportedIn([{periods:undefined}],1985)).toEqual([]);
    const cycle=data.roads.find(r=>r.id==='osm-way-144315521')!;
    expect(roadsAt(data,1985).some(r=>r.id===cycle.id)).toBe(false);
    expect(roadsAt(data,2025).some(r=>r.id===cycle.id)).toBe(true);
    expect(roadsAt(data,2005).every(r=>r.periods?.some(p=>p.year===2005&&p.evidence.some(id=>r.id.startsWith('district22-')?id.startsWith('district22-'):r.id.startsWith('review21-trail-')?id.startsWith('dec21-'):['municipal-2004','troitsk-plan-2002','sirenevy-2005-newspaper','owner-historical-access-2026','era-panorama-2010-review','owner-2005-paths-2026','owner-tower-path-continuity-2026','owner-era-ground-grove-2026','pastvu-school3-1977-1999','school3-panoramas-2010-2025','pastvu-school5-1978-2000','pastvu-market-1984-2000','owner-review-2026-12-15','okt-pastvu-2000','okt-ne-2000','okt-ne-2005-aerial'].includes(id)||/^(kw|kn|tx|dr|fz|gf|aq|mv|in|gd)-/.test(id))))).toBe(true);
  });
  it('keeps the years different and preserves unknown historical footpath coverage',()=>{
    expect(roadsAt(data,2025).length).toBeGreaterThan(roadsAt(data,1985).length);
    expect(roadsAt(data,1985).some(r=>r.id==='historical-east-sidewalk')).toBe(true);
    expect(roadsAt(data,2005).some(r=>r.id==='historical-east-sidewalk')).toBe(true);
    const wood=(year:1985|2005|2025)=>landAt(data,year).filter(l=>l.kind==='wood');
    expect(wood(1985).some(l=>l.id.startsWith('woodland-1985'))).toBe(true);
    expect(wood(2005).some(l=>l.id.startsWith('woodland-2005'))).toBe(true);
    expect(wood(2025).some(l=>l.id.startsWith('osm-relation-1639716'))).toBe(true);
  });
  it('does not copy the wider modern road into the two-lane historical street',()=>{
    const main=(year:1985|2005|2025)=>roadsAt(data,year).find(r=>r.id==='osm-way-47521029')!;
    const original=data.roads.find(r=>r.id==='osm-way-47521029')!.width;
    // Kerb to kerb: 1984 aerial with a 1979 photograph; panoramas of 2010 and 2015.
    expect(main(1985).width).toBe(10);expect(main(2005).width).toBe(11);
    expect(main(2025).width).toBeGreaterThan(main(2005).width);
    expect(data.roads.find(r=>r.id==='osm-way-47521029')!.width).toBe(original);
  });
  it('retains forest clearings as holes and resolves all displayed evidence IDs',()=>{
    const clearing={points:[[0,0],[10,0],[10,10],[0,10]] as [number,number][],holes:[[[4,4],[6,4],[6,6],[4,6]]] as [number,number][][]};
    expect(inLand([5,5],clearing)).toBe(false);expect(inLand([2,2],clearing)).toBe(true);
    const ids=new Set(data.evidence.map(e=>e.id));
    for(const f of [...data.roads,...data.land,...data.environment!.paths])for(const p of f.periods??[]) {
      expect(p.evidence.length).toBeGreaterThan(0);for(const id of p.evidence)expect(ids.has(id),id).toBe(true);
    }
  });
});
describe('building proportions and observed entrance counts',()=>{
  it('uses exactly one vertical interval per floor and includes the rooftop in total height',()=>{
    for(const b of data.buildings.filter(b=>b.verticalProfile)) {
      const p=buildingProfile(b);expect(p.levels.length).toBe(b.floors.value+1);
      expect(p.levels.every((y,i)=>i===0||y>p.levels[i-1])).toBe(true);
      expect(p.totalHeight).toBeCloseTo(b.height.value,8);
      expect(p.bodyHeight).toBeLessThanOrEqual(p.totalHeight);expect(p.totalHeight-p.bodyHeight).toBeCloseTo(p.technicalHeight,8);
      expect(b.height.confidence).not.toBe('verified');
    }
  });
  it('does not substitute clear ceiling height for floor-to-floor pitch',()=>{
    const b=data.buildings.find(b=>b.id==='osm-way-44104617')!,v=b.verticalProfile!.value;
    expect(v.floorHeights[0]).toBeGreaterThan(v.clearHeight!);
    const tower=data.buildings.find(b=>b.id==='osm-way-44104622')!;
    expect(buildingProfile(tower).totalHeight).toBeGreaterThan(buildingProfile(b).totalHeight);
    expect(tower.verticalProfile!.value.floorHeights[0]).toBeGreaterThan(tower.verticalProfile!.value.clearHeight!);
    expect(tower.verticalProfile!.value.plinth).toBeGreaterThan(b.verticalProfile!.value.plinth);
  });
  it('distinguishes multiple exterior doors from the passport staircase count',()=>{
    for(const [id,count] of [['44104617',3],['116967651',5],['116967650',3],['44104622',2],['44104623',2]] as const) {
      const b=data.buildings.find(b=>b.id==='osm-way-'+id)!;expect(b.entrances!.value.length).toBe(count);
      for(const e of b.entrances!.value){expect(Math.hypot(...e.normal)).toBeCloseTo(1,5);expect(inPolygon([e.position[0]+e.normal[0],e.position[1]+e.normal[1]],b.footprint)).toBe(false);}
    }
  });
  it('distinguishes low panel thresholds from raised tower stairs and the return ramp',()=>{
    const get=(id:string)=>data.buildings.find(b=>b.id==='osm-way-'+id)!;
    const panel=entranceDesign(get('44104617')),stair=entranceDesign(get('44104622')),ramp=entranceDesign(get('44104623'),get('44104623').entrances!.value[1]);
    expect(panel.kind).toBe('panel-vestibule');expect(entryRise(panel,0,.8)).toBeLessThan(.15);
    expect(entryRise(stair,0,1)).toBeGreaterThan(1);expect(entryRise(stair,5,1)).toBeNull();
    expect(stair.landingHeight/stair.steps).toBeLessThan(.2);
    expect(entryRise(ramp,-8,1.6)).toBeCloseTo(entryRise(ramp,-8,2.8)!,6);
    expect(entryRise(ramp,-2,1.6)).toBeCloseTo(ramp.landingHeight);expect(entryRise(ramp,-2,2.8)).toBe(0);
    expect(get('44104622').entrances!.value[0].normal[0]).toBeLessThan(0);
    expect(get('44104623').entrances!.value[0].normal[0]).toBeLessThan(0);
    for(const id of ['44104622','44104623']) {
      const b=get(id);expect(b.entrances!.value[1].normal[0]).toBeGreaterThan(0);expect(b.stairwells!.value).toBe(1);
    }
    expect(get('44104622').entrances!.value[1].design!.roundOpening).toBe(true);
    expect(get('44104623').entrances!.value[1].design!.roundOpening).toBe(false);
  });
});

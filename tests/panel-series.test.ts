import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Batches} from '../src/environment/batch';
import raw from '../public/data/world.json';
import type {Building,WorldData} from '../src/world/types';
const houses=(raw as unknown as WorldData).buildings.filter((b:Building)=>b.panelDetail);

describe('II-57 model bindings',()=>{
  it('keeps every twelve-storey address linked to its own footprint and entrances',()=>{
    expect(houses).toHaveLength(11);
    expect(houses.every(b=>b.floors.value===12&&b.panelDetail?.value.from===2025)).toBe(true);
    for(const b of houses){
      const spec=b.panelDetail!.value;
      expect(spec.facades.some(f=>f.side==='entrance')).toBe(true);
      for(const face of spec.facades.filter(f=>f.side==='entrance')){
        const a=b.footprint[face.edge],p=b.footprint[(face.edge+1)%b.footprint.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);
        const doorFractions=(b.entrances?.value??[]).map(e=>{
          const dx=e.position[0]-a[0],dz=e.position[1]-a[1];
          return {f:(dx*(p[0]-a[0])+dz*(p[1]-a[1]))/len**2,d:Math.abs(dx*(p[1]-a[1])-dz*(p[0]-a[0]))/len};
        }).filter(e=>e.d<.15&&e.f>0&&e.f<1).map(e=>e.f).sort((a,b)=>a-b);
        expect(doorFractions).toHaveLength(face.sections);
        for(const [i,f] of face.stairFractions!.entries())expect(f).toBeCloseTo(doorFractions[i],5);
      }
    }
    expect(houses.find(b=>b.address==='Солнечная улица, 6')?.panelDetail?.value.facades[0].sections).toBe(5);
    expect(houses.find(b=>b.address==='Солнечная улица, 8')?.panelDetail?.value.facades[0].sections).toBe(3);
    expect((raw as unknown as WorldData).buildings.filter(b=>b.floors.value===16&&b.panelDetail)).toHaveLength(0);
  });
  it('keeps individual window and balcony bays apart on each present-day elevation',()=>{
    for(const b of houses)for(const face of b.panelDetail!.value.facades){
      const a=b.footprint[face.edge],p=b.footprint[(face.edge+1)%b.footprint.length],length=Math.hypot(p[0]-a[0],p[1]-a[1]);
      const windows=b.facadeWindows!.value.find(f=>f.edge===face.edge)!.columns;
      const bal=b.appearance!.value.balconyColumns!.find(f=>f.edge===face.edge)!;
      expect(bal.fractions).toHaveLength(face.sections*(face.side==='rear'?4:2));
      expect(windows.filter(c=>c.offsets.length===1)).toHaveLength(face.sections*(face.side==='rear'?3:4));
      for(const f of bal.fractions)for(const c of windows.filter(c=>c.offsets.length===1))
        expect(Math.abs(f-c.fraction)*length).toBeGreaterThan((bal.width!+c.width)/2-.05);
    }
  });
  it('forms end pairs, four-balcony internal groups and three windows between them on every rear edge',()=>{
    for(const b of houses)for(const face of b.panelDetail!.value.facades.filter(f=>f.side==='rear')){
      const bal=b.appearance!.value.balconyColumns!.find(f=>f.edge===face.edge)!;
      const windows=b.facadeWindows!.value.find(f=>f.edge===face.edge)!.columns;
      expect(bal.shapes!.slice(0,2)).toEqual(['rectangular','slope-right']);
      expect(bal.shapes!.slice(-2)).toEqual(['slope-left','rectangular']);
      for(let section=0;section<face.sections;section++){
        const lo=bal.fractions[section*4+1],hi=bal.fractions[section*4+2];
        expect(windows.filter(w=>w.fraction>lo&&w.fraction<hi)).toHaveLength(3);
        if(section)expect(bal.shapes!.slice(section*4-2,section*4+2)).toEqual(['slope-left','rectangular','rectangular','slope-right']);
      }
    }
  });
  it('gives an angled balcony a diagonal full-width front and mirrors the opposite end',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[];
    const batch=new Batches(scene,meshes),mat=new StandardMaterial('front',scene);
    for(const side of ['left','right'] as const)batch.add('rear-'+side,`panel-slope-${side}`,mat,Vector3.Zero(),new Vector3(3,.14,1));
    batch.finish();
    const left=meshes[0].getVerticesData('position')!,right=meshes[1].getVerticesData('position')!;
    expect(left[6]).toBe(.5);expect(left[9]).toBe(-.5);
    expect(left[8]).toBe(.5);expect(left[11]).toBeCloseTo(-.1);
    expect(right[8]).toBeCloseTo(-.1);expect(right[11]).toBe(.5);
    scene.dispose();engine.dispose();
  });
  it('builds a real tapered balcony slab rather than a rectangular decal',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[];
    const batch=new Batches(scene,meshes),mat=new StandardMaterial('slab',scene);
    batch.add('panel-test-left','panel-wedge-left',mat,new Vector3(0,0,0),new Vector3(3,.14,1),0);
    batch.finish();const slab=meshes[0],p=slab.getVerticesData('position')!;
    expect(slab.getTotalVertices()).toBe(8);
    expect(slab.getTotalIndices()).toBe(36);
    expect(p[0]).toBe(-.5);
    expect(p[9]).toBeGreaterThan(-.5);
    scene.dispose();engine.dispose();
  });
});

import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {panelAssetFor,panelPlacement,panelGeometry,panelFoundation,panelShadowParts,type PanelAssets} from '../src/buildings/imported-panel';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {outwardNormal} from '../src/world/math';
import type {WorldData,Building} from '../src/world/types';
import world from '../public/data/world.json';
const data=world as unknown as WorldData;
const assets:PanelAssets=Object.fromEntries([3,5].map(s=>[s,JSON.parse(readFileSync(`public/assets/buildings/ii57/ii57-${s}sections-12floors.json`,'utf8'))]));
const houses=data.buildings.filter(b=>b.modelAsset);

describe('adapted CC BY II-57 shells',()=>{
  it('uses the supplied model only at the five selected modern twelve-storey houses',()=>{
    expect(houses.map(b=>b.address).sort()).toEqual([2,4,6,8,14].map(n=>'Солнечная улица, '+n).sort());
    for(const b of data.buildings){
      expect(!!panelAssetFor(b,2025,assets)).toBe(houses.includes(b));
      expect(panelAssetFor(b,1985,assets)).toBeUndefined();expect(panelAssetFor(b,2005,assets)).toBeUndefined();
      expect(panelAssetFor(b,2025,{})).toBeUndefined();
    }
    expect(panelAssetFor(houses.find(b=>b.address.endsWith(', 6'))!,2025,assets)?.sections).toBe(5);
  });
  it('fits core corners and all staircase bays to the existing footprint and entrances',()=>{
    for(const b of houses){
      const asset=panelAssetFor(b,2025,assets)!,place=panelPlacement(b,asset),edge=b.panelDetail!.value.facades.find(f=>f.side==='entrance')!.edge;
      for(const [x,z,index] of [[asset.core.xMin,asset.frontZ,edge],[asset.core.xMax,asset.frontZ,(edge+1)%4],[asset.core.xMin,asset.core.zMin,(edge+3)%4],[asset.core.xMax,asset.core.zMin,(edge+2)%4]]){
        const p=place(x,0,z);expect(p[0]).toBeCloseTo(b.footprint[index][0],5);expect(p[2]).toBeCloseTo(b.footprint[index][1],5);
      }
      const a=b.footprint[edge],p=b.footprint[(edge+1)%4];
      for(const [i,door] of asset.doors.entries()){
        const placed=place(door.x,asset.plinth,asset.frontZ),f=b.panelDetail!.value.facades.find(f=>f.side==='entrance')!.stairFractions![i];
        expect(placed[0]).toBeCloseTo(a[0]+(p[0]-a[0])*f,5);expect(placed[2]).toBeCloseTo(a[1]+(p[1]-a[1])*f,5);
      }
    }
  });
  it('retains the twelve 2.8m floor intervals and the existing total height',()=>{
    for(const b of houses){
      const asset=panelAssetFor(b,2025,assets)!,place=panelPlacement(b,asset),{base}=buildingDatum(b),profile=buildingProfile(b);
      for(let floor=0;floor<=12;floor++)expect(place(0,asset.plinth+floor*asset.floorPitch,0)[1]-base).toBeCloseTo(profile.levels[floor],6);
      expect(place(0,asset.bodyHeight,0)[1]-base).toBeCloseTo(profile.bodyHeight,6);
      expect(place(0,asset.totalHeight,0)[1]-base).toBeCloseTo(36,6);
    }
  });
  it('lights the front outward for either footprint winding instead of lighting the inside',()=>{
    const b=houses[0],asset=assets[3]!;
    const reversed:Building={...b,footprint:[...b.footprint].reverse(),panelDetail:{...b.panelDetail!,value:{...b.panelDetail!.value,facades:b.panelDetail!.value.facades.map(f=>({...f,edge:(2-f.edge+4)%4,stairFractions:f.stairFractions?.map(x=>1-x).reverse()}))}}};
    for(const house of [b,reversed]){
      const part={material:0,positions:[-1,2,asset.frontZ,1,2,asset.frontZ,1,3,asset.frontZ,-1,3,asset.frontZ],normals:[0,0,1,0,0,1,0,0,1,0,0,1],indices:[0,1,2,0,2,3]};
      const geometry=panelGeometry(house,asset,part),edge=house.panelDetail!.value.facades.find(f=>f.side==='entrance')!.edge,[nx,nz]=outwardNormal(house.footprint,edge);
      for(let i=0;i<4;i++)expect(geometry.normals[i*3]*nx+geometry.normals[i*3+2]*nz).toBeGreaterThan(.999);
    }
  });
  it('preserves the shared prepared arrays across repeated placed copies',()=>{
    const b=houses[0],asset=assets[3]!,part=asset.parts[1],before=JSON.stringify(part);
    const a=panelGeometry(b,asset,part),c=panelGeometry(b,asset,part);
    expect(a.positions).toEqual(c.positions);expect(a.normals.every(Number.isFinite)).toBe(true);
    expect(a.uvs).toEqual(part.uvs);expect(JSON.stringify(part)).toBe(before);
  });
  it('extends the foundation below the lowest terrain corner without overlaying the facade',()=>{
    for(const b of houses){
      const asset=panelAssetFor(b,2025,assets)!,{base,bottom}=buildingDatum(b),geometry=panelGeometry(b,asset,panelFoundation(b,asset));
      const ys=geometry.positions.filter((_,i)=>i%3===1);
      expect(Math.min(...ys)).toBeCloseTo(bottom,6);expect(Math.max(...ys)).toBeCloseTo(base,6);
    }
  });
  it('keeps shadows on main walls while preventing thin projecting balcony self-shadow stripes',()=>{
    for(const asset of Object.values(assets)){
      const parts=panelShadowParts(asset),source=asset.parts[0],walls=parts.filter(p=>p.material===0);
      expect(walls).toHaveLength(2);expect(walls.find(p=>p.receiveShadows===false)!.indices.length).toBeGreaterThan(0);
      expect(walls.flatMap(p=>p.indices).sort((a,b)=>a-b)).toEqual([...source.indices].sort((a,b)=>a-b));
      const shell=walls.find(p=>p.receiveShadows!==false)!;
      expect(shell.indices.every(i=>shell.positions[i*3+2]<=asset.core.zMax+.03&&shell.positions[i*3+2]>=asset.core.zMin-.03)).toBe(true);
    }
  });
});

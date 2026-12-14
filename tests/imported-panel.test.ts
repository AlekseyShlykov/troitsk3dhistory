import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {panelAssetFor,panelBlocks,panelPlacement,panelGeometry,panelFoundation,panelShadowParts,panelJoinGeometry,windowAtlasUV,type PanelAssets} from '../src/buildings/imported-panel';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {outwardNormal} from '../src/world/math';
import type {WorldData,Building} from '../src/world/types';
import world from '../public/data/world.json';
const data=world as unknown as WorldData;
const assets:PanelAssets=Object.fromEntries([3,5].map(s=>[s,JSON.parse(readFileSync(`public/assets/buildings/ii57/ii57-${s}sections-12floors.json`,'utf8'))]));
const houses=data.buildings.filter(b=>b.modelAsset);

describe('adapted CC BY II-57 shells',()=>{
  for(const s of [3,5] as const)it('keeps every triangle inside a single light mask on the '+s+'-section asset',()=>{
    const {uvs,indices}=assets[s]!.parts.find(p=>p.material===1)!;
    const uv2=windowAtlasUV(uvs!,indices,63);
    const cell=(i:number)=>Math.round(4*uv2[2*i]-uvs![2*i])+4*Math.round(4*uv2[2*i+1]-uvs![2*i+1]);
    expect(new Set(indices.map(cell)).size).toBe(16);
    expect(indices.every((i,k)=>cell(i)===cell(indices[k-k%3]))).toBe(true);
  });
  it('covers every reviewed twelve-storey panel building, with a modern-only gate',()=>{
    expect(houses).toHaveLength(11);
    expect(houses.map(b=>b.id).sort()).toEqual(data.buildings.filter(b=>b.floors.value===12&&b.panelDetail).map(b=>b.id).sort());
    for(const b of data.buildings){
      expect(!!panelAssetFor(b,2025,assets)).toBe(houses.includes(b));
      expect(panelAssetFor(b,1985,assets)).toBeUndefined();expect(panelAssetFor(b,2005,assets)).toBeUndefined();
      expect(panelAssetFor(b,2025,{})).toBeUndefined();
    }
    expect(panelAssetFor(houses.find(b=>b.address.endsWith(', 6'))!,2025,assets)?.sections).toBe(5);
  });
  it('fits core corners and all staircase bays to the existing footprint and entrances',()=>{
    for(const b of houses){
      const asset=panelAssetFor(b,2025,assets)!;
      for(const block of panelBlocks(b)){
      const place=panelPlacement(b,asset,block),edge=block.entranceEdge;
      for(const [x,z,index] of [[asset.core.xMin,asset.frontZ,block.corners[0]],[asset.core.xMax,asset.frontZ,block.corners[1]],[asset.core.xMin,asset.core.zMin,block.corners[3]],[asset.core.xMax,asset.core.zMin,block.corners[2]]]){
        const p=place(x,0,z);expect(p[0]).toBeCloseTo(b.footprint[index][0],5);expect(p[2]).toBeCloseTo(b.footprint[index][1],5);
      }
      const a=b.footprint[edge],p=b.footprint[(edge+1)%b.footprint.length];
      for(const [i,door] of asset.doors.entries()){
        const placed=place(door.x,asset.plinth,asset.frontZ),f=b.panelDetail!.value.facades.find(f=>f.side==='entrance'&&f.edge===edge)!.stairFractions![i];
        expect(placed[0]).toBeCloseTo(a[0]+(p[0]-a[0])*f,5);expect(placed[2]).toBeCloseTo(a[1]+(p[1]-a[1])*f,5);
        expect(b.entrances!.value.some(e=>Math.hypot(e.position[0]-placed[0],e.position[1]-placed[2])<.002)).toBe(true);
      }
      }
    }
  });
  it('retains the twelve 2.8m floor intervals and the existing total height',()=>{
    for(const b of houses){
      const asset=panelAssetFor(b,2025,assets)!,place=panelPlacement(b,asset),{base}=buildingDatum(b),profile=buildingProfile(b);
      for(let floor=0;floor<=12;floor++)expect(place(0,asset.plinth+floor*asset.floorPitch,0)[1]-base).toBeCloseTo(profile.levels[floor],6);
      expect(place(0,asset.bodyHeight,0)[1]-base).toBeCloseTo(profile.bodyHeight,6);
      expect(place(0,asset.totalHeight,0)[1]-base).toBeCloseTo(profile.totalHeight,6);
    }
  });
  it('lights the front outward for either footprint winding instead of lighting the inside',()=>{
    const b=houses.find(b=>b.address==='Солнечная улица, 4')!,asset=assets[3]!;
    const reversed:Building={...b,footprint:[...b.footprint].reverse(),panelDetail:{...b.panelDetail!,value:{...b.panelDetail!.value,facades:b.panelDetail!.value.facades.map(f=>({...f,edge:(2-f.edge+4)%4,stairFractions:f.stairFractions?.map(x=>1-x).reverse()}))}}};
    for(const house of [b,reversed]){
      const part={material:0,positions:[-1,2,asset.frontZ,1,2,asset.frontZ,1,3,asset.frontZ,-1,3,asset.frontZ],normals:[0,0,1,0,0,1,0,0,1,0,0,1],indices:[0,1,2,0,2,3]};
      const geometry=panelGeometry(house,asset,part),edge=house.panelDetail!.value.facades.find(f=>f.side==='entrance')!.edge,[nx,nz]=outwardNormal(house.footprint,edge);
      for(let i=0;i<4;i++)expect(geometry.normals[i*3]*nx+geometry.normals[i*3+2]*nz).toBeGreaterThan(.999);
    }
  });
  it('requires complete, ordered per-block entrance mappings and rejects unrelated twelve-storey boxes',()=>{
    const b=houses.find(b=>b.address==='Центральная улица, 30')!;
    expect(panelBlocks(b)).toHaveLength(2);
    expect(panelAssetFor({...b,modelAsset:undefined},2025,assets)).toBeUndefined();
    const value=b.modelAsset!.value;
    for(const blocks of [value.blocks!.slice(0,1),[value.blocks![0],value.blocks![0]],[{...value.blocks![0],corners:[0,1,2,999] as [number,number,number,number]},value.blocks![1]]]){
      expect(panelAssetFor({...b,modelAsset:{...b.modelAsset!,value:{...value,blocks}}},2025,assets)).toBeUndefined();
    }
    const face=b.panelDetail!.value.facades[0];
    const malformed={...b,panelDetail:{...b.panelDetail!,value:{...b.panelDetail!.value,facades:[{...face,stairFractions:[.5,.4,.8]},...b.panelDetail!.value.facades.slice(1)]}}};
    expect(panelAssetFor(malformed,2025,assets)).toBeUndefined();
  });
  it('keeps the original offset contour and clips only source overhangs at internal joins',()=>{
    const b=houses.find(b=>b.address==='Центральная улица, 30')!,asset=assets[3]!,blocks=panelBlocks(b);
    for(const block of blocks){
      const place=panelPlacement(b,asset,block),x=block.trimStart?asset.core.xMin:asset.core.xMax;
      expect(place(x+(block.trimStart?-1:1),asset.bodyHeight,asset.frontZ)).toEqual(place(x,asset.bodyHeight,asset.frontZ));
    }
    const contourArea=(points:number[][])=>Math.abs(points.reduce((sum,a,i)=>{const p=points[(i+1)%points.length];return sum+a[0]*p[1]-p[0]*a[1];},0)/2);
    const area=[...blocks.map(p=>p.corners),...b.modelAsset!.value.joins!].reduce((sum,ring)=>sum+contourArea(ring.map(i=>b.footprint[i])),0);
    expect(area).toBeCloseTo(contourArea(b.footprint),6);
    for(const address of ['Октябрьский проспект, 8','Октябрьский проспект, 10']){
      const house=houses.find(b=>b.address===address)!;
      expect(house.footprint).toHaveLength(5);
      expect(contourArea(panelBlocks(house)[0].corners.map(i=>house.footprint[i]))).toBeCloseTo(contourArea(house.footprint),2);
    }
  });
  it('preserves the shared prepared arrays across repeated placed copies',()=>{
    const b=houses[0],asset=assets[3]!,part=asset.parts[1],before=JSON.stringify(part);
    const a=panelGeometry(b,asset,part),c=panelGeometry(b,asset,part);
    expect(a.positions).toEqual(c.positions);expect(a.normals.every(Number.isFinite)).toBe(true);
    expect(a.uvs).toEqual(part.uvs);expect(JSON.stringify(part)).toBe(before);
  });
  it('closes the offset connector from foundation to roof and lights both contour windings outward',()=>{
    const b=houses.find(b=>b.address==='Центральная улица, 30')!,ring=b.modelAsset!.value.joins![0];
    for(const order of [ring,[...ring].reverse()]){
      const {positions,normals,indices}=panelJoinGeometry(b,order),points=order.map(i=>b.footprint[i]);
      const ys=positions.filter((_,i)=>i%3===1),datum=buildingDatum(b);
      expect(Math.min(...ys)).toBeCloseTo(datum.bottom,6);
      expect(Math.max(...ys)).toBeCloseTo(datum.base+buildingProfile(b).bodyHeight,6);
      for(let j=0;j<order.length;j++){
        const [nx,nz]=outwardNormal(points,j);
        expect(normals[j*12]*nx+normals[j*12+2]*nz).toBeGreaterThan(.999);
      }
      expect(normals.slice(order.length*12).filter((_,i)=>i%3===1).every(y=>y>.999)).toBe(true);
      expect(indices.every(i=>i>=0&&i<positions.length/3)).toBe(true);
    }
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

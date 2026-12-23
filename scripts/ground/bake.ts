import {installElevation,installTerrainCuts} from '../../src/world/elevation';
import {buildingModelsAt} from '../../src/buildings/presentation';
import {stageAt} from '../../src/timeline/snapshot';
import {siteGeometry} from '../../src/buildings/site-model';
import {landmarksAt,spacesAt,terrainCutsAt} from '../../src/timeline/environment';
import {sirenevyBoulevard} from '../../src/environment/sirenevy-boulevard';
import {bookshopSquare} from '../../src/environment/bookshop-square';
import {lawnHeight} from '../../src/environment/lawn';
import {roadsAt} from '../../src/timeline/environment';
import {groundPlan} from '../../src/environment/ground-plan';
import {terrainArrays,pavingArrays} from '../../src/environment/generator';
import type {WorldData,Elevation,Year} from '../../src/world/types';

export function bake(data:WorldData,dem:Elevation,year:Year){
  installElevation(dem);installTerrainCuts(terrainCutsAt(data,year));
  const buildings=buildingModelsAt(data,year);
  const sites=new Map(buildings.filter(b=>stageAt(b,year)!=='construction'&&b.siteModel).map(b=>[b.id,siteGeometry(b)!]));
  const boulevard=sirenevyBoulevard(year,landmarksAt(data,year));
  const space=spacesAt(data,year).find(s=>s.id==='bookshop-plaza-'+year);
  const soil=lawnHeight(roadsAt(data,year));
  const {layers,mask}=groundPlan(data,year,buildings,sites,boulevard,space&&bookshopSquare(space,year),soil);
  console.log(year,'plan',layers.length);
  const groups=new Map<string,typeof layers>();
  for(const l of layers)if(l.quads.length){
    if(!groups.has(l.material))groups.set(l.material,[]);
    groups.get(l.material)!.push(l);
  }
  // Dictionary shared by the road surface and its exposed vertical rims.
  // Never weld nearby points. Preserve the original double precision heights.
  const xyz:number[]=[],lookup=new Map<number,number>(),next:number[]=[];
  function vertex(p:number[],i:number){
    const x=p[i],y=p[i+1],z=p[i+2],key=x+z*573+y*31;
    const head=lookup.get(key)??-1;
    for(let n=head;n>=0;n=next[n]){
      if(x===xyz[n*3]&&y===xyz[n*3+1]&&z===xyz[n*3+2])return n;
    }
    const id=xyz.length/3;lookup.set(key,id);next.push(head);xyz.push(x,y,z);
    return id;
  }
  const chunks:{material:string;key:string;faces:number;vertices:number;indices:number}[]=[];
  const flags:number[]=[],refs:number[]=[],uv:number[]=[];
  for(const [material,items] of groups){
    const tiles=new Map<string,{flags:number[];refs:number[];uv:number[];vertices:number;indices:number}>();
    for(const l of items){
      const {positions:p,uvs,indices,top}=pavingArrays(l.id,l.quads,l.solid);
      for(let i=0,v=0;i<indices.length;){
        const triangle=indices[i+3]!==v+1,n=triangle?3:4,side=i>=top;
        const key=Math.floor((p[3*v]+p[3*v+3]+p[3*v+6])/288)+':'+Math.floor((p[3*v+2]+p[3*v+5]+p[3*v+8])/288);
        let t=tiles.get(key);
        if(!t)tiles.set(key,t={flags:[],refs:[],uv:[],vertices:0,indices:0});
        for(let j=0;j<(side?2:n);j++)t.refs.push(vertex(p,(v+j)*3));
        const scale=l.id.includes('grass-apron')?2:4;
        let custom=false;
        if(side){
          t.uv.push(uvs[v*2],uvs[v*2+2]);
        }else{
          for(let j=v;j<v+n;j++)if(uvs[2*j]!==p[3*j]/scale||uvs[2*j+1]!==p[3*j+2]/scale)custom=true;
          if(custom)for(let j=v;j<v+n;j++)t.uv.push(uvs[j*2],uvs[j*2+1]);
        }
        t.flags.push(Number(triangle)+2*Number(side)+4*Number(custom)+8*Number(scale===2));
        t.vertices+=n;t.indices+=triangle?3:6;i+=triangle?3:6;v+=n;
      }
    }
    for(const [key,t] of tiles){
      chunks.push({material,key,faces:t.flags.length,vertices:t.vertices,indices:t.indices});
      for(const value of t.flags)flags.push(value);
      for(const value of t.refs)refs.push(value);
      for(const value of t.uv)uv.push(value);
    }
  }
  lookup.clear();
  const terrain=terrainArrays(data.meta.bounds,mask,soil);
  console.log(year,'points',xyz.length/3,'faces',flags.length,'terrain',terrain.indices.length/3);
  // The GPU gets single-precision metres anyway: 1/4096 m keeps that accuracy at the
  // far end of the map, and the zero low bits halve the download.
  const grid=(v:number)=>Math.round(v*4096)/4096;
  return {chunks,arrays:[Float64Array.from(xyz,grid),Float64Array.from(terrain.positions,grid),Float32Array.from(uv,grid),
    new Uint32Array(refs),new Uint32Array(terrain.indices),new Uint8Array(flags)]};
}

import {buildingModelsAt} from '../buildings/presentation';
import {stageAt} from '../timeline/snapshot';
import {siteGeometry} from '../buildings/site-model';
import {landmarksAt,roadsAt,spacesAt} from '../timeline/environment';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {sirenevyBoulevard} from './sirenevy-boulevard';
import {bookshopSquare} from './bookshop-square';
import {lawnHeight} from './lawn';
import {groundPlan} from './ground-plan';
import {terrainArrays,pavingArrays} from './generator';
import {GRID,SLOPE,type Columns} from './ground-format';
import {CELL,SECTOR,type Rect} from './sector';
import type {Chunk} from './packed-ground';
import type {WorldData,Year} from '../world/types';

type Tile={material:string;key:string;flags:number[];refs:number[];uv:number[];vertices:number;indices:number};
type Part={xyz:number[];lookup:Map<number,number>;next:number[];tiles:Map<string,Tile>;corners:number[]};
export interface BakedSector {chunks:Chunk[];columns:Columns}

/** The lawn is cut along every road, and each piece comes with corners of its own. Store a corner
 * once: the graphics card spends most of a frame on vertices. Upright banks keep theirs, or the
 * lawn above them would be shaded as if it leaned over the edge. */
export function weldLawn(positions:ArrayLike<number>,indices:ArrayLike<number>){
  const size=2**Math.ceil(Math.log2(indices.length*2+16)),table=new Int32Array(size).fill(-1);
  let count=0,xyz=new Int32Array(1<<16),bank=new Uint8Array(1<<14);
  const joined=new Uint32Array(indices.length),at=[0,0,0];
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[indices[i]*3,indices[i+1]*3,indices[i+2]*3];
    const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
    const flat=Math.abs(uz*vx-ux*vz),upright=Number(flat<.35*Math.hypot(uy*vz-uz*vy,flat,ux*vy-uy*vx));
    for(let j=0;j<3;j++){
      for(let k=0;k<3;k++)at[k]=Math.round(positions[indices[i+j]*3+k]*GRID);
      const [x,y,z]=at;let h=Math.imul(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^upright,2654435761|0)>>>0&size-1;
      for(;table[h]>=0;h=h+1&size-1){const n=table[h];if(xyz[3*n]===x&&xyz[3*n+1]===y&&xyz[3*n+2]===z&&bank[n]===upright)break;}
      if(table[h]<0){
        if(3*count+3>xyz.length){const more=new Int32Array(xyz.length*2);more.set(xyz);xyz=more;}
        if(count===bank.length){const more=new Uint8Array(count*2);more.set(bank);bank=more;}
        xyz[3*count]=x;xyz[3*count+1]=y;xyz[3*count+2]=z;bank[count]=upright;table[h]=count++;
      }
      joined[i+j]=table[h];
    }
  }
  return {positions:Float64Array.from(xyz.subarray(0,count*3),v=>v/GRID),indices:joined};
}

/** Resolve every road, walk and lawn of the city for one year and hand the result over by sectors.
 * The build does this once; after an edit of the map a worker repeats it around the changed places.
 * Elevation and the cuts of the year must be installed. `within`: the lawn is only wanted there. */
export function bakeGround(data:WorldData,year:Year,within?:Rect[]){
  const buildings=buildingModelsAt(data,year);
  const sites=new Map(buildings.filter(b=>stageAt(b,year)!=='construction'&&b.siteModel).map(b=>[b.id,siteGeometry(b)!]));
  const boulevard=sirenevyBoulevard(year,landmarksAt(data,year));
  const space=spacesAt(data,year).find(s=>s.id==='bookshop-plaza-'+year);
  const soil=lawnHeight(roadsAt(data,year));
  const {layers,mask}=groundPlan(data,year,buildings,sites,boulevard,space&&bookshopSquare(space,year),soil);
  const parts=new Map<string,Part>();
  const partAt=(key:string)=>{
    let part=parts.get(key);
    if(!part)parts.set(key,part={xyz:[],lookup:new Map(),next:[],tiles:new Map(),corners:[]});
    return part;
  };
  const grid=(v:number)=>Math.round(v*GRID);
  // Dictionary shared by the road surface and its exposed vertical rims.
  // Never weld nearby points. Preserve the original heights.
  const vertex=({xyz,lookup,next}:Part,p:ArrayLike<number>,i:number)=>{
    const x=p[i],y=p[i+1],z=p[i+2],key=x+z*573+y*31,head=lookup.get(key)??-1;
    for(let n=head;n>=0;n=next[n])if(x===xyz[n*3]&&y===xyz[n*3+1]&&z===xyz[n*3+2])return n;
    const id=xyz.length/3;lookup.set(key,id);next.push(head);xyz.push(x,y,z);
    return id;
  };
  let faces=0;
  for(const l of layers){
    if(!l.quads.length)continue;
    const {positions:p,uvs,indices,top}=pavingArrays(l.id,l.quads,l.solid),scale=l.id.includes('grass-apron')?2:4;
    for(let i=0,v=0;i<indices.length;faces++){
      const triangle=indices[i+3]!==v+1,n=triangle?3:4,side=i>=top;
      const cx=Math.floor((p[3*v]+p[3*v+3]+p[3*v+6])/3/CELL),cz=Math.floor((p[3*v+2]+p[3*v+5]+p[3*v+8])/3/CELL);
      const part=partAt(Math.floor(cx/2)+':'+Math.floor(cz/2)),key=cx+':'+cz,name=l.material+'|'+key;
      let t=part.tiles.get(name);
      if(!t)part.tiles.set(name,t={material:l.material,key,flags:[],refs:[],uv:[],vertices:0,indices:0});
      for(let j=0;j<(side?2:n);j++)t.refs.push(vertex(part,p,(v+j)*3));
      let custom=false;
      if(side)t.uv.push(uvs[v*2],uvs[v*2+2]);
      else{
        for(let j=v;j<v+n;j++)if(uvs[2*j]!==p[3*j]/scale||uvs[2*j+1]!==p[3*j+2]/scale)custom=true;
        if(custom)for(let j=v;j<v+n;j++)t.uv.push(uvs[j*2],uvs[j*2+1]);
      }
      t.flags.push(Number(triangle)+2*Number(side)+4*Number(custom)+8*Number(scale===2));
      t.vertices+=n;t.indices+=triangle?3:6;i+=triangle?3:6;v+=n;
    }
  }
  const cut=terrainArrays(data.meta.bounds,mask,soil,within),{positions,indices}=weldLawn(cut.positions,cut.indices),normals=new Float32Array(positions.length);
  // Before the lawn is cut into sectors, so that slopes stay smooth across their edges.
  VertexData.ComputeNormals(positions,indices,normals);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    partAt(Math.floor((positions[a]+positions[b]+positions[c])/3/SECTOR)+':'+Math.floor((positions[a+2]+positions[b+2]+positions[c+2])/3/SECTOR)).corners.push(indices[i],indices[i+1],indices[i+2]);
  }
  const out=new Map<string,BakedSector>(),slots=new Int32Array(positions.length/3);
  for(const [key,part] of parts){
    part.lookup.clear();
    const tiles=[...part.tiles.values()],own=part.corners;let count=0;
    for(const id of own)if(!slots[id])slots[id]=++count;
    const lawn=new Int32Array(count*3),slope=new Int32Array(count*2);
    for(const id of own){
      const k=slots[id]-1;
      for(let j=0;j<3;j++)lawn[k*3+j]=grid(positions[id*3+j]);
      slope[k*2]=Math.round(normals[id*3]*SLOPE);slope[k*2+1]=Math.round(normals[id*3+2]*SLOPE);
    }
    const corners=Uint32Array.from(own,id=>slots[id]-1);
    for(const id of own)slots[id]=0;
    const sum=(pick:(t:Tile)=>number[])=>tiles.reduce((n,t)=>n+pick(t).length,0);
    const join=<T extends Uint8Array|Uint32Array|Float32Array>(target:T,pick:(t:Tile)=>number[])=>{let at=0;for(const t of tiles){target.set(pick(t),at);at+=pick(t).length;}return target;};
    const xyz=Int32Array.from(part.xyz,grid);
    if(xyz.some(v=>Math.abs(v)>=2**24)||lawn.some(v=>Math.abs(v)>=2**24))throw Error('The map is wider than exact single precision allows');
    out.set(key,{chunks:tiles.map(t=>({material:t.material,key:t.key,faces:t.flags.length,vertices:t.vertices,indices:t.indices})),
      columns:[xyz,lawn,slope,join(new Float32Array(sum(t=>t.uv)),t=>t.uv),join(new Uint32Array(sum(t=>t.refs)),t=>t.refs),corners,join(new Uint8Array(sum(t=>t.flags)),t=>t.flags)]});
  }
  return {sectors:out,layers:layers.length,faces,triangles:indices.length/3};
}

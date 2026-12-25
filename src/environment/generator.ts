import {rimDepth} from './lawn';
import {SpatialIndex} from '../world/spatial-index';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Batches } from './batch';
import { hash, inPolygon, nearestOnSegment, polygonTester, seeded, terrainHeight } from '../world/math';
import type { Building, Point, Road, WorldData, Year } from '../world/types';
import type { Collider } from '../player/collision';
import { elevation, terrainCutBounds } from '../world/elevation';
import { landAt, roadsAt } from '../timeline/environment';
import {courtsAt} from './courts';
import {isPedestrian,type GroundStrip} from './surfaces';
import type {SurfaceMask} from './surface-layout';
import {stopsAt} from './stops';
import {sportsAt,spacesAt,parkingAt} from '../timeline/environment';

export function makeTerrain(scene:Scene,bounds:number[],mat:StandardMaterial,mask?:SurfaceMask,soil=terrainHeight) {
  const {positions,indices,uvs,colors}=terrainArrays(bounds,mask,soil);
  const mesh=new Mesh('dem-relief',scene);
  const vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.colors=colors;vd.uvs=uvs;vd.applyToMesh(mesh);
  mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false;mesh.freezeWorldMatrix();return mesh;
}

export function terrainArrays(bounds:number[],mask?:SurfaceMask,soil=terrainHeight,within?:number[][]){
  const grid=elevation();if(!grid)throw new Error('Real elevation grid is required');
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[];
  // Cells touched by an installed local cut are subdivided (0.5 m) with the same
  // diagonal, so rendered ground equals terrainHeight there and stays exact elsewhere.
  const boxes=terrainCutBounds(),pad=grid.step;
  // The mesh spans the whole map even where the elevation grid stops (the
  // extension strips east of x=1100 / north of z=1100): outside the grid
  // terrainHeight clamps to the edge values. Without this those lawns were
  // missing and showed the sky as white areas.
  const i0=Math.min(0,Math.floor((bounds[0]-grid.x0)/grid.step)-1),j0=Math.min(0,Math.floor((bounds[1]-grid.z0)/grid.step)-1);
  const columns=Math.max(grid.columns,Math.ceil((bounds[2]-grid.x0)/grid.step)+2)-i0,rows=Math.max(grid.rows,Math.ceil((bounds[3]-grid.z0)/grid.step)+2)-j0;
  const fine=(i:number,j:number)=>{const x=grid.x0+(i+i0)*grid.step,z=grid.z0+(j+j0)*grid.step;return boxes.some(([x0,z0,x1,z1])=>x+grid.step>=x0-pad&&x<=x1+pad&&z+grid.step>=z0-pad&&z<=z1+pad);};
  // One cell more all around: the shading of the lawn looks at its neighbours.
  const wanted=(i:number,j:number,more=1)=>{const x=grid.x0+(i+i0)*grid.step,z=grid.z0+(j+j0)*grid.step,far=more*grid.step;return !within||within.some(([x0,z0,x1,z1])=>x+grid.step>=x0-far&&x<=x1+far&&z+grid.step>=z0-far&&z<=z1+far);};
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++) {
    const x=grid.x0+(i+i0)*grid.step,z=grid.z0+(j+j0)*grid.step;
    positions.push(x,wanted(i,j,2)?soil(x,z):0,z);uvs.push(x/2,z/2);

  }
  const bank=(p:Point,q:Point,y:number,h:number)=>{
    if(!mask?.needsBank(p,q,y,h))return;
    const start=positions.length/3,depth=rimDepth+.2;
    positions.push(p[0],y,p[1],q[0],h,q[1],p[0],y-depth,p[1],q[0],h-depth,q[1]);
    for(const v of [p,q,p,q])uvs.push(v[0]/2,v[1]/2);
    indices.push(start,start+2,start+1,start+1,start+2,start+3);
  };
  const face=(a:number,b:number,c:number)=>{
    if(!mask){indices.push(a,b,c);return;}
    const ids=[a,b,c,c],points=ids.map(i=>[positions[i*3],positions[i*3+2]] as Point),q={points,heights:ids.map(i=>positions[i*3+1]),bounds:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]};
    const fragments=mask.cut(q);
    for(const f of fragments){
      if(f===q)indices.push(a,b,c);
      else{
        const start=positions.length/3;
        for(let i=0;i<3;i++){const p=f.points[i];positions.push(p[0],f.heights[i],p[1]);uvs.push(p[0]/2,p[1]/2);}
        indices.push(start,start+1,start+2);
      }
      for(let i=0;i<3;i++){
        const j=(i+1)%3;
        bank(f.points[i],f.points[j],f.heights[i],f.heights[j]);
      }
    }
  };
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++)if(wanted(i,j)&&!fine(i,j)){const a=j*columns+i,b=a+1,c=a+columns,d=c+1;face(a,b,c);face(b,d,c);}
  // A half-metre triangle straddling a retaining wall can poke through
  // its masonry. Locate the step on both sloping edges and keep the steep
  // connecting face inside the wall. The two lawns stay at their own levels.
  const splitEdge=(i:number,j:number)=>{
    const at=(k:number)=>[positions[3*k],positions[3*k+1],positions[3*k+2]];
    let a=at(i),b=at(j);
    for(let k=0;k<6;k++){
      const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,h=soil(x,z);
      if(Math.abs(h-a[1])<Math.abs(h-b[1]))a=[x,h,z];else b=[x,h,z];
    }
    const add=(p:number[],id:number)=>{
      if(p[0]===positions[3*id]&&p[2]===positions[3*id+2])return id;
      const n=positions.length/3;positions.push(...p);uvs.push(p[0]/2,p[2]/2);return n;
    };
    return [add(a,i),add(b,j)];
  };
  const reliefFace=(a:number,b:number,c:number)=>{
    const u=positions[3*a+1],v=positions[3*b+1],w=positions[3*c+1];
    if(Math.max(u,v,w)-Math.min(u,v,w)<.17){face(a,b,c);return;}
    // Rotate, preserving winding, so that A is the isolated corner.
    const ab=Math.abs(u-v),bc=Math.abs(v-w),ca=Math.abs(w-u);
    if(ab<bc&&ab<=ca)[a,b,c]=[c,a,b];
    else if(ca<bc&&ca<ab)[a,b,c]=[b,c,a];
    const [p,q]=splitEdge(a,b),[r,s]=splitEdge(a,c);
    // A bend can enter and leave through the same edge. Sample the
    // interior of the two terraces as well, so corners cannot bridge a cut.
    const terrace=(i:number,j:number,k:number)=>{
      const x=(positions[3*i]+positions[3*j]+positions[3*k])/3;
      const z=(positions[3*i+2]+positions[3*j+2]+positions[3*k+2])/3;
      const h=soil(x,z),average=(positions[3*i+1]+positions[3*j+1]+positions[3*k+1])/3;
      if(Math.abs(h-average)<.05){face(i,j,k);return;}
      const mid=positions.length/3;positions.push(x,h,z);uvs.push(x/2,z/2);
      face(i,j,mid);face(j,k,mid);face(k,i,mid);
    };
    if(p!==a&&r!==a)terrace(a,p,r);
    if(p!==r)face(p,q,r);
    face(q,s,r);
    if(q!==b)terrace(q,b,c);
    if(s!==c)terrace(q,c,s);
  };
  const n=Math.round(grid.step*2);
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
    if(!wanted(i,j)||!fine(i,j))continue;
    const start=positions.length/3,x0=grid.x0+(i+i0)*grid.step,z0=grid.z0+(j+j0)*grid.step;
    for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){const x=x0+a*grid.step/n,z=z0+b*grid.step/n;positions.push(x,soil(x,z),z);uvs.push(x/2,z/2);}
    for(let b=0;b<n;b++)for(let a=0;a<n;a++){const p=start+b*(n+1)+a,q=p+1,r=p+n+1,t=r+1;reliefFace(p,q,r);reliefFace(q,t,r);}
  }
  const colors:number[]=[];
  for(let i=0;i<positions.length;i+=3){const v=.93+.055*Math.sin(positions[i]/23)*Math.cos(positions[i+2]/31);colors.push(v,v,.98*v,1);}
  return {positions,indices,colors,uvs};
}

export function ribbon(scene:Scene,name:string,points:Point[],width:number,mat:StandardMaterial,lift=.035,offset=0) {
  // Keep long OSM segments on the measured slope instead of bridging valleys.
  const dense:Point[]=[];
  for(let i=0;i<points.length-1;i++) {
    const a=points[i],b=points[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);
    for(let j=0;j<n;j++)dense.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  dense.push(points.at(-1)!);points=dense;
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  let along=0;
  for(let i=0;i<points.length;i++) {
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
    const len=Math.hypot(next[0]-prev[0],next[1]-prev[1])||1,dx=-(next[1]-prev[1])/len,dz=(next[0]-prev[0])/len;
    if(i)along+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
    for(const side of [-.5,.5]) {
      const x=points[i][0]+dx*(width*side+offset),z=points[i][1]+dz*(width*side+offset);
      positions.push(x,terrainHeight(x,z)+lift,z);uvs.push((side+.5)*width/8,along/8);
    }
    if(i){const j=i*2;indices.push(j-2,j,j-1,j-1,j,j+1);}
  }
  const mesh=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];
  VertexData.ComputeNormals(positions,indices,normals);vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
  mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;mat.backFaceCulling=false;return mesh;
}
export function roadDistance(p:Point,roads:Road[]) {
  let result=Infinity;
  for(const r of roads) for(let i=0;i<r.points.length-1;i++) {
    const q=nearestOnSegment(p,r.points[i],r.points[i+1]);
    result=Math.min(result,Math.hypot(p[0]-q[0],p[1]-q[1])-r.width/2);
  }
  return result;
}
/** Fixed-radius spatial lookup for forest exclusions; avoids scanning every
 * district road for each candidate while preserving the same clearance. */
export function roadClearance(roads:Road[],clearance=2.4){
  const cell=24,buckets=new Map<string,{a:Point;b:Point;half:number}[]>();
  for(const r of roads)for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],half=r.width/2,pad=half+clearance;
    for(let x=Math.floor((Math.min(a[0],b[0])-pad)/cell);x<=Math.floor((Math.max(a[0],b[0])+pad)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-pad)/cell);z<=Math.floor((Math.max(a[1],b[1])+pad)/cell);z++){
      const key=x+':'+z;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key)!.push({a,b,half});
    }
  }
  return (p:Point)=>{
    for(const {a,b,half} of buckets.get(Math.floor(p[0]/cell)+':'+Math.floor(p[1]/cell))??[]){const q=nearestOnSegment(p,a,b);if(Math.hypot(p[0]-q[0],p[1]-q[1])-half<clearance)return false;}
    return true;
  };
}

/** The mesh and grounding share these triangles. Raised paving has vertical
 * sides; networks and curbs are merged to keep draw calls bounded. */
export function surfaceMesh(scene:Scene,name:string,quads:GroundStrip[],mat:StandardMaterial,solid=false,edgeBase=-rimDepth) {
  const mesh=new Mesh(name,scene),{positions,indices,uvs}=pavingArrays(name,quads,solid,edgeBase);
  const vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
  mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;mat.backFaceCulling=false;return mesh;
}

export function pavingArrays(name:string,quads:GroundStrip[],solid=false,edgeBase=-rimDepth){
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  const face=(p:number[][],uv:number[][])=>{
    const i=positions.length/3,triangle=p[2].every((v,j)=>v===p[3][j]);
    // Both polygon windings occur on the map. Swap the ends of the
    // shared diagonal together with their UVs to light the road from above.
    // Vertical rims have zero projected area and retain their edge order.
    const [a,b,c]=p;
    if((c[0]-a[0])*(b[2]-a[2])<(c[2]-a[2])*(b[0]-a[0])){
      [p[1],p[2]]=[p[2],p[1]];
      [uv[1],uv[2]]=[uv[2],uv[1]];
      if(triangle)p[3]=p[2];
    }
    positions.push(...(triangle?p.slice(0,3):p).flat());uvs.push(...(triangle?uv.slice(0,3):uv).flat());indices.push(i,i+2,i+1);
    if(!triangle)indices.push(i+1,i+2,i+3);
  };
  const boundary=new Map<string,{a:number[];b:number[];count:number;u0:number;u1:number}>();
  const vertexKey=(p:number[])=>p.map(v=>Math.round(v*1e5)).join(':');
  let along=0;
  for(const q of quads) {
    const p=q.points.map((p,i)=>[p[0],q.heights[i],p[1]]);
    const length=Math.hypot(p[2][0]-p[0][0],p[2][2]-p[0][2]),curb=name.includes('-curb-');
    const scale=name.includes('grass-apron')?2:4;
    face(p,q.surfaceUV?q.points.map(point=>q.surfaceUV!(...point)):curb?[[along/4,0],[along/4,1],[(along+length)/4,0],[(along+length)/4,1]]:q.points.map(p=>[p[0]/scale,p[1]/scale]));
    if(solid)for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]]){
      const ka=vertexKey(p[a]),kb=vertexKey(p[b]);if(ka===kb)continue;
      const key=ka<kb?ka+'|'+kb:kb+'|'+ka,edge=boundary.get(key);
      if(edge)edge.count++;else boundary.set(key,{a:p[a],b:p[b],count:1,
        u0:curb&&q.surfaceUV?q.surfaceUV(...q.points[a])[0]:0,
        u1:curb&&q.surfaceUV?q.surfaceUV(...q.points[b])[0]:Math.hypot(p[a][0]-p[b][0],p[a][2]-p[b][2])/4});
    }
    along+=length;
  }
  const top=indices.length;
  // Adjacent clipped triangles share an internal edge. Only the exposed rim
  // gets a vertical face; duplicate internal skirts caused shimmer and waste.
  for(const {a,b,count,u0,u1} of boundary.values())if(count===1){face([a,b,[a[0],terrainHeight(a[0],a[2])+edgeBase,a[2]],[b[0],terrainHeight(b[0],b[2])+edgeBase,b[2]]],[[u0,0],[u1,0],[u0,1],[u1,1]]);}
  return {positions,indices,uvs,top};
}

export const FOREST_DENSITY_MULTIPLIER=1.75;

// Ash, linden and birch crowns share one grain and differ in the colour of the instance.
const CROWNS=['#657647','#75804d','#83905b'].map(hex=>Color3.FromHexString(hex).scale(255/208));
/** How a tree of the seeded wood is drawn: a broadleaf tree, a tall one of an old stand,
 * scrub under such a stand, or a spruce. */
export type WoodKind=0|1|2|3;
export interface WoodTree {id:number;x:number;z:number;size:number;rotation:number;variant:number;kind:WoodKind;height:number}
/** Which candidates of the seeded stream stand in a year, and which observed trees give way to a
 * road, a wall or a door. The candidates themselves follow from the seed, so this is all to keep. */
export interface Standing {at:number[];kind:WoodKind[];height:number[];withheld:string[]}

/** Rejection sampling uses a fixed candidate sequence for all periods and settings. */
function* forestCandidates(data:WorldData,visit:(i:number,extra:boolean,x:number,z:number,size:number,rotation:number,variant:number,accept:number)=>void):Generator<void,void>{
  const random=seeded(data.meta.seed),bounds=data.meta.vegetationBounds??data.meta.bounds,expanded=data.meta.bounds;
  const originalDomain=[bounds[0]-100,bounds[1]-100,bounds[2]+100,bounds[3]+100];
  const extendedCount=data.meta.vegetationBounds?Math.ceil(14400*(expanded[2]-expanded[0]+200)*(expanded[3]-expanded[1]+200)/((bounds[2]-bounds[0]+200)*(bounds[3]-bounds[1]+200))):0;
  // Keep the original stream intact; append a separate deterministic stream
  // over the same district. Dated masks/holes, not the current-year forest,
  // decide where the extra candidates may grow.
  const originalCount=14400+extendedCount,denseRandom=seeded(data.meta.seed^0x5f3759df);
  const extraCount=Math.ceil((extendedCount||14400)*(FOREST_DENSITY_MULTIPLIER-1));
  for(let i=0;i<originalCount+extraCount;i++) {
    const extra=i>=originalCount,rng=extra?denseRandom:random,area=extra?expanded:i<14400?bounds:expanded;
    const x=area[0]-100+rng()*(area[2]-area[0]+200),z=area[1]-100+rng()*(area[3]-area[1]+200);
    const size=6+rng()*6,rotation=rng()*Math.PI*2,variant=Math.floor(rng()*3),accept=rng();
    if(!extra&&i>=14400&&x>=originalDomain[0]&&x<=originalDomain[2]&&z>=originalDomain[1]&&z<=originalDomain[3])continue;
    visit(i,extra,x,z,size,rotation,variant,accept);
    if(i%4000===0)yield;
  }
}

export function standingTrees(data:WorldData,buildings:Building[],year:Year,walls:Collider[],siteWalks:GroundStrip[]=[],density=1):Standing{
  const standing:Standing={at:[],kind:[],height:[],withheld:[]};
  const box=(points:Point[],pad=0)=>[Math.min(...points.map(p=>p[0]))-pad,Math.min(...points.map(p=>p[1]))-pad,Math.max(...points.map(p=>p[0]))+pad,Math.max(...points.map(p=>p[1]))+pad];
  const near=(x:number,z:number,b:number[])=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];
  const land=landAt(data,year),roads=roadsAt(data,year),forestPolygons=land.filter(l=>['forest','wood'].includes(l.kind)),lawns=land.filter(l=>l.kind==='grass');
  const clearOfRoad=roadClearance(roads),spaces=[...spacesAt(data,year),...parkingAt(data,year)],stops=stopsAt(data,year),courts=[...courtsAt(data,year),...sportsAt(data,year)];
  const observed=(data.environment?.trees??[]).filter(t=>(t.from===undefined||year>=t.from)&&(t.to===undefined||year<=t.to));
  const clearTrunk=roadClearance(roads,.65);
  const farFromTrail=roadClearance(roads.filter(r=>r.kind==='path'),16);
  const siteIndex=new SpatialIndex<Point[]>();
  for(const s of siteWalks){const ring=[s.points[0],s.points[1],s.points[3],s.points[2]];siteIndex.add(ring,[s.bounds[0]-.65,s.bounds[1]-.65,s.bounds[2]+.65,s.bounds[3]+.65]);}
  const clearSite=(p:Point)=>![...siteIndex.query([p[0],p[1],p[0],p[1]])].some(r=>inPolygon(p,r)||r.some((a,i)=>{const q=nearestOnSegment(p,a,r[(i+1)%r.length]);return Math.hypot(p[0]-q[0],p[1]-q[1])<.65;}));
  const courtBounds=courts.map(c=>({c,b:box(c.points,'track' in c&&c.track?8:2)})),spaceBounds=spaces.map(s=>({s,b:box(s.points)}));
  // Woods and lawns are long outlines asked for every candidate: index them by
  // cell and by band. The first match in list order stays the one that counts.
  const areas=<T extends {points:Point[];holes?:Point[][]}>(list:T[])=>{
    const index=new SpatialIndex<{l:T;b:number[];inside:(p:Point)=>boolean}>(48);
    for(const l of list){
      const ring=polygonTester(l.points),holes=(l.holes??[]).map(h=>polygonTester(h)),b=box(l.points);
      index.add({l,b,inside:p=>ring(p)&&!holes.some(h=>h(p))},b as [number,number,number,number]);
    }
    return (x:number,z:number)=>index.at(x,z).find(a=>near(x,z,a.b)&&a.inside([x,z]));
  };
  // Where a reviewed stand lies over an older outline, the stand describes the trees.
  const forestAt=areas([...forestPolygons].sort((a,b)=>Number(Boolean(b.canopy))-Number(Boolean(a.canopy)))),lawnAt=areas(lawns),spaceAt=areas(spaces as {points:Point[]}[]);
  const observedIndex=new SpatialIndex<typeof observed[number]>();for(const t of observed)observedIndex.add(t,[t.position[0]-2.5,t.position[1]-2.5,t.position[0]+2.5,t.position[1]+2.5]);
  const buildingIds=new Set(buildings.map(b=>b.id));
  // Colliders of a house carry its id, alone or before a dash.
  const ofBuilding=(id:string)=>{for(let i=id.indexOf('-');i>=0;i=id.indexOf('-',i+1))if(buildingIds.has(id.slice(0,i)))return true;return buildingIds.has(id);};
  const structures=walls.filter(c=>ofBuilding(c.id)).map(c=>({
    polygon:c.polygon,bounds:[Math.min(...c.polygon.map(p=>p[0]))-1,Math.min(...c.polygon.map(p=>p[1]))-1,Math.max(...c.polygon.map(p=>p[0]))+1,Math.max(...c.polygon.map(p=>p[1]))+1]
  }));
  const houses=new SpatialIndex<Building>(),solids=new SpatialIndex<typeof structures[number]>();
  for(const b of buildings){const points=[...b.footprint,...(b.entrances?.value.map(e=>e.position)??[])];houses.add(b,[Math.min(...points.map(p=>p[0]))-4,Math.min(...points.map(p=>p[1]))-4,Math.max(...points.map(p=>p[0]))+4,Math.max(...points.map(p=>p[1]))+4]);}
  for(const s of structures)solids.add(s,s.bounds as [number,number,number,number]);
  const clearBuilding=(p:Point)=>![...houses.query([p[0],p[1],p[0],p[1]])].some(b=>inPolygon(p,b.footprint)||b.entrances?.value.some(e=>Math.hypot(p[0]-e.position[0],p[1]-e.position[1])<4))&&![...solids.query([p[0],p[1],p[0],p[1]])].some(s=>{
    const [x0,z0,x1,z1]=s.bounds;if(p[0]<x0||p[0]>x1||p[1]<z0||p[1]>z1)return false;
    return inPolygon(p,s.polygon)||s.polygon.some((a,i)=>{const q=nearestOnSegment(p,a,s.polygon[(i+1)%s.polygon.length]);return Math.hypot(p[0]-q[0],p[1]-q[1])<1;});
  });
  const candidates=forestCandidates(data,(i,extra,x,z,size,_rotation,_variant,accept)=>{
    if(accept>density)return;
    const forest=forestAt(x,z);
    if(!forest||spaceAt(x,z)||lawnAt(x,z))return;
    const court=courtBounds.some(({c,b:bounds})=>near(x,z,bounds)&&(inPolygon([x,z],c.points)||c.points.some((a,i)=>{const b=c.points[(i+1)%c.points.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<('track' in c&&c.track?8:2);})));
    if(court)return;
    // Large mature crowns occupy more ground. Keep the base sample and
    // skip infill there, without changing the seed stream outside this stand.
    const mature=forest.l.stand==='mature';
    if(mature&&extra&&farFromTrail([x,z]))return;
    if(data.environment?.removed_ids.includes('tree-'+i)||!clearSite([x,z])||!clearBuilding([x,z])||!clearOfRoad([x,z])||[...observedIndex.query([x,z,x,z])].some(t=>Math.hypot(x-t.position[0],z-t.position[1])<2.5)||stops.some(s=>Math.hypot(x-s.position[0],z-s.position[1])<7))return;
    const scrub=mature&&extra,tall=mature?forest.l.canopy:undefined;
    standing.at.push(i);
    standing.kind.push(scrub?2:tall&&seeded(i*71+9)()<tall.spruce?3:mature?1:0);
    standing.height.push(scrub?.24:tall?.height??(mature?1.54:1));
  });
  for(const _ of candidates){/* all at once */}
  for(const tree of observed) {
    if(data.environment?.removed_ids.includes(tree.id))continue;
    // Photo-derived positions have metre-level uncertainty too. Preserve the
    // evidence coordinate, but withhold any trunk that would occupy a route.
    let free=clearTrunk(tree.position)&&clearSite(tree.position)&&clearBuilding(tree.position);
    if(free&&tree.id.startsWith('c17-')){
      const [x,z]=tree.position;
      free=!spaceBounds.some(({s,b})=>near(x,z,b)&&inPolygon(tree.position,s.points))&&
        !stops.some(s=>Math.hypot(s.position[0]-x,s.position[1]-z)<4.2);
    }
    if(!free)standing.withheld.push(tree.id);
  }
  return standing;
}

/** The trees of the seeded wood at the chosen density, with everything needed to draw them. */
export function woodTrees(data:WorldData,standing:Standing,density:number){
  const steps=woodTreesInSteps(data,standing,density);
  for(;;){const {done,value}=steps.next();if(done)return value;}
}
export function* woodTreesInSteps(data:WorldData,{at,kind,height}:Standing,density:number):Generator<void,WoodTree[]>{
  const trees:WoodTree[]=[];let next=0;
  yield* forestCandidates(data,(i,_extra,x,z,size,rotation,variant,accept)=>{
    if(i!==at[next])return;
    if(accept<=density)trees.push({id:i,x,z,size,rotation,variant,kind:kind[next],height:size*height[next]});
    next++;
  });
  return trees;
}
export type SeenTree=NonNullable<NonNullable<WorldData['environment']>['trees']>[number];
export function seenTrees(data:WorldData,year:Year,withheld:string[]){
  const hidden=new Set([...withheld,...data.environment?.removed_ids??[]]);
  return (data.environment?.trees??[]).filter(t=>(t.from===undefined||year>=t.from)&&(t.to===undefined||year<=t.to)&&!hidden.has(t.id));
}
/** Only trunks are solid; leaves never create invisible walking walls. */
const trunk=(id:string,x:number,z:number,half:number,bottom:number,top:number):Collider=>({id,polygon:[[x-half,z-half],[x+half,z-half],[x+half,z+half],[x-half,z+half]],bottom,top});

export function plantWood({id:i,x,z,size,rotation,variant,kind,height:h}:WoodTree,y:number,batches:Batches,mats:Record<string,StandardMaterial>,solids:Collider[]){
  if(kind===2){
    // Low scrub along clearings shares the crown and near-leaf batches.
    // No extra trunk colliders, and the same clearance as a mature tree.
    const p=new Vector3(x,y+h*.42,z);
    batches.add('canopy-0','sphere',mats.crown,p,new Vector3(h*1.25,h,h),rotation,0,CROWNS[variant]);
    for(let j=0;j<2;j++)batches.add('leaves-'+variant,'plane',mats['spray'+variant],p,new Vector3(h*1.6,h*1.4,1),rotation+j*Math.PI/2);
    return;
  }
  solids.push(trunk('tree-'+i,x,z,.15,y,y+h*.72));
  if(kind===3){
    // Four stacked cones and a trunk; no leaf planes, so a mixed wood is lighter to draw.
    const wide=h*(.15+.05*seeded(i*37+5)());
    batches.add('tree-trunks-bark','cylinder',mats.bark,new Vector3(x,y+h*.4,z),new Vector3(h*.02,h*.8,h*.02),rotation);
    for(let j=0;j<4;j++){const d=wide*(2.15-j*.44);batches.add('canopy-spruce','cone',mats.spruce,new Vector3(x,y+h*(.33+j*.166),z),new Vector3(d,h*.36,d),rotation+j);}
    return;
  }
  batches.add('tree-trunks-'+(variant===0?'birch':'bark'),'cylinder',variant===0?mats.birch:mats.bark,new Vector3(x,y+h*.40,z),new Vector3(.22,h*.8,.22),rotation);
  const clusterRandom=seeded(i*43+4);
  for(let j=0;j<(kind===1?3:5);j++) {
    const angle=j*2.4,rad=j===0?0:h*.18,cy=y+h*(.62+clusterRandom()*.24);
    batches.add('canopy-0','sphere',mats.crown,new Vector3(x+Math.cos(angle)*rad,cy,z+Math.sin(angle)*rad),new Vector3(h*.35,h*(.34+clusterRandom()*.1),h*.34),rotation+j,0,CROWNS[variant]);
    // Several interleaved planes give irregular leafy edges around each cluster.
    for(let k=0;k<3;k++)batches.add('leaves-'+variant,'plane',mats['spray'+variant],new Vector3(x+Math.cos(angle)*rad,cy,z+Math.sin(angle)*rad),new Vector3(h*.52,h*.55,1),rotation+k*Math.PI/3,Math.sin(j)*.3);
  }
}

export function plantSeen(tree:SeenTree,y:number,batches:Batches,mats:Record<string,StandardMaterial>,solids:Collider[]){
    const [x,z]=tree.position,h=tree.height;
    const spruce=tree.species==='spruce',radius=tree.crownRadius??h*.22;
    const natural=tree.id.startsWith('g85-');
    const diameter=natural?Math.max(.065,Math.min(.38,h*.022)):spruce?.34:.27;
    batches.add('observed-trunks-'+(tree.species??'birch'),'cylinder',tree.species==='birch'?mats.birch:mats.bark,new Vector3(x,y+h*.4,z),new Vector3(diameter,h*.8,diameter));
    if(natural){
      // Reuse forest batches, including the 110 m cut-off for fine leaves.
      // A separate seed leaves the existing woodland's rejection sequence intact.
      const rand=seeded(hash(tree.id)),rotation=rand()*Math.PI*2;
      if(spruce){
        for(let i=0;i<4;i++){
          const d=radius*(2.15-i*.4);
          batches.add('observed-conifers','cone',mats.leaf0,new Vector3(x,y+h*(.38+i*.149),z),new Vector3(d,h*.35,d),rotation+i);
        }
      }else{
        const birch=tree.species==='birch',variant=birch?2:rand()<.6?1:0;
        const width=radius*(birch?1.18:1.42);
        for(let i=0;i<4;i++){
          const angle=rotation+i*2.094,off=i===0?0:radius*(.47+rand()*.21);
          const cy=y+h*(i===0?.81:.57+rand()*.15);
          const center=new Vector3(x+off*Math.cos(angle),cy,z+off*Math.sin(angle));
          const size=width*(.94+rand()*.22);
          batches.add('canopy-0','sphere',mats.crown,center,new Vector3(size,h*(birch?.42:.37),size*.94),angle,0,CROWNS[variant]);
          batches.add('leaves-'+variant,'plane',mats['spray'+variant],center,new Vector3(size*1.52,h*.56,1),angle+.55,(rand()-.5)*.8);
        }
      }
    }else if(spruce)for(let layer=0;layer<4;layer++)batches.add('observed-conifers','cone',mats.leaf0,new Vector3(x,y+h*(.45+layer*.145),z),new Vector3(radius*(2-layer*.36),h*.5,radius*(2-layer*.36)));
    else for(let layer=0;layer<5;layer++) {
      const angle=layer*2.4,rad=layer===0?0:radius*.5;
      batches.add('observed-canopy-'+(tree.species??'birch'),'sphere',mats.leaf1,new Vector3(x+Math.cos(angle)*rad,y+h*(.69+layer%2*.12),z+Math.sin(angle)*rad),new Vector3(radius*1.6,h*.38,radius*1.6));
    }
    solids.push(trunk(tree.id,x,z,.16,y,y+h*.8));
}

export function vegetation(data:WorldData,buildings:Building[],year:Year,density:number,batches:Batches,mats:Record<string,StandardMaterial>,collision:{colliders:Collider[]},ground=terrainHeight,siteWalks:GroundStrip[]=[]) {
  const standing=standingTrees(data,buildings,year,collision.colliders,siteWalks,density),trees:{id:string;position:Point;size:number}[]=[];
  for(const t of woodTrees(data,standing,density)){
    plantWood(t,ground(t.x,t.z),batches,mats,collision.colliders);
    if(t.kind!==2)trees.push({id:'tree-'+t.id,position:[t.x,t.z],size:t.height});
  }
  for(const t of seenTrees(data,year,standing.withheld)){
    plantSeen(t,ground(...t.position),batches,mats,collision.colliders);
    trees.push({id:t.id,position:t.position,size:t.height});
  }
  return trees;
}

type Ground=(x:number,z:number)=>number;
/** A bench, a swing, a bin…: where it stands and how to put it there. */
export interface FurnitureItem {at:Point;place:(batches:Batches,mats:Record<string,StandardMaterial>,solids:Collider[],ground:Ground)=>void}
export function streetFurniture(data:WorldData,year:Year,proceduralCars=true):FurnitureItem[] {
  const items:FurnitureItem[]=[],put=(at:Point,place:FurnitureItem['place'])=>{items.push({at,place});};
  const routes=roadsAt(data,year),clearPole=roadClearance(routes,.3),clearBench=roadClearance(routes,.9),clearCar=roadClearance(routes.filter(isPedestrian),2.6);
  const street=roadsAt(data,year).filter(r=>!r.trafficIsland&&r.name===data.meta.streetName&&r.points.length>4);
  const random=seeded(179),taken:Point[]=[];
  for(const road of street) {
    let carried=0;
    for(let i=0;i<road.points.length-1;i++) {
      const a=road.points[i],b=road.points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,nx=-dz,nz=dx,yaw=Math.atan2(dx,dz);
      for(let d=carried;d<length;d+=28) {
        const p:Point=[a[0]+dx*d,a[1]+dz*d];
        if(spacesAt(data,year).some(s=>inPolygon(p,s.points)||s.points.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<15)))continue;
        if(taken.some(t=>Math.hypot(t[0]-p[0],t[1]-p[1])<22))continue;
        if(stopsAt(data,year).some(s=>Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<12))continue;
        taken.push(p);
        for(const side of [-1,1]) {
          const x=p[0]+nx*(road.width/2+3.2)*side,z=p[1]+nz*(road.width/2+3.2)*side;
          if(!clearPole([x,z])||(data.environment?.objects??[]).some(o=>o.kind==='lamp'&&Math.hypot(o.position[0]-x,o.position[1]-z)<12))continue;
          if(side===1&&random()>.35&&clearBench([x+dx*3,z+dz*3])) put([x+dx*3,z+dz*3],(batches,mats,_solids,ground)=>bench(batches,mats,x+dx*3,z+dz*3,yaw+Math.PI/2,ground));
        }
        // Period-specific fleet density, silhouettes and muted colors are procedural.
        if(random()>(year===1985?.65:year===2005?.35:.1)&&proceduralCars) {
          const x=p[0]+nx*(road.width/2-1)*-1,z=p[1]+nz*(road.width/2-1)*-1;
          if(!clearCar([x,z]))continue;
          const paint=Math.floor(random()*3);
          const width=1.85,len=4.4,c=Math.cos(yaw),s=Math.sin(yaw);
          const polygon:Point[]=[[-width/2,-len/2],[width/2,-len/2],[width/2,len/2],[-width/2,len/2]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
          put([x,z],(batches,mats,solids)=>{car(batches,mats,year,x,z,yaw,paint);solids.push({id:'parked-car-'+x,polygon,bottom:terrainHeight(x,z),top:terrainHeight(x,z)+1.5});});
        }
      }
      carried=(carried-length)%28;if(carried<0)carried+=28;
    }
  }
  // Courtyard equipment anchored to actual OSM playground polygons.
  for(const playground of landAt(data,year).filter(l=>l.kind==='playground')) {
    const x=playground.points.reduce((s,p)=>s+p[0],0)/playground.points.length,z=playground.points.reduce((s,p)=>s+p[1],0)/playground.points.length;
    put([x,z],(batches,mats,_solids,ground)=>{
    const y=ground(x,z);
    const paint=year===1985?mats.oxide:mats.play;
    for(const side of [-1,1]) {
      batches.add('swing-posts','cylinder',paint,new Vector3(x+side*2,y+1.35,z),new Vector3(.12,2.7,.12));
      batches.add('swing-chains','cylinder',mats.metal,new Vector3(x+side*.5,y+1.6,z),new Vector3(.025,2,.025));
    }
    batches.add('swing-beams','box',paint,new Vector3(x,y+2.7,z),new Vector3(4.2,.12,.15));
    batches.add('swing-seats','box',mats.wood,new Vector3(x,y+.6,z),new Vector3(1.2,.1,.4));
    bench(batches,mats,x+5,z,0,ground);
    });
  }
  for(const object of data.environment?.objects??[]) {
    if(data.environment?.removed_ids.includes(object.id)||object.from!==undefined&&year<object.from||object.to!==undefined&&year>object.to)continue;
    const [x,z]=object.position,yaw=object.yaw??0;
    if(object.kind==='lamp'||object.kind==='bench'&&!clearBench([x,z])||object.kind==='bin'&&!clearPole([x,z]))continue;
    put([x,z],(batches,mats,solids,ground)=>{
    const y=ground(x,z);
    if(object.kind==='bench')bench(batches,mats,x,z,yaw,ground);
    else if(object.kind==='bin') {
      const h=1.06;
      batches.add('observed-wheelie-bins','box',mats.bin,new Vector3(x,y+h/2+.08,z),new Vector3(.62,h,.73),yaw);
      batches.add('observed-bin-lids','box',mats.bin,new Vector3(x,y+h+.09,z),new Vector3(.69,.08,.8),yaw);
      for(const side of [-1,1])batches.add('observed-bin-wheels','sphere',mats.rubber,new Vector3(x+side*.29,y+.13,z+.25),new Vector3(.15,.25,.25),yaw);
    } else if(object.kind==='exercise') {
      for(const side of [-1,1])batches.add('observed-exercise-posts','cylinder',mats.play,new Vector3(x+side*1.2,y+1.2,z),new Vector3(.1,2.4,.1),yaw);
      batches.add('observed-exercise-bars','box',mats.play,new Vector3(x,y+2.35,z),new Vector3(2.5,.09,.09),yaw);
      batches.add('observed-exercise-seat','box',mats.rubber,new Vector3(x,y+.6,z),new Vector3(.6,.1,.4),yaw);
    } else if(object.kind==='playground') {
      const at=(a:number,h:number,b:number)=>new Vector3(x+Math.cos(yaw)*a+Math.sin(yaw)*b,y+h,z-Math.sin(yaw)*a+Math.cos(yaw)*b);
      for(const a of [-1,1])for(const b of [-1,1])batches.add('observed-play-tower-posts','cylinder',mats.play,at(a,1.25,b),new Vector3(.1,2.5,.1));
      batches.add('observed-play-platform','box',mats.playYellow,at(0,1.1,0),new Vector3(2.1,.15,2.1),yaw);
      batches.add('observed-play-roof','cone',mats.playYellow,at(0,2.65,0),new Vector3(3,1,3),yaw);
      batches.add('observed-play-slide','box',mats.playRed,at(0,.65,2.4),new Vector3(.8,.1,3.2),yaw,.36);
      for(let h=.2;h<1.2;h+=.2)batches.add('observed-play-ladder','box',mats.playYellow,at(0,h,-1.3),new Vector3(.8,.05,.13),yaw);
      for(const a of [-1,1]){batches.add('observed-play-swing-posts','cylinder',mats.play,at(5+a*1.8,1.35,0),new Vector3(.1,2.7,.1));batches.add('observed-play-chains','cylinder',mats.metal,at(5+a*.45,1.6,0),new Vector3(.025,2,.025));}
      batches.add('observed-play-swing-beam','box',mats.playYellow,at(5,2.7,0),new Vector3(3.8,.12,.15),yaw);
      batches.add('observed-play-swing-seat','box',mats.rubber,at(5,.6,0),new Vector3(1,.08,.35),yaw);
    } else if(object.kind==='monument') {
      playEquipment(object,x,y,z,yaw,batches,mats);
      // Solid granite base and pedestal; the figure above is out of reach.
      const c=Math.cos(yaw),s=Math.sin(yaw),r=2.1,polygon:Point[]=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
      solids.push({id:object.id,polygon,bottom:y,top:y+2.9});
    } else if(object.kind.startsWith('play-')||object.kind==='sign-board'||object.kind==='trail-barrier'||object.kind==='forest-swing'||object.kind==='outdoor-gym') {
      if(object.kind==='sign-board'&&object.color)mats['paint-'+object.color]??=painted(mats.trim,object.color);
      playEquipment(object,x,y,z,yaw,batches,mats);
    } else if(object.kind==='fence') {
      const length=object.length??4,green=object.color==='green';
      const at=(s:number,h:number)=>new Vector3(x+Math.cos(yaw)*s,y+h,z-Math.sin(yaw)*s);
      const fm=green?mats.playGreen:mats.play,fh=green?1.1:1.4;
      for(let d=-length/2;d<=length/2+.01;d+=green?2.5:2)batches.add('observed-fence-posts-'+fm.name,'cylinder',fm,at(d,fh/2),new Vector3(.055,fh,.055));
      for(const h of green?[.12,fh-.06]:[.24,1.25])batches.add('observed-fence-rails-'+fm.name,'box',fm,at(0,h),new Vector3(length,.045,.045),yaw);
      for(let d=-length/2;d<length/2;d+=green?.13:.22)batches.add('observed-fence-bars-'+fm.name,'box',fm,at(d,green?fh/2:.75),new Vector3(.018,green?fh-.12:1,.018),yaw);
      const c=Math.cos(yaw),s=Math.sin(yaw),polygon:Point[]=[[-length/2,-.05],[length/2,-.05],[length/2,.05],[-length/2,.05]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
      solids.push({id:object.id,polygon,bottom:y,top:y+fh});
    }
    else {
      const width=3.4,depth=5.5,height=2.5;
      batches.add('override-'+object.kind,'box',mats.plinth,new Vector3(x,y+height/2,z),new Vector3(width,height,depth),yaw);
      const c=Math.cos(yaw),s=Math.sin(yaw),polygon:Point[]=[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
      solids.push({id:object.id,polygon,bottom:y,top:y+height});
    }
    });
  }
  return items;
}

function painted(base:StandardMaterial,color:string){
  const m=base.clone('sign-'+color);m.diffuseColor=Color3.FromHexString(color);return m;
}
function bench(batch:Batches,mats:Record<string,StandardMaterial>,x:number,z:number,yaw:number,ground=terrainHeight) {
  const y=ground(x,z);
  batch.add('bench-seats','box',mats.wood,new Vector3(x,y+.48,z),new Vector3(1.8,.1,.48),yaw);
  batch.add('bench-backs','box',mats.wood,new Vector3(x+Math.sin(yaw)*.19,y+.85,z+Math.cos(yaw)*.19),new Vector3(1.8,.52,.08),yaw);
  for(const side of [-1,1])batch.add('bench-legs','box',mats.metal,new Vector3(x+Math.cos(yaw)*side*.68,y+.22,z-Math.sin(yaw)*side*.68),new Vector3(.08,.45,.43),yaw);
}
function car(batch:Batches,mats:Record<string,StandardMaterial>,year:Year,x:number,z:number,yaw:number,variant:number) {
  const y=terrainHeight(x,z),length=year===2025?4.5:4.1,height=year===2025?1.5:1.35;
  const mat=mats['car'+variant];
  batch.add('car-bodies-'+variant,'box',mat,new Vector3(x,y+.55,z),new Vector3(1.78,.55,length),yaw);
  batch.add('car-cabins','box',mats.carGlass,new Vector3(x,y+1.02,z-.1),new Vector3(1.5,height-.65,2.1),yaw);
  batch.add('car-roofs-'+variant,'box',mat,new Vector3(x,y+height-.05,z-.1),new Vector3(1.53,.08,1.95),yaw);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const side of [-1,1])for(const end of [-1,1]) {
    const px=side*.87,pz=end*length*.32;
    batch.add('car-wheels','cylinder',mats.rubber,new Vector3(x+px*c+pz*s,y+.32,z-px*s+pz*c),new Vector3(.55,.18,.55),yaw+Math.PI/2,Math.PI/2);
  }
}

type EnvObject=NonNullable<WorldData['environment']>['objects'][number];
/** Original authored playground pieces interpreted from 2025 public views; sizes estimated. */
function playEquipment(o:EnvObject,x:number,y:number,z:number,yaw:number,b:Batches,m:Record<string,StandardMaterial>){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  // a: across (local x), w: along (local z), h: height above ground.
  const at=(a:number,h:number,w:number)=>new Vector3(x+c*a+s*w,y+h,z-s*a+c*w);
  const box=(key:string,mat:StandardMaterial,a:number,h:number,w:number,sx:number,sy:number,sz:number,pitch=0)=>b.add('play-'+key+'-'+mat.name,'box',mat,at(a,h,w),new Vector3(sx,sy,sz),yaw,pitch);
  const post=(mat:StandardMaterial,a:number,w:number,h:number,r=.11)=>b.add('play-posts-'+mat.name,'cylinder',mat,at(a,h/2,w),new Vector3(r,h,r));
  const roof=(mat:StandardMaterial,a:number,h:number,w:number,r:number,tall=.8)=>b.add('play-roofs-'+mat.name,'cone',mat,at(a,h+tall/2,w),new Vector3(r*2,tall,r*2),yaw);
  const W=o.width??8,D=o.depth??5;
  if(o.kind==='monument'){
    // War memorial (Текстильщиков, 1975), simplified: stepped granite base, tall pedestal and a dark
    // bronze soldier in a cape with a raised rifle, about 4 m. Proportions from photographs, not measured.
    const g=m.granite??m.plinth,br=m.bronze??m.metal;
    box('memorial-steps',g,0,.15,0,4.2,.3,4.2);box('memorial-steps',g,0,.42,0,3.4,.25,3.4);
    box('memorial-pedestal',g,0,1.65,0,1.9,2.2,1.6);box('memorial-pedestal-cap',g,0,2.82,0,2.15,.16,1.85);
    const top=2.9;
    for(const a of [-.22,.22])box('memorial-legs',br,a,top+.85,a>0?.12:-.1,.3,1.7,.38);
    box('memorial-torso',br,0,top+2.25,0,.85,1.2,.5);
    box('memorial-cape',br,0,top+1.75,-.38,1.25,2.3,.14,-.12);
    b.add('play-memorial-head-'+br.name,'sphere',br,at(0,top+3.12,0),new Vector3(.42,.48,.42));
    box('memorial-arm',br,.5,top+2.75,0,.22,1.05,.24,.25);
    box('memorial-rifle',br,.62,top+3.45,.05,.08,1.25,.08,.2);
    box('memorial-arm',br,-.48,top+2.05,.05,.2,.95,.22);
    return;
  }
  if(o.kind==='forest-swing'){
    // The uploaded rear-courtyard view shows a simple green frame, not a tower.
    for(const a of [-1.5,1.5])for(const dw of [-.5,.5])b.add('photo-swing-legs','box',m.playGreen,at(a,1.28,dw),new Vector3(.075,2.58,.075),yaw,dw>0?-.18:.18);
    box('photo-swing-beam',m.playGreen,0,2.53,0,3.35,.09,.09);
    for(const a of [-.75,.75]) {
      for(const dw of [-.24,.24])box('photo-swing-chain',m.metal,a+dw,1.46,0,.025,1.6,.025);
      box('photo-swing-seat',m.wood,a,.64,0,.54,.07,.3);
    }
  } else if(o.kind==='outdoor-gym'){
    // Photo-derived blue uprights/red bars and a single basketball board.
    for(const a of [-2.1,0,2.1])post(m.playBlue,a,0,2.75,.09);
    for(const h of [1.7,2.25])box('photo-gym-bar',m.playRed,-1.05,h,0,2.1,.07,.07);
    box('photo-gym-high-bar',m.playRed,1.05,2.72,0,2.1,.07,.07);
    post(m.playBlue,3.1,0,3.3,.12);
    box('photo-gym-board',m.light,3.1,3.15,.18,1.2,.8,.06);
    b.add('photo-gym-hoop','torus',m.playRed,at(3.1,2.72,.55),new Vector3(.48,.48,.48),yaw,Math.PI/2);
  } else if(o.kind==='play-complex'){
    const posts=o.color==='forest'?m.playGreen:m.playBlue;
    const cap=o.color==='orange'?m.playOrange:o.color==='forest'?m.playGreen:m.playTeal;
    // Multi-tower complex: blue panel walls, red climbing wall, teal mushroom roofs, slides.
    const towers:[number,number,number][]=[[-W*.32,-D*.2,1.2],[0,D*.15,1.5],[W*.3,-D*.15,1.2],[W*.05,-D*.35,.9]];
    for(const [a,w,h] of towers){
      for(const da of [-.6,.6])for(const dw of [-.6,.6])post(posts,a+da,w+dw,h+1.6,.09);
      box('decks',m.playYellow,a,h,w,1.3,.1,1.3);roof(cap,a,h+1.6,w,1.0,.55);
      for(const dw of [-.62,.62])box('panels',posts,a,h+.45,w+dw,1.2,.7,.06);
    }
    box('bridges',m.playOrange,-W*.16,1.25,-D*.02,W*.3,.08,.9);box('bridges',m.playOrange,W*.15,1.3,0,W*.28,.08,.9);
    for(const dw of [-.45,.45]){box('bridge-rails',posts,-W*.16,1.7,-D*.02+dw,W*.3,.05,.05);box('bridge-rails',posts,W*.15,1.75,dw,W*.28,.05,.05);}
    box('climb-walls',m.playRed,-W*.08,.85,D*.42,1.5,1.7,.12,-.35);
    for(let k=0;k<5;k++)b.add('play-holds-'+m.playYellow.name,'sphere',m.playYellow,at(-W*.08-.5+k*.25,.4+k*.28,D*.42-.05-k*.08),new Vector3(.12,.1,.1));
    // Local Z is the long axis of a pitched box. Tilt both chutes down away from the deck.
    for(const dir of [-1,1]){
      const chute=dir<0||o.color==='forest'?m.playYellow:m.playRed;
      const x0=dir<0?-W*.32:W*.3,z0=dir<0?-D*.2:-D*.15;
      const end=x0+dir*1.9;
      b.add('play-chutes-'+chute.name,'box',chute,at(end,.65,z0),new Vector3(.78,.08,2.85),yaw+dir*Math.PI/2,.397);
      for(const side of [-1,1])b.add('play-chute-edges-'+chute.name,'box',chute,at(end,.75,z0+side*.37),new Vector3(.07,.22,2.85),yaw+dir*Math.PI/2,.397);
    }
    for(let k=0;k<5;k++)box('steps',m.playOrange,W*.05,.18+k*.18,-D*.35-.9-k*.22,.8,.06,.25);
  } else if(o.kind==='play-tower'){
    const h=1.3,mat=o.color==='orange'?m.playOrange:m.playYellow;
    for(const da of [-.7,.7])for(const dw of [-.7,.7])post(mat,da,dw,h+(o.color==='orange'?1.4:1.9),.1);
    box('decks',m.playBlue,0,h,0,1.5,.1,1.5);
    if(o.color==='orange'){for(const h2 of [h+.5,h+1.0,h+1.4])box('tower-bars',m.playOrange,0,h2,.72,1.4,.05,.05);}
    else roof(m.playYellow,0,h+1.9,0,1.1,.9);
    b.add('play-slides-tilted-'+m.playRed.name,'box',m.playRed,at(0,h/2+.05,1.95),new Vector3(.75,.08,3.0),yaw,.45);
    for(const da of [-.4,.4])b.add('play-slide-sides-'+m.playRed.name,'box',m.playRed,at(da,h/2+.2,1.95),new Vector3(.06,.25,3.0),yaw,.45);
    for(let k=0;k<5;k++)box('ladders',m.playOrange,0,.25+k*.25,-.95,.7,.05,.05);
    for(const da of [-.36,.36])b.add('play-ladder-rails-'+m.playOrange.name,'box',m.playOrange,at(da,.7,-1.0),new Vector3(.05,1.5,.05),yaw,-.2);
  } else if(o.kind==='play-swing'){
    const paint=o.color==='blue'?m.playBlue:m.playOrange;
    for(const a of [-W/2,W/2])for(const dw of [-.6,.6])b.add('play-swing-legs-'+paint.name,'box',paint,at(a,1.2,dw*.9),new Vector3(.08,2.45,.08),yaw,dw>0?-.25:.25);
    box('swing-beams',paint,0,2.4,0,W,.1,.1);
    for(const a of [-W/4,W/4]){for(const dw of [-.2,.2])box('swing-chains',m.metal,a+dw,1.5,0,.02,1.8,.02);box('swing-seats',m.rubber,a,.55,0,.5,.06,.25);}
  } else if(o.kind==='play-rocker'){
    b.add('play-rocker-springs-'+m.metal.name,'cylinder',m.metal,at(0,.25,0),new Vector3(.16,.5,.16));
    box('rocker-bodies',o.color==='blue'?m.playBlue:m.playYellow,0,.62,0,.3,.35,.8);box('rocker-heads',m.playRed,0,.85,.35,.25,.3,.12);
  } else if(o.kind==='play-ring'){
    b.add('play-rings-'+m.playYellow.name,'torus',m.playYellow,at(0,1.05,0),new Vector3(2.0,2.0,2.0),yaw,Math.PI/2);
    for(let k=-2;k<=2;k++)box('ring-rungs',m.playOrange,0,1.05+k*.32,0,.05,.05,1.6);
  } else if(o.kind==='play-arch'){
    for(const a of [-.45,.45])post(m.playYellow,a,0,1.1,.07);box('arch-tops',m.playYellow,0,1.12,0,.98,.07,.07);
  } else if(o.kind==='play-climber'){
    for(const a of [-W/2,W/2])post(m.playYellow,a,0,2.1,.08);box('climber-beams',m.playYellow,0,2.1,0,W,.08,.08);
    box('climber-panels',m.playGreen,-W/4,1.0,0,W/2-.1,1.8,.06);
    for(let k=0;k<6;k++)box('climber-rungs',m.playYellow,W/4,.3+k*.32,0,W/2-.1,.04,.04);
  } else if(o.kind==='play-carousel'){
    b.add('play-carousel-discs-'+m.playBlue.name,'cylinder',m.playBlue,at(0,.25,0),new Vector3(1.6,.08,1.6));
    b.add('play-carousel-posts-'+m.metal.name,'cylinder',m.metal,at(0,.6,0),new Vector3(.08,.7,.08));
    b.add('play-carousel-rings-'+m.playRed.name,'torus',m.playRed,at(0,.85,0),new Vector3(1.2,1.2,1.2));
  } else if(o.kind==='trail-barrier'){
    for(const a of [-2,2])post(m.playRed,a,0,1.08,.11);
    for(let i=0;i<9;i++)box('barrier',i%2?m.playRed:m.trim,(i-4)*.45,.95,0,.45,.12,.1);
    box('barrier-plate',m.trim,.25,.76,0,.62,.34,.06);
  } else if(o.kind==='sign-board'){
    // `width` and `height` are of the board itself, its foot stands 0.9 m over the ground.
    const w=o.width??1,h=o.height??(w>2?1.5:.85),foot=o.height||w>2?.9:1.025,legs=Math.max(1,Math.round(w/2.2));
    for(let i=0;i<=legs;i++)post(m.metal,-w*.45+w*.9*i/legs,0,foot+h+.02,.05);
    box('sign-boards',m.trim,0,foot+h/2,0,w,h,.04);
    if(o.color)box('sign-boards-'+o.color,m['paint-'+o.color],0,foot+h/2,0,w-.16,h-.16,.07);
  }
}

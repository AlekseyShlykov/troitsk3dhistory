import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Batches } from './batch';
import { inLand, inPolygon, nearestOnSegment, seeded, terrainHeight } from '../world/math';
import type { Building, Point, Road, WorldData, Year } from '../world/types';
import type { CollisionWorld } from '../player/collision';
import { elevation } from '../world/elevation';
import { landAt, roadsAt } from '../timeline/environment';
import {courtsAt} from './courts';
import type {GroundStrip} from './surfaces';
import {stopsAt} from './stops';
import {spacesAt} from '../timeline/environment';

export function makeTerrain(scene:Scene,bounds:number[],mat:StandardMaterial) {
  const grid=elevation();if(!grid)throw new Error('Real elevation grid is required');
  const mesh=new Mesh('dem-relief',scene),positions:number[]=[],indices:number[]=[],uvs:number[]=[];
  for(let j=0;j<grid.rows;j++)for(let i=0;i<grid.columns;i++) {
    const x=grid.x0+i*grid.step,z=grid.z0+j*grid.step;
    positions.push(x,terrainHeight(x,z),z);uvs.push(x/2,z/2);
    if(i<grid.columns-1&&j<grid.rows-1){const a=j*grid.columns+i,b=a+1,c=a+grid.columns,d=c+1;indices.push(a,b,c,b,d,c);}
  }
  const colors:number[]=[];
  for(let i=0;i<positions.length;i+=3){const v=.93+.055*Math.sin(positions[i]/23)*Math.cos(positions[i+2]/31);colors.push(v,v,.98*v,1);}
  const vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.colors=colors;vd.uvs=uvs;vd.applyToMesh(mesh);
  mesh.material=mat;mesh.receiveShadows=true;mesh.isPickable=false;mesh.freezeWorldMatrix();return mesh;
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
export function surfaceMesh(scene:Scene,name:string,quads:GroundStrip[],mat:StandardMaterial,solid=false) {
  const mesh=new Mesh(name,scene),positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  const face=(p:number[][],uv:number[][])=>{
    const i=positions.length/3,triangle=p[2].every((v,j)=>v===p[3][j]);
    positions.push(...(triangle?p.slice(0,3):p).flat());uvs.push(...(triangle?uv.slice(0,3):uv).flat());indices.push(i,i+2,i+1);
    if(!triangle)indices.push(i+1,i+2,i+3);
  };
  let along=0;
  for(const [index,q] of quads.entries()) {
    const p=q.points.map((p,i)=>[p[0],q.heights[i],p[1]]);
    const length=Math.hypot(p[2][0]-p[0][0],p[2][2]-p[0][2]),curb=name.includes('-curb-');
    const scale=name.includes('grass-apron')?2:4;
    face(p,curb?[[along/4,0],[along/4,1],[(along+length)/4,0],[(along+length)/4,1]]:q.points.map(p=>[p[0]/scale,p[1]/scale]));
    if(solid) {
      const sides=[[0,2],[3,1],...(index===0?[[1,0]]:[]),...(index===quads.length-1?[[2,3]]:[])];
      for(const [a,b] of sides)face([p[a],p[b],[p[a][0],terrainHeight(p[a][0],p[a][2])+.015,p[a][2]],[p[b][0],terrainHeight(p[b][0],p[b][2])+.015,p[b][2]]],[[along/4,0],[(along+length)/4,0],[along/4,1],[(along+length)/4,1]]);
    }
    along+=length;
  }
  const vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
  mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;mat.backFaceCulling=false;return mesh;
}

export function vegetation(data:WorldData,buildings:Building[],year:Year,density:number,batches:Batches,mats:Record<string,StandardMaterial>,collision:CollisionWorld) {
  const random=seeded(data.meta.seed),bounds=data.meta.vegetationBounds??data.meta.bounds,expanded=data.meta.bounds;
  const originalDomain=[bounds[0]-100,bounds[1]-100,bounds[2]+100,bounds[3]+100];
  const extendedCount=data.meta.vegetationBounds?Math.ceil(14400*(expanded[2]-expanded[0]+200)*(expanded[3]-expanded[1]+200)/((bounds[2]-bounds[0]+200)*(bounds[3]-bounds[1]+200))):0;
  const age=1; // A forest in 1985 was not necessarily younger than a forest in 2025.
  const land=landAt(data,year),roads=roadsAt(data,year),forestPolygons=land.filter(l=>['forest','wood'].includes(l.kind));
  const clearOfRoad=roadClearance(roads),spaces=spacesAt(data,year),stops=stopsAt(data,year),courts=courtsAt(data,year);
  const trees:{id:string;position:Point;size:number}[]=[];
  const observed=(data.environment?.trees??[]).filter(t=>(t.from===undefined||year>=t.from)&&(t.to===undefined||year<=t.to));
  // Rejection sampling uses a fixed candidate sequence for all periods and settings.
  for(let i=0;i<14400+extendedCount;i++) {
    const area=i<14400?bounds:expanded;
    const x=area[0]-100+random()*(area[2]-area[0]+200),z=area[1]-100+random()*(area[3]-area[1]+200);
    const size=6+random()*6,rotation=random()*Math.PI*2,variant=Math.floor(random()*3),accept=random();
    if(i>=14400&&x>=originalDomain[0]&&x<=originalDomain[2]&&z>=originalDomain[1]&&z<=originalDomain[3])continue;
    const court=courts.some(c=>inPolygon([x,z],c.points));
    const forest=!court&&!spaces.some(s=>inPolygon([x,z],s.points))&&forestPolygons.some(l=>inLand([x,z],l));
    if(!forest||data.environment?.removed_ids.includes('tree-'+i)||accept>density||buildings.some(b=>inPolygon([x,z],b.footprint))||!clearOfRoad([x,z])||observed.some(t=>Math.hypot(x-t.position[0],z-t.position[1])<2.5)||stops.some(s=>Math.hypot(x-s.position[0],z-s.position[1])<7))continue;
    const h=size*age,y=terrainHeight(x,z),id='tree-'+i;
    batches.add('tree-trunks-'+variant,'cylinder',variant===0?mats.birch:mats.bark,new Vector3(x,y+h*.40,z),new Vector3(.22*age,h*.8,.22*age),rotation);
    const clusterRandom=seeded(i*43+4);
    for(let j=0;j<5;j++) {
      const angle=j*2.4,rad=j===0?0:h*.18,cy=y+h*(.62+clusterRandom()*.24);
      batches.add('canopy-'+variant,'sphere',mats['leaf'+variant],new Vector3(x+Math.cos(angle)*rad,cy,z+Math.sin(angle)*rad),new Vector3(h*.35,h*(.34+clusterRandom()*.1),h*.34),rotation+j);
      // Several interleaved planes give irregular leafy edges around each cluster.
      for(let k=0;k<3;k++)batches.add('leaves-'+variant,'plane',mats['spray'+variant],new Vector3(x+Math.cos(angle)*rad,cy,z+Math.sin(angle)*rad),new Vector3(h*.52,h*.55,1),rotation+k*Math.PI/3,Math.sin(j)*.3);
    }
    // Only trunks are solid; leaves never create invisible walking walls.
    collision.colliders.push({id,polygon:[[x-.15,z-.15],[x+.15,z-.15],[x+.15,z+.15],[x-.15,z+.15]],bottom:y,top:y+h*.72});
    trees.push({id,position:[x,z],size:h});
  }
  for(const tree of data.environment?.trees??[]) {
    if(data.environment?.removed_ids.includes(tree.id)||tree.from!==undefined&&year<tree.from||tree.to!==undefined&&year>tree.to)continue;
    const [x,z]=tree.position,y=terrainHeight(x,z),h=tree.height*age;
    const spruce=tree.species==='spruce',radius=tree.crownRadius??h*.22;
    batches.add('observed-trunks-'+(tree.species??'birch'),'cylinder',tree.species==='birch'?mats.birch:mats.bark,new Vector3(x,y+h*.4,z),new Vector3(spruce?.34:.27,h*.8,spruce?.34:.27));
    if(spruce)for(let layer=0;layer<4;layer++)batches.add('observed-conifers','cone',mats.leaf0,new Vector3(x,y+h*(.45+layer*.145),z),new Vector3(radius*(2-layer*.36),h*.5,radius*(2-layer*.36)));
    else for(let layer=0;layer<5;layer++) {
      const angle=layer*2.4,rad=layer===0?0:radius*.5;
      batches.add('observed-canopy-'+(tree.species??'birch'),'sphere',mats.leaf1,new Vector3(x+Math.cos(angle)*rad,y+h*(.69+layer%2*.12),z+Math.sin(angle)*rad),new Vector3(radius*1.6,h*.38,radius*1.6));
    }
    collision.colliders.push({id:tree.id,polygon:[[x-.16,z-.16],[x+.16,z-.16],[x+.16,z+.16],[x-.16,z+.16]],bottom:y,top:y+h*.8});
    trees.push({id:tree.id,position:tree.position,size:h});
  }
  return trees;
}

export function streetFurniture(data:WorldData,year:Year,batches:Batches,mats:Record<string,StandardMaterial>,collision:CollisionWorld) {
  const street=roadsAt(data,year).filter(r=>r.name===data.meta.streetName&&r.points.length>4);
  const random=seeded(179),taken:Point[]=[];
  for(const road of street) {
    let carried=0;
    for(let i=0;i<road.points.length-1;i++) {
      const a=road.points[i],b=road.points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,nx=-dz,nz=dx,yaw=Math.atan2(dx,dz);
      // Generic lane paint is procedural; it is not claimed as a surveyed historical marking.
      for(let d=3;d<length;d+=7) {
        const x=a[0]+dx*d,z=a[1]+dz*d;
        batches.add('lane-dashes','box',mats.markings,new Vector3(x,terrainHeight(x,z)+.054,z),new Vector3(.11,.006,2.7),yaw);
      }
      for(let d=carried;d<length;d+=28) {
        const p:Point=[a[0]+dx*d,a[1]+dz*d];
        if(spacesAt(data,year).some(s=>inPolygon(p,s.points)||s.points.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<15)))continue;
        if(taken.some(t=>Math.hypot(t[0]-p[0],t[1]-p[1])<22))continue;
        if(stopsAt(data,year).some(s=>Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<12))continue;
        taken.push(p);
        for(const side of [-1,1]) {
          const x=p[0]+nx*(road.width/2+3.2)*side,z=p[1]+nz*(road.width/2+3.2)*side,y=terrainHeight(x,z);
          const lampHeight=year===2025?6.8:7.8;
          batches.add('lamp-poles','cylinder',mats.metal,new Vector3(x,y+lampHeight/2,z),new Vector3(.12,lampHeight,.12));
          collision.colliders.push({id:'lamp-'+x+'-'+z,polygon:[[x-.07,z-.07],[x+.07,z-.07],[x+.07,z+.07],[x-.07,z+.07]],bottom:y,top:y+lampHeight});
          batches.add('lamp-heads','box',mats.light,new Vector3(x-nx*side*.55,y+lampHeight,z-nz*side*.55),new Vector3(year===2025?.65:.9,.16,.35),yaw);
          if(side===1&&random()>.35) bench(batches,mats,x+dx*3,z+dz*3,yaw+Math.PI/2);
        }
        // Period-specific fleet density, silhouettes and muted colors are procedural.
        if(random()>(year===1985?.65:year===2005?.35:.1)) {
          const x=p[0]+nx*(road.width/2-1)*-1,z=p[1]+nz*(road.width/2-1)*-1;
          car(batches,mats,year,x,z,yaw,Math.floor(random()*3));
          const width=1.85,len=4.4,c=Math.cos(yaw),s=Math.sin(yaw);
          const polygon:Point[]=[[-width/2,-len/2],[width/2,-len/2],[width/2,len/2],[-width/2,len/2]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
          collision.colliders.push({id:'parked-car-'+x,polygon,bottom:terrainHeight(x,z),top:terrainHeight(x,z)+1.5});
        }
      }
      carried=(carried-length)%28;if(carried<0)carried+=28;
    }
  }
  // Courtyard equipment anchored to actual OSM playground polygons.
  for(const playground of landAt(data,year).filter(l=>l.kind==='playground')) {
    const x=playground.points.reduce((s,p)=>s+p[0],0)/playground.points.length,z=playground.points.reduce((s,p)=>s+p[1],0)/playground.points.length,y=terrainHeight(x,z);
    const paint=year===1985?mats.oxide:mats.play;
    for(const side of [-1,1]) {
      batches.add('swing-posts','cylinder',paint,new Vector3(x+side*2,y+1.35,z),new Vector3(.12,2.7,.12));
      batches.add('swing-chains','cylinder',mats.metal,new Vector3(x+side*.5,y+1.6,z),new Vector3(.025,2,.025));
    }
    batches.add('swing-beams','box',paint,new Vector3(x,y+2.7,z),new Vector3(4.2,.12,.15));
    batches.add('swing-seats','box',mats.wood,new Vector3(x,y+.6,z),new Vector3(1.2,.1,.4));
    bench(batches,mats,x+5,z,0);
  }
  for(const object of data.environment?.objects??[]) {
    if(data.environment?.removed_ids.includes(object.id)||object.from!==undefined&&year<object.from||object.to!==undefined&&year>object.to)continue;
    const [x,z]=object.position,y=terrainHeight(x,z),yaw=object.yaw??0;
    if(object.kind==='bench')bench(batches,mats,x,z,yaw);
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
    } else if(object.kind==='fence') {
      const length=object.length??4;
      const at=(s:number,h:number)=>new Vector3(x+Math.cos(yaw)*s,y+h,z-Math.sin(yaw)*s);
      for(let d=-length/2;d<=length/2+.01;d+=2)batches.add('observed-fence-posts','cylinder',mats.play,at(d,.7),new Vector3(.055,1.4,.055));
      for(const h of [.24,1.25])batches.add('observed-fence-rails','box',mats.play,at(0,h),new Vector3(length,.045,.045),yaw);
      for(let d=-length/2;d<length/2;d+=.22)batches.add('observed-fence-bars','box',mats.play,at(d,.75),new Vector3(.018,1,.018),yaw);
      const c=Math.cos(yaw),s=Math.sin(yaw),polygon:Point[]=[[-length/2,-.05],[length/2,-.05],[length/2,.05],[-length/2,.05]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
      collision.colliders.push({id:object.id,polygon,bottom:y,top:y+1.4});
    }
    else if(object.kind==='lamp') {
      batches.add('observed-lamp-poles','cylinder',mats.metal,new Vector3(x,y+3.4,z),new Vector3(.12,6.8,.12));
      batches.add('observed-lamp-heads','box',mats.light,new Vector3(x,y+6.8,z),new Vector3(.7,.16,.35),yaw);
    } else {
      const width=3.4,depth=5.5,height=2.5;
      batches.add('override-'+object.kind,'box',mats.plinth,new Vector3(x,y+height/2,z),new Vector3(width,height,depth),yaw);
      const c=Math.cos(yaw),s=Math.sin(yaw),polygon:Point[]=[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]].map(([px,pz])=>[x+px*c+pz*s,z-px*s+pz*c]);
      collision.colliders.push({id:object.id,polygon,bottom:y,top:y+height});
    }
  }
}
function bench(batch:Batches,mats:Record<string,StandardMaterial>,x:number,z:number,yaw:number) {
  const y=terrainHeight(x,z);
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

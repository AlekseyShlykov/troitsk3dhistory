import earcut from 'earcut';
import {pondLevel,pondMesh,pondShore} from './pond';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Batches} from './batch';
import type {Collider,Solids} from '../player/collision';
import {polygonTester,terrainHeight} from '../world/math';
import {elevation} from '../world/elevation';
import type {Landmark,Point,PublicSpace} from '../world/types';
import {stripQuads,type GroundStrip} from './surfaces';
export {spacesAt,landmarksAt} from '../timeline/environment';
export function polygonGround(points:Point[],lift:number):GroundStrip[]{
  const indices=earcut(points.flat()),out:GroundStrip[]=[];
  // Recursive subdivision follows the coarse relief without floating wide
  // triangles. Grounding consumes exactly these same triangles.
  const triangle=(a:Point,b:Point,c:Point,level=0)=>{
    if(level<4&&Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(a[0]-c[0],a[1]-c[1]),Math.hypot(c[0]-b[0],c[1]-b[1]))>6){
      const mid=(a:Point,b:Point):Point=>[(a[0]+b[0])/2,(a[1]+b[1])/2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
      triangle(a,ab,ca,level+1);triangle(ab,b,bc,level+1);triangle(ca,bc,c,level+1);triangle(ab,bc,ca,level+1);return;
    }
    // surfaceMesh uses (0,2,1); earcut is counterclockwise in map X/Z.
    // Reverse it here so Babylon's left-handed normals face the sky.
    const q=[a,c,b,b];out.push({points:q,heights:q.map(p=>terrainHeight(...p)+lift),bounds:[Math.min(a[0],b[0],c[0]),Math.min(a[1],b[1],c[1]),Math.max(a[0],b[0],c[0]),Math.max(a[1],b[1],c[1])]});
  };
  for(let i=0;i<indices.length;i+=3)triangle(points[indices[i]],points[indices[i+1]],points[indices[i+2]]);
  return out;
}
/** A field of many hectares lies exactly on the elevation grid: whole triangles of the
 * grid inside it, and those on its edge clipped by the outline. */
export function fieldGround(points:Point[],lift:number):GroundStrip[]{
  const grid=elevation();if(!grid)return polygonGround(points,lift);
  const out:GroundStrip[]=[],{x0,z0,step}=grid,inside=polygonTester(points);
  const add=(a:Point,b:Point,c:Point)=>{
    if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))[b,c]=[c,b];
    const q=[a,c,b,b];out.push({points:q,heights:q.map(p=>terrainHeight(...p)+lift),bounds:[Math.min(a[0],b[0],c[0]),Math.min(a[1],b[1],c[1]),Math.max(a[0],b[0],c[0]),Math.max(a[1],b[1],c[1])]});
  };
  /** The outline cut by the three sides of a triangle of the grid. */
  const clip=(t:Point[])=>{
    let ring=points;
    for(let i=0;i<3&&ring.length;i++){
      const a=t[i],b=t[(i+1)%3],side=(p:Point)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),next:Point[]=[];
      ring.forEach((p,k)=>{
        const q=ring[(k+1)%ring.length],u=side(p),v=side(q);
        if(u>=0)next.push(p);
        if(u>=0!==v>=0){const s=u/(u-v);next.push([p[0]+(q[0]-p[0])*s,p[1]+(q[1]-p[1])*s]);}
      });
      ring=next;
    }
    if(ring.length<3)return;
    const idx=earcut(ring.flat());
    for(let i=0;i<idx.length;i+=3){
      const [a,b,c]=[ring[idx[i]],ring[idx[i+1]],ring[idx[i+2]]];
      if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>.02)add(a,b,c);
    }
  };
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  for(let j=Math.floor((Math.min(...zs)-z0)/step);z0+j*step<Math.max(...zs);j++)for(let i=Math.floor((Math.min(...xs)-x0)/step);x0+i*step<Math.max(...xs);i++){
    const at=(di:number,dj:number):Point=>[x0+(i+di)*step,z0+(j+dj)*step],corners=[at(0,0),at(1,0),at(0,1),at(1,1)];
    const box=[...at(0,0),...at(1,1)],touched=points.some((p,k)=>{
      const q=points[(k+1)%points.length];
      return Math.max(p[0],q[0])>=box[0]&&Math.min(p[0],q[0])<=box[2]&&Math.max(p[1],q[1])>=box[1]&&Math.min(p[1],q[1])<=box[3];
    });
    const [a,b,c,d]=corners;
    if(touched){clip([a,b,c]);clip([b,d,c]);}
    else if(inside(at(.5,.5))){add(a,b,c);add(b,d,c);}
  }
  return out;
}
/** Approach polygons have no centreline. Only border their two long sides,
 * leaving the porch, a crossing walk and the end at the drive accessible. */
export function walkKerbs(s:PublicSpace):GroundStrip[]{
  if(s.points.length!==4||!['asphalt','slabs','worn-slabs','grey-pavers','red-paving'].includes(s.style))return [];
  const f=s.points,d=f.map(([x,z],i)=>Math.hypot(x-f[(i+1)%4][0],z-f[(i+1)%4][1]));
  const k=d[0]+d[2]>d[1]+d[3]?0:1;
  const width=Math.max(d[1-k],d[3-k]),length=Math.min(d[k],d[k+2]);
  if(width>4.8||width<.6||length<1.45*width)return [];
  const area=f.reduce((a,[x,z],i)=>a+x*f[(i+1)%4][1]-z*f[(i+1)%4][0],0);
  return [k,k+2].flatMap(i=>stripQuads([f[i],f[(i+1)%4]],.16,s.lift+.035,area>0?-.08:.08,undefined,1,true));
}

export function playSurface([x,z]:Point,width:number,depth:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(a:number,b:number):Point=>[x+c*a+s*b,z-s*a+c*b];
  const u=width/2,v=depth/2;
  return polygonGround([at(-u,-v),at(u,-v),at(u,v),at(-u,v)],.035);
}

export function spaceGround(s:PublicSpace){
  const quads=polygonGround(s.points,s.lift);
  if(s.bordered){
    // Use the first edge as the longitudinal axis and put one border
    // across the approach, even when the pavement is clipped.
    const [[x,z],[a,b],,[c,d]]=s.points,dx=a-x,dz=b-z,L=Math.hypot(dx,dz),W=Math.hypot(c-x,d-z);
    const uv=(u:number,v:number):Point=>[((u-x)*dx+(v-z)*dz)/(4*L),((u-x)*(c-x)+(v-z)*(d-z))/(W*W)];
    for(const q of quads)q.surfaceUV=uv;
  }
  return quads;
}
export const planterGround=(l:Landmark)=>l.kind==='planter'&&l.points?polygonGround(l.points,(l.height??.48)-.05):[];
export function landmarkPoint(l:Landmark,s:number,d:number):Point {
  const yaw=l.yaw??0;return [l.position[0]+Math.cos(yaw)*s+Math.sin(yaw)*d,l.position[1]-Math.sin(yaw)*s+Math.cos(yaw)*d];
}
export function stairGround(l:Landmark):GroundStrip[]{
  if(l.kind!=='circle-stair'&&l.kind!=='terrace')return [];
  const terrace=l.kind==='terrace',steps=terrace?4:22,rise=terrace?.14:3.65/steps,run=terrace?.38:.31,width=terrace?(l.width??14):2.1,out:GroundStrip[]=[],base=terrainHeight(...l.position)+.08;
  for(let i=0;i<steps;i++){
    const x=(terrace?0:-7.5)+i*run,d=terrace?0:1.8,q=[landmarkPoint(l,x,d-width/2),landmarkPoint(l,x,d+width/2),landmarkPoint(l,x+run,d-width/2),landmarkPoint(l,x+run,d+width/2)];
    out.push({points:q,heights:q.map(()=>base+(i+1)*rise),bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});
  }
  if(!terrace){
    const q=[landmarkPoint(l,-.8,.75),landmarkPoint(l,-.8,2.85),landmarkPoint(l,15.5,.75),landmarkPoint(l,15.5,2.85)];
    out.push({points:q,heights:q.map(()=>base+3.75),bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))],minimumApproachHeight:base+3.4});
  }else{
    const depth=l.depth??5,q=[landmarkPoint(l,1.52,-width/2),landmarkPoint(l,1.52,width/2),landmarkPoint(l,1.52+depth,-width/2),landmarkPoint(l,1.52+depth,width/2)];
    out.push({points:q,heights:q.map(()=>base+.56),bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});
  }
  return out;
}
/** Brick screen with a genuinely open circular aperture, rather than a decal. */
const wallProfile=(l:Landmark)=>({w:l.width??6.4,h:l.height??8.1,r:l.radius??1.95,cy:5.8,depth:.45,n:48});
export function circleCollider(l:Landmark):Collider{
  const {w,h,r,cy,depth,n}=wallProfile(l),yaw=l.yaw??0,bottom=terrainHeight(...l.position)+.08;
  return {id:l.id+'-wall',bottom,top:bottom+h,
    polygon:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>landmarkPoint(l,u*w/2,v*depth/2)),
    opening:{center:l.position,axis:[Math.cos(yaw),-Math.sin(yaw)],y:bottom+cy,
      radius:r*Math.cos(Math.PI/n),halfDepth:depth/2}};
}
export function circleWall(scene:Scene,l:Landmark,mat:StandardMaterial){
  const {w,h,r,cy,depth,n:segments}=wallProfile(l);
  const outer:Point[]=[[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]],hole:Point[]=Array.from({length:segments},(_,i)=>[Math.cos(i/segments*Math.PI*2)*r,cy+Math.sin(i/segments*Math.PI*2)*r]);
  const rings=[outer,hole],all=rings.flat(),flat=all.flat(),tris=earcut(flat,[4]),p:number[]=[],uv:number[]=[],idx:number[]=[];
  const y=terrainHeight(...l.position)+.08;
  for(const d of [-depth/2,depth/2])for(const [s,h] of all){const a=landmarkPoint(l,s,d);p.push(a[0],y+h,a[1]);uv.push(s/2,h/2);}
  const n=all.length;
  for(let i=0;i<tris.length;i+=3){const [a,b,c]=tris.slice(i,i+3);idx.push(a,b,c,n+a,n+c,n+b);}
  let start=0;
  for(const ring of rings){for(let j=0;j<ring.length;j++){const a=start+j,b=start+(j+1)%ring.length;idx.push(a,n+a,b,b,n+a,n+b);}start+=ring.length;}
  const mesh=new Mesh(l.id+'-aperture',scene),vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(p,idx,normals);vd.positions=p;vd.indices=idx;vd.normals=normals;vd.uvs=uv;vd.applyToMesh(mesh);mesh.material=mat;mat.backFaceCulling=false;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();return mesh;
}
export function renderLandmark(scene:Scene,l:Landmark,batch:Batches,m:Record<string,StandardMaterial>,collision:Solids,meshes:Mesh[],footing?:number){
  const ground=footing??terrainHeight(...l.position)+.08,yaw=l.yaw??0;
  const at=(s:number,h:number,d:number)=>{const p=landmarkPoint(l,s,d);return new Vector3(p[0],ground+h,p[1]);};
  const box=(key:string,mat:StandardMaterial,s:number,h:number,d:number,w:number,height:number,depth:number)=>batch.add('landmark-'+key,'box',mat,at(s,h,d),new Vector3(w,height,depth),yaw);
  const solid=(id:string,points:Point[],height:number)=>collision.colliders.push({id:l.id+'-'+id,polygon:points,bottom:ground,top:ground+height});
  if(l.kind==='pond'&&l.points){
    const shore=pondShore(l),y=pondLevel(l);
    meshes.push(pondMesh(scene,l,m.pond));
    collision.colliders.push({id:l.id,polygon:shore,bottom:y-3,top:y+1.2});
  }else if(l.kind==='circle-stair'){
    meshes.push(circleWall(scene,l,m.entryBrick));
    collision.colliders.push(circleCollider(l));
    for(const q of stairGround(l).filter(q=>q.minimumApproachHeight===undefined)){
      const a=q.points[0],b=q.points[3],y=q.heights[0]-ground;
      const p=new Vector3((a[0]+b[0])/2,ground+y/2,(a[1]+b[1])/2);
      batch.add('bookshop-exterior-stairs','box',m.entryBrick,p,new Vector3(.31,y,2.1),yaw);
      batch.add('bookshop-exterior-stair-treads','box',m.trim,new Vector3(p.x,ground+y-.025,p.z),new Vector3(.33,.05,2.14),yaw);
    }
    box('stair-bridge',m.trim,7.5,3.6,1.8,16,.3,2.1);
    for(const side of [-1,1])box('bridge-parapet',m.entryBrick,7.5,4.18,1.8+side,16,.9,.25);
    for(const s of [2,14])for(const d of [.65,2.95]){box('bridge-support',m.entryBrick,s,1.75,d,.35,3.5,.35);solid('support-'+s+'-'+d,[landmarkPoint(l,s-.175,d-.175),landmarkPoint(l,s+.175,d-.175),landmarkPoint(l,s+.175,d+.175),landmarkPoint(l,s-.175,d+.175)],3.5);}
  }else if(l.kind==='terrace'){
    for(const q of stairGround(l)){
      const a=q.points[0],b=q.points[3],h=q.heights[0]-ground,len=Math.hypot(q.points[2][0]-a[0],q.points[2][1]-a[1]);
      batch.add('plaza-terrace-brick','box',m.entryBrick,new Vector3((a[0]+b[0])/2,ground+h/2,(a[1]+b[1])/2),new Vector3(len,h,l.width??14),yaw);
      batch.add('plaza-terrace-tread','box',m.trim,new Vector3((a[0]+b[0])/2,ground+h-.025,(a[1]+b[1])/2),new Vector3(len+.02,.05,(l.width??14)+.04),yaw);
    }
  }else if(l.kind==='planter'&&l.points){
    const h=l.height??.48;
    for(const [i,a] of l.points.entries()){
      const b=l.points[(i+1)%l.points.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),y=(terrainHeight(...a)+terrainHeight(...b))/2;
      batch.add('plaza-gray-brick-planter','box',m.plinth,new Vector3((a[0]+b[0])/2,y+h/2,(a[1]+b[1])/2),new Vector3(len,h,.3),Math.atan2(b[0]-a[0],b[1]-a[1])+Math.PI/2);
      batch.add('plaza-red-planter-cap','box',m.entryBrick,new Vector3((a[0]+b[0])/2,y+h,(a[1]+b[1])/2),new Vector3(len+.1,.08,.4),Math.atan2(b[0]-a[0],b[1]-a[1])+Math.PI/2);
    }
    if(l.treeHeight){
      const size=l.treeHeight;
      batch.add('bed-trunks','cylinder',m.bark,at(0,h+size*.35,0),new Vector3(.31,size*.72,.31));
      for(let i=0;i<5;i++){
        const a=i*2.4,r=i?size*.15:0;
        batch.add('canopy-bed','sphere',m.leaf1,at(r*Math.sin(a),h+size*(i ? .69 : .84),r*Math.cos(a)),new Vector3(size*.38,size*.42,size*.38));
      }
    }
    if(l.flowers){
      const [a,b,,d]=l.points;
      const n=Math.max(3,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/.48));
      for(let i=0;i<n;i++)for(const t of [.34,.66]){
        const u=(i+1)/(n+1),x=a[0]+u*(b[0]-a[0])+t*(d[0]-a[0]),z=a[1]+u*(b[1]-a[1])+t*(d[1]-a[1]);
        const y=terrainHeight(x,z)+h;
        batch.add('bed-foliage','sphere',m.leaf1,new Vector3(x,y+.075,z),new Vector3(.58,.34,.49));
        const flower=i%3?m.playRed:m.playYellow;
        batch.add('bed-flowers-'+flower.name,'sphere',flower,new Vector3(x,y+.24,z),new Vector3(.19,.12,.19));
      }
    }
    solid('bed',l.points,h);
  }else if(l.kind==='square-fountain'){
    const w=l.width??7,d=l.depth??10;
    box('fountain-water',m.water,0,.23,0,w,.045,d);
    for(const side of [-1,1]){box('fountain-rim',m.entryBrick,side*w/2,.24,0,.3,.48,d+.3);box('fountain-rim',m.entryBrick,0,.24,side*d/2,w,.48,.3);}
    for(const x of [-2,0,2])for(const z of [-3,0,3])batch.add('fountain-jets','cylinder',m.water,at(x,.65,z),new Vector3(.035,.85,.035));
    solid('basin',[landmarkPoint(l,-w/2,-d/2),landmarkPoint(l,w/2,-d/2),landmarkPoint(l,w/2,d/2),landmarkPoint(l,-w/2,d/2)],.5);
  }else if(l.kind==='cascade-fountain'){
    // Stepped fountain: a low jet pool at +s and stone-capped brick tiers rising
    // toward -s, each with a shallow water channel running down to the pool.
    const w=l.width??18,d=l.depth??9,n=l.tiers??4,pool=6,tierRun=(w-pool)/n,s0=-w/2,rise=.3;
    const p0=w/2-pool;
    box('cascade-pool-water',m.water,p0+pool/2,.28,0,pool-.6,.04,d-.6);
    for(const side of [-1,1]){box('cascade-riser',m.entryBrick,p0+pool/2,.22,side*(d/2-.15),pool,.44,.3);box('cascade-cap',m.plinth,p0+pool/2,.47,side*(d/2-.15),pool+.04,.06,.4);}
    box('cascade-riser',m.entryBrick,w/2-.15,.22,0,.3,.44,d);box('cascade-cap',m.plinth,w/2-.15,.47,0,.4,.06,d+.04);
    for(const x of [p0+1.3,p0+3,p0+4.7])for(const z of [-d/4,0,d/4])batch.add('fountain-jets','cylinder',m.water,at(x,.8,z),new Vector3(.04,1.05,.04));
    for(let k=0;k<n;k++){
      const a=p0-(k+1)*tierRun,c=p0-k*tierRun,h=.5+(k+1)*rise;
      box('cascade-riser',m.entryBrick,(a+c)/2,h/2-.03,0,c-a,h-.06,d);
      box('cascade-cap',m.plinth,(a+c)/2,h-.03,0,c-a+.04,.06,d+.04);
      box('cascade-channel',m.water,(a+c)/2,h+.005,0,c-a,.02,d*.3);
      box('cascade-lip',m.water,c+.04,h/2,0,.08,h,d*.3);
    }
    solid('cascade',[landmarkPoint(l,s0,-d/2),landmarkPoint(l,w/2,-d/2),landmarkPoint(l,w/2,d/2),landmarkPoint(l,s0,d/2)],.5+n*rise);
  }else if(l.kind==='plaza-bench'){
    // Long concrete-ended bench with a brick-clad body (2025 square views).
    const w=l.width??4.2;
    for(const side of [-1,1])box('plaza-bench-end',m.trim,side*(w/2-.25),.25,0,.5,.5,.55);
    box('plaza-bench-body',m.entryBrick,0,.2,0,w-1,.4,.42);box('plaza-bench-top',m.trim,0,.43,0,w-.96,.06,.5);
    solid('bench',[landmarkPoint(l,-w/2,-.28),landmarkPoint(l,w/2,-.28),landmarkPoint(l,w/2,.28),landmarkPoint(l,-w/2,.28)],.5);
  }else if(l.kind==='round-bench'){
    // Ring of wooden slats on a concrete plinth around a young tree (2025 forecourts).
    const r=(l.width??3.6)/2,n=14;
    for(let k=0;k<n;k++){const a=k/n*Math.PI*2,x=Math.cos(a)*(r-.3),z=Math.sin(a)*(r-.3);
      batch.add('round-bench-seat','box',m.wood,at(x,.44,z),new Vector3(.5,.06,2*Math.PI*(r-.3)/n+.04),-a+(l.yaw??0));
      batch.add('round-bench-plinth','box',m.trim,at(x,.2,z),new Vector3(.36,.4,2*Math.PI*(r-.3)/n+.02),-a+(l.yaw??0));}
    batch.add('round-bench-soil','cylinder',m.plinth,at(0,.08,0),new Vector3(2*(r-.6),.16,2*(r-.6)));
    solid('bench',[landmarkPoint(l,-r,-r),landmarkPoint(l,r,-r),landmarkPoint(l,r,r),landmarkPoint(l,-r,r)],.48);
  }else if(l.kind==='globe-lamp'){
    const h=l.height??4.4;
    batch.add('globe-lamp-pole','cylinder',m.metal,at(0,h/2,0),new Vector3(.13,h,.13));batch.add('globe-lamp-foot','cylinder',m.metal,at(0,.25,0),new Vector3(.26,.5,.26));
    if(l.variant==='stack'){
      for(const [s,y] of [[.32,h+.05],[-.05,h+.55]] as const){box('globe-lamp-arm',m.metal,s/2,y-.3,0,Math.abs(s)+.06,.05,.05);batch.add('globe-lamp-globe','sphere',m.light,at(s,y,0),new Vector3(.52,.52,.52));}
    }else{
      box('globe-lamp-arm',m.metal,0,h-.15,0,1.3,.06,.06);
      for(const s of [-.62,.62]){box('globe-lamp-neck',m.metal,s,h,0,.06,.25,.06);batch.add('globe-lamp-globe','sphere',m.light,at(s,h+.33,0),new Vector3(.55,.55,.55));}
    }
    solid('pole',[landmarkPoint(l,-.15,-.15),landmarkPoint(l,.15,-.15),landmarkPoint(l,.15,.15),landmarkPoint(l,-.15,.15)],h);
  }else if(l.kind==='banner'){
    // Plain coloured banner; no lettering or emblem is reproduced.
    const w=l.width??12,h=l.height??1.1,y=l.elevation??3.6;
    box('banner-cloth',m.playBlue,0,y+h/2,0,w,h,.03);
    for(const yy of [y+.06,y+h-.06])box('banner-band',m.trim,0,yy,0,w,.08,.035);
  }else if(l.kind==='mns'){
    box('mns-base',m.trim,0,.18,0,2.2,.36,2.2);box('mns-science-stone',m.plinth,0,.9,0,1.3,1.4,1.3);
    for(const s of [-1,1])for(const d of [-1,1])box('mns-frame',m.oxide,s*.9,1.1,d*.9,.08,2,.08);
    for(const s of [-1,1]){box('mns-frame-top',m.oxide,0,2.1,s*.9,1.9,.08,.08);box('mns-frame-top',m.oxide,s*.9,2.1,0,.08,.08,1.9);}
    for(const s of [-1,1])batch.add('mns-glasses','torus',m.oxide,at(s*.4,2.15,0),new Vector3(.65,.12,.5));
    solid('base',[landmarkPoint(l,-1.1,-1.1),landmarkPoint(l,1.1,-1.1),landmarkPoint(l,1.1,1.1),landmarkPoint(l,-1.1,1.1)],2.3);
  }
}

import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {CreateLineSystem} from '@babylonjs/core/Meshes/Builders/linesBuilder';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {Collider,CollisionWorld} from '../player/collision';
import type {Point,PowerLine,PowerTower,WorldData,Year} from '../world/types';
import {terrainHeight} from '../world/math';
import {material} from './materials';

type V=[number,number,number];
/** Typical double-circuit towers: cross-arm heights and half-lengths ("barrel" outline). */
const TYPES={
  110:{suspension:{base:1.45,waist:.62,top:30,arms:[[19,2.4],[23,4.1],[27,2.4]],string:1.3},anchor:{base:2.6,waist:.95,top:27.5,arms:[[14.5,3],[18.5,4.6],[22.5,3]],string:0}},
  35:{suspension:{base:1.1,waist:.45,top:22,arms:[[13,1.9],[16,3],[19,1.9]],string:.75},anchor:{base:1.9,waist:.7,top:22,arms:[[12,2.2],[15,3.3],[18,2.2]],string:0}},
} as const;
export const powerLinesAt=(data:WorldData,year:Year)=>(data.environment?.powerLines??[]).filter(l=>l.years.includes(year));
const typeOf=(line:PowerLine,t:PowerTower)=>TYPES[line.voltage][t.kind==='anchor'?'anchor':'suspension'];

/** Direction across the line at a tower: the bisector of its two spans. */
export function towerAcross(line:PowerLine,i:number):Point{
  const a=line.towers[Math.max(0,i-1)].at,b=line.towers[i].at,c=line.towers[Math.min(line.towers.length-1,i+1)].at;
  const unit=(p:Point,q:Point):Point=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);return d?[(q[0]-p[0])/d,(q[1]-p[1])/d]:[0,0];};
  const u=unit(a,b),v=unit(b,c),x=u[0]+v[0],z=u[1]+v[1],d=Math.hypot(x,z)||1;
  return [-z/d,x/d];
}
/** Six conductors and the ground wire, in the same order on every tower. */
export function wirePoints(line:PowerLine,i:number):V[]{
  const t=line.towers[i],[nx,nz]=towerAcross(line,i),y=terrainHeight(...t.at),k=typeOf(line,t);
  return [...k.arms.flatMap(([h,half])=>[1,-1].map(s=>[t.at[0]+nx*half*s,y+h-k.string,t.at[1]+nz*half*s] as V)),[t.at[0],y+k.top,t.at[1]]];
}
export function spanWires(line:PowerLine,steps=10):V[][]{
  const out:V[][]=[];
  for(let i=1;i<line.towers.length;i++){
    const a=wirePoints(line,i-1),b=wirePoints(line,i),[p,q]=[line.towers[i-1].at,line.towers[i].at],length=Math.hypot(q[0]-p[0],q[1]-p[1]);
    a.forEach((s,w)=>{
      const e=b[w],sag=Math.min(line.voltage===110?6:4.6,length*length/(w===6?9000:6500));
      out.push(Array.from({length:steps+1},(_,k)=>{const t=k/steps;return [s[0]+(e[0]-s[0])*t,s[1]+(e[1]-s[1])*t-4*sag*t*(1-t),s[2]+(e[2]-s[2])*t] as V;}));
    });
  }
  return out;
}

class Steel{
  positions:number[]=[];normals:number[]=[];indices:number[]=[];
  /** A bar with `sides` faces, optionally tapered. */
  bar(a:V,b:V,ra:number,rb=ra,sides=3){
    const d=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=Vector3.Cross(d,Math.abs(d.y)>.9?Vector3.Right():Vector3.Up()).normalize(),v=Vector3.Cross(d,u);
    for(let i=0;i<sides;i++){
      const n=this.positions.length/3,edge=(k:number)=>{const t=k/sides*Math.PI*2;return u.scale(Math.cos(t)).add(v.scale(Math.sin(t)));},p=edge(i),q=edge(i+1),m=p.add(q).normalize();
      for(const [o,r,e] of [[a,ra,p],[a,ra,q],[b,rb,p],[b,rb,q]] as [V,number,Vector3][])this.positions.push(o[0]+e.x*r,o[1]+e.y*r,o[2]+e.z*r),this.normals.push(m.x,m.y,m.z);
      this.indices.push(n,n+2,n+1,n+1,n+2,n+3);
    }
  }
  lattice(at:Point,y:number,across:Point,base:number,waist:number,neck:number,top:number,leg:number){
    // Four legs lean in up to the lowest arm, then run almost upright to the peak.
    const levels:number[]=[0];let h=0;
    while(h<top-1.2){const w=h<neck?base+(waist-base)*h/neck:waist;h=Math.min(top,h+Math.max(1.6,w*1.75));levels.push(h);}
    levels[levels.length-1]=top;
    const half=(q:number)=>q<neck?base+(waist-base)*q/neck:waist*(1-.55*(q-neck)/(top-neck));
    const corner=(q:number,i:number):V=>{const w=half(q),s=i===0||i===3?1:-1,t=i<2?1:-1;return [at[0]+across[0]*w*s-across[1]*w*t,y+q,at[1]+across[1]*w*s+across[0]*w*t];};
    for(let k=1;k<levels.length;k++)for(let i=0;i<4;i++){
      const j=(i+1)%4,[p,q]=[levels[k-1],levels[k]];
      this.bar(corner(p,i),corner(q,i),leg);
      this.bar(corner(p,i),corner(q,j),leg*.5);if(p<neck)this.bar(corner(p,j),corner(q,i),leg*.5);
      if(k%2===0||q>=neck)this.bar(corner(q,i),corner(q,j),leg*.5);
    }
    return half;
  }
}
/** Steel of one line in an era, and small colliders at the feet. */
export function towerSteel(line:PowerLine,year:Year){
  const steel=new Steel(),colliders:Collider[]=[];
  line.towers.forEach((t,i)=>{
    if(t.kind==='none')return;
    const y=terrainHeight(...t.at),across=towerAcross(line,i),k=typeOf(line,t),pole=t.pole?.includes(year),peak:V=[t.at[0],y+k.top,t.at[1]];
    const point=(s:number,h:number,along=0):V=>[t.at[0]+across[0]*s-across[1]*along,y+h,t.at[1]+across[1]*s+across[0]*along];
    const foot=(s:number,along:number,r:number)=>{const [x,,z]=point(s,0,along),g=terrainHeight(x,z);colliders.push({id:`${line.id}-${i}-${s}-${along}`,polygon:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]],bottom:g-1,top:g+4});};
    if(pole){steel.bar([t.at[0],y-.4,t.at[1]],peak,.42,.13,8);foot(0,0,.42);}
    else{
      const half=steel.lattice(t.at,y,across,k.base,k.waist,k.arms[0][0],k.top,t.kind==='anchor'?.11:.075);
      for(const s of [-1,1])for(const a of [-1,1]){const w=half(0);foot(w*s,w*a,.22);const [x,,z]=point(w*s,0,w*a),g=terrainHeight(x,z);steel.bar([x,g-.5,z],[x,Math.max(g,y)+.35,z],.3,.24,4);}
    }
    for(const [h,reach] of k.arms)for(const s of [-1,1]){
      const w=pole?.2:k.waist*.8,tip=point(reach*s,h);
      if(pole){steel.bar(point(w*s,h-.1),tip,.12,.05,4);continue;}
      for(const a of [-1,1]){steel.bar(point(w*s,h,w*a),tip,.055);steel.bar(point(w*s,h+1.15,w*a),tip,.045);}
      steel.bar(point((w+reach)/2*s,h,w*.45),point((w+reach)/2*s,h,-w*.45),.035);
    }
    // Insulator strings hang under suspension arms.
    if(k.string)for(const [h,reach] of k.arms)for(const s of [-1,1])steel.bar(point(reach*s,h),point(reach*s,h-k.string),.07);
  });
  return {steel,colliders};
}

function mesh(scene:Scene,name:string,steel:Steel,color:string,meshes:Mesh[]){
  const m=new Mesh(name,scene),d=new VertexData();d.positions=steel.positions;d.normals=steel.normals;d.indices=steel.indices;d.applyToMesh(m);
  const paint=material(scene,'power-steel-'+color,color);paint.backFaceCulling=false;m.material=paint;m.isPickable=false;m.receiveShadows=false;m.freezeWorldMatrix();meshes.push(m);
}
export function renderPowerLines(scene:Scene,lines:PowerLine[],year:Year,collision:CollisionWorld,meshes:Mesh[]){
  for(const line of lines){
    const {steel,colliders}=towerSteel(line,year);
    // The panoramas of 2024–2025 show fresh blue paint on the 110 kV towers, those of 2010 and 2018 bare grey steel.
    mesh(scene,line.id,steel,year===2025&&line.voltage===110?'#4a6aa0':'#666b6c',meshes);collision.colliders.push(...colliders);
    const wires=CreateLineSystem(line.id+'-wires',{lines:spanWires(line).map(w=>w.map(p=>new Vector3(...p)))},scene);
    wires.color=Color3.FromHexString('#3c4145');wires.alpha=.75;wires.isPickable=false;wires.freezeWorldMatrix();meshes.push(wires);
  }
}

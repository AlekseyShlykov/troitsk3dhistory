import {it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {snapshot} from '../src/timeline/snapshot';
import {fencesAt,roadsAt} from '../src/timeline/environment';
import {fenceRuns} from '../src/environment/fences';
import {fenceColliders} from '../src/environment/fences';
import {inPolygon} from '../src/world/math';
import {installElevation} from '../src/world/elevation';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData;installElevation(dem);
const C=1,b=data.meta.bounds,nx=Math.ceil((b[2]-b[0])/C),nz=Math.ceil((b[3]-b[1])/C);
const cell=(x:number,z:number)=>Math.floor((z-b[1])/C)*nx+Math.floor((x-b[0])/C);
function fill(mask:Uint8Array,poly:Point[],v:number){
 const zs=poly.map(p=>p[1]);
 const j0=Math.max(0,Math.floor((Math.min(...zs)-b[1])/C)),j1=Math.min(nz-1,Math.ceil((Math.max(...zs)-b[1])/C));
 for(let j=j0;j<=j1;j++){
  const z=b[1]+(j+.5)*C,xs:number[]=[];
  for(let k=0;k<poly.length;k++){const a=poly[k],c=poly[(k+1)%poly.length];if((a[1]>z)!==(c[1]>z))xs.push(a[0]+(z-a[1])*(c[0]-a[0])/(c[1]-a[1]));}
  xs.sort((p,q)=>p-q);
  for(let k=0;k+1<xs.length;k+=2){const i0=Math.max(0,Math.ceil((xs[k]-b[0])/C-.5)),i1=Math.min(nx-1,Math.floor((xs[k+1]-b[0])/C-.5));for(let i=i0;i<=i1;i++)mask[j*nx+i]=v;}
 }
}
function seg(mask:Uint8Array,a:Point,c:Point){
 const n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/(C/3))+1;
 for(let k=0;k<=n;k++){const x=a[0]+(c[0]-a[0])*k/n,z=a[1]+(c[1]-a[1])*k/n;if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3])mask[cell(x,z)]=1;}
}
it('к каждому дому и огороженному участку можно подойти от точки старта',()=>{
 const out:Record<string,unknown>={};
 // Playable cells (computed once).
 const play=new Uint8Array(nx*nz);
 for(const a of data.meta.playableAreas!)fill(play,a,1);
 for(const y of [1985,2005,2025] as const){
  const blocked=new Uint8Array(nx*nz);
  for(let k=0;k<blocked.length;k++)blocked[k]=play[k]?0:1;
  const houses=snapshot(data,y);
  for(const h of houses)fill(blocked,h.footprint,1);
  const fences=fencesAt(data,y),owner=new Int32Array(nx*nz).fill(-1);
  fences.forEach((f,fi)=>{for(const r of fenceRuns(f)){const before=blocked.slice(0,0);void before;
   const n=Math.ceil(Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1])/(C/3))+1;
   for(let k=0;k<=n;k++){const x=r.a[0]+(r.b[0]-r.a[0])*k/n,z=r.a[1]+(r.b[1]-r.a[1])*k/n;if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]){const m=cell(x,z);if(!blocked[m]||owner[m]>=0){blocked[m]=1;owner[m]=fi*1000+r.segment;}}}}});
  void fenceColliders;
  const seen=new Uint8Array(nx*nz),q=new Int32Array(nx*nz);let h0=0,t=0;
  const s=cell(...(data.meta.spawn as [number,number]));q[t++]=s;seen[s]=1;
  while(h0<t){const k=q[h0++],i=k%nx,j=(k-i)/nx;
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const I=i+di,J=j+dj;if(I<0||J<0||I>=nx||J>=nz)continue;const m=J*nx+I;if(!seen[m]&&!blocked[m]){seen[m]=1;q[t++]=m;}}}
  const lost:unknown[]=[];
  for(const h of houses){
   let ok=false;const xs=h.footprint.map(p=>p[0]),zs=h.footprint.map(p=>p[1]);
   for(let x=Math.min(...xs)-3;x<=Math.max(...xs)+3&&!ok;x+=1)for(let z=Math.min(...zs)-3;z<=Math.max(...zs)+3&&!ok;z+=1){if(x<=b[0]||x>=b[2]||z<=b[1]||z>=b[3])continue;if(seen[cell(x,z)])ok=true;}
   if(!ok)lost.push({id:h.id,address:h.address,c:[Math.round(xs.reduce((a,v)=>a+v)/xs.length),Math.round(zs.reduce((a,v)=>a+v)/zs.length)]});
  }
  // Unreached free components larger than 2000 m².
  const comp=new Int32Array(nx*nz),big:unknown[]=[];let cid=0;
  for(let k0=0;k0<nx*nz;k0++){if(seen[k0]||blocked[k0]||comp[k0])continue;cid++;let hh=0,tt=0;q[tt++]=k0;comp[k0]=cid;let sx=0,sz=0;
   while(hh<tt){const k=q[hh++],i=k%nx,j=(k-i)/nx;sx+=i;sz+=j;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const I=i+di,J=j+dj;if(I<0||J<0||I>=nx||J>=nz)continue;const m=J*nx+I;if(!comp[m]&&!blocked[m]&&!seen[m]){comp[m]=cid;q[tt++]=m;}}}
   const hasHouse=houses.some(h=>{const c=h.footprint.reduce((s,p)=>[s[0]+p[0]/h.footprint.length,s[1]+p[1]/h.footprint.length],[0,0]);for(let dx=-4;dx<=4;dx+=2)for(let dz=-4;dz<=4;dz+=2){const x=c[0]+dx,z=c[1]+dz;if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]&&comp[cell(x,z)]===cid)return true;}return false;});
   if(tt*C*C>2000||(hasHouse&&tt*C*C>40)){
    // Gate candidates: fence cells between this component and reached ground.
    const members=q.slice(0,tt);let best:{score:number;fence:string;segment:number;at:number;p:Point}|undefined;
    const roads=roadsAt(data,y);
    for(const k of members){const i=k%nx,j=(k-i)/nx;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const I=i+di,J=j+dj,m=J*nx+I;if(I<1||J<1||I>=nx-1||J>=nz-1||owner[m]<0)continue;
      const I2=I+di,J2=J+dj,m2=J2*nx+I2;if(!seen[m2])continue;
      const fi=Math.floor(owner[m]/1000),sg=owner[m]%1000,f=fences[fi],a=f.points[sg],e=f.points[sg+1];
      const p:Point=[b[0]+(I+.5)*C,b[1]+(J+.5)*C],len=Math.hypot(e[0]-a[0],e[1]-a[1]),at=((p[0]-a[0])*(e[0]-a[0])+(p[1]-a[1])*(e[1]-a[1]))/len;
      if(at<2.5||at>len-2.5)continue;
      let dr=1e9;for(const r of roads)for(let t2=1;t2<r.points.length;t2++){const u=r.points[t2-1],v=r.points[t2];const L=(v[0]-u[0])**2+(v[1]-u[1])**2;const tt2=L?Math.max(0,Math.min(1,((p[0]-u[0])*(v[0]-u[0])+(p[1]-u[1])*(v[1]-u[1]))/L)):0;dr=Math.min(dr,Math.hypot(p[0]-u[0]-tt2*(v[0]-u[0]),p[1]-u[1]-tt2*(v[1]-u[1])));}
      const score=dr+(f.style==='po2'||f.style==='concrete'?0:0);
      if(!best||score<best.score-1e-6)best={score,fence:f.id,segment:sg,at:Math.round(at*10)/10,p};}}
    const fenced=members.some(k=>[1,-1,nx,-nx].some(d=>owner[k+d]>=0));
    big.push({area:tt*C*C,hasHouse,fenced,c:[Math.round(b[0]+sx/tt*C),Math.round(b[1]+sz/tt*C)],gate:best});}}
  if(process.env.REACH_DUMP){const img=new Uint8Array(nx*nz);for(let k=0;k<nx*nz;k++)img[k]=blocked[k]?(play[k]?2:0):seen[k]?1:3;writeFileSync(process.env.REACH_DUMP+'-'+y+'.bin',img);}
  out[y]={nx,nz,reached:t,houses:houses.length,lost,unreachedAreas:big};
 }
 if(process.env.REACH_OUT)writeFileSync(process.env.REACH_OUT,JSON.stringify(out,null,1));
 for(const y of [1985,2005,2025]){const o=out[y] as {lost:unknown[];unreachedAreas:{hasHouse:boolean;fenced:boolean;c:number[]}[]};
  expect(o.lost,'houses without access '+y).toEqual([]);
  // A yard closed by house walls alone (a ring-shaped building, the slit behind garages) has no fence to open.
  expect(o.unreachedAreas.filter(a=>a.hasHouse&&a.fenced).map(a=>a.c),'fenced plots without a gate '+y).toEqual([]);}
},600000);

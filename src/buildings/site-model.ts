import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import earcut from 'earcut';
import { color, grain, maker, specks } from '../environment/materials';
import type { GroundStrip } from '../environment/surfaces';
import { hash, outwardNormal, seeded, terrainHeight } from '../world/math';
import type { Building, Point, Year } from '../world/types';
import { paneTile, rankPanes } from './window-ranks';
import { buildingDatum } from './profile';
import { wallPieces } from './tower';

/** Heights are metres above the building datum; 'ground' samples the (cut) terrain. */
export type SiteY=number|'ground'|{ground:number};
export type SiteFinishKind='brick'|'siding'|'frieze'|'glass'|'blinds'|'paint'|'concrete'|'stone'|'metal'|'ribs'|'grating'|'sign';
export interface SiteFinish {finish:SiteFinishKind;color:string;tile?:number;legend?:string[][];side?:string;
  /** Letters straight on the wall colour: no cell frames. */plain?:boolean;ink?:string;flipU?:boolean;
  /** Large mounted letters on the sports hall and shopping centre. */
  letterHeight?:number;boardHeight?:number}
type Range=[number,number];
/** All parts use the frame of footprint edge `edge`: s runs from point edge to
 * point edge+1 in metres, d is outward from the wall. */
export type SitePart=(
 |{kind:'box';edge:number;s:Range;d:Range;y:Range;mat:string;onGround?:boolean;walk?:boolean;solid?:boolean}
 |{kind:'stairs';edge:number;axis:'s'|'d';run:Range;across:Range;top:number|'ground';bottom?:number;steps:number;mat:string}
 |{kind:'ramp';edge:number;axis:'s'|'d';run:Range;across:Range;top:number;bottom?:number;filled?:boolean;mat:string;rail?:{mat:string;heights:number[];post:number}}
 |{kind:'rail';edge:number;points:[number,number,SiteY][];mat:string;heights:number[];post:number;solid?:boolean}
 |{kind:'beam';edge:number;from:[number,number,SiteY];to:[number,number,SiteY];w:number;h:number;mat:string}
 |{kind:'hole-wall';edge:number;at:number;thickness:number;d:Range;y:Range;hole:{d:number;y:number;r:number};mat:string;trim?:string}
 |{kind:'band';edge:number;s:Range;count:number;frame:string;grille?:string;pier:{mat:string;width:number};
   tiers:{y:Range;glass:string;grille?:boolean;mullions?:number}[];bands:{y:Range;mat:string}[]}
 |{kind:'board';edge:number;s:Range;y:Range;d:number;mat:string}
 |{kind:'pane';edge:number;s:Range;y:Range;d:number;glass:string;frame:string;divisions?:number}
 |{kind:'column';edge:number;s:number;d:number;top:number;r:number;mat:string}) & {id?:string};
export interface SiteWall {id:string;points:Point[];height:number;thickness:number;piers?:boolean}
export interface SiteModel {
  /** Omit to replace every generic porch; otherwise replace only these faces. */
  entranceEdges?:number[];
  basis:string;
  /** Palette per displayed era; geometry never reads it. Missing eras use 2025. */
  palettes:Record<string,Record<string,SiteFinish>>;
  parts:SitePart[];
  walls?:SiteWall[];
  wallMaterial?:string;capMaterial?:string;
}
export interface SiteCollider {id:string;polygon:Point[];bottom:number;top:number}
type Buffers={p:number[];n:number[];uv:number[];i:number[]};
export interface SiteGeometry {buffers:Map<string,Buffers>;surfaces:GroundStrip[];colliders:SiteCollider[];bounds:[number,number,number,number]}

export const siteModelOf=(b:Building)=>b.siteModel?.value;
export const sitePalette=(model:SiteModel,year:Year)=>model.palettes[String(year)]??model.palettes['2025'];

type V=[number,number,number];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=(a:V)=>Math.hypot(...a),scale=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:V):V=>scale(a,1/(len(a)||1));

function frame(points:Point[],edge:number){
  const a=points[edge],q=points[(edge+1)%points.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,[nx,nz]=outwardNormal(points,edge);
  const xz=(s:number,d:number):Point=>[a[0]+dx*s+nx*d,a[1]+dz*s+nz*d];
  return {dx,dz,nx,nz,xz};
}

/** Year-independent geometry, walkable strips and colliders of one site model. */
export function siteGeometry(b:Building):SiteGeometry|undefined{
  const model=siteModelOf(b);if(!model)return;
  const base=buildingDatum(b).base,buffers=new Map<string,Buffers>(),surfaces:GroundStrip[]=[],colliders:SiteCollider[]=[];
  const buf=(mat:string)=>{let g=buffers.get(mat);if(!g){g={p:[],n:[],uv:[],i:[]};buffers.set(mat,g);}return g;};
  const quad=(mat:string,c:V[],n:V,uv:number[])=>{const g=buf(mat),o=g.p.length/3;for(const v of c){g.p.push(...v);g.n.push(...n);}g.uv.push(...uv);g.i.push(o,o+1,o+2,o,o+2,o+3);};
  /** Oriented box from an origin corner and three edge vectors (u,v,w), metric UVs. A tall
   * facade has thousands of them, so the numbers go straight to their place. */
  const corners=new Float64Array(24);
  const solid=(mat:string,o:V,u:V,v:V,w:V)=>{
    const lu=len(u),lv=len(v),lw=len(w),nu=norm(u),nv=norm(v),nw=norm(w),{p,n,uv,i}=buf(mat);
    for(let k=0;k<8;k++)for(let j=0;j<3;j++)corners[k*3+j]=o[j]+u[j]*(k&1)+v[j]*(k>>1&1)+w[j]*(k>>2);
    // Corner numbers count along u, v and w: 1, 2 and 4.
    for(const [a,b,c,d,way,sign,across,up] of [[4,5,7,6,nw,1,lu,lv],[1,0,2,3,nw,-1,lu,lv],[5,1,3,7,nu,1,lw,lv],[0,4,6,2,nu,-1,lw,lv],[6,7,3,2,nv,1,lu,lw],[0,1,5,4,nv,-1,lu,lw]] as const){
      const at=p.length/3,x=way[0]*sign,y=way[1]*sign,z=way[2]*sign;
      p.push(corners[a*3],corners[a*3+1],corners[a*3+2],corners[b*3],corners[b*3+1],corners[b*3+2],corners[c*3],corners[c*3+1],corners[c*3+2],corners[d*3],corners[d*3+1],corners[d*3+2]);
      n.push(x,y,z,x,y,z,x,y,z,x,y,z);uv.push(0,0,across,0,across,up,0,up);i.push(at,at+1,at+2,at,at+2,at+3);
    }
  };
  const strip=(q:Point[],h:number[]):GroundStrip=>({points:q,heights:h,bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});
  for(const [index,part] of model.parts.entries()){
    const f=frame(b.footprint,part.edge);
    const yOf=(s:number,d:number,y:SiteY)=>typeof y==='number'?base+y:terrainHeight(...f.xz(s,d))+(typeof y==='object'?y.ground:0);
    const at=(s:number,d:number,y:number):V=>{const [x,z]=f.xz(s,d);return [x,y,z];};
    const U:V=[f.dx,0,f.dz],N:V=[f.nx,0,f.nz];
    /** Axis-aligned box in the edge frame with absolute heights. */
    const box=(mat:string,s:Range,d:Range,y0:number,y1:number)=>{
      const s0=Math.min(...s),s1=Math.max(...s),d0=Math.min(...d),d1=Math.max(...d);
      solid(mat,at(s0,d0,y0),scale(U,s1-s0),[0,y1-y0,0],scale(N,d1-d0));
    };
    const rect=(s:Range,d:Range):Point[]=>{const s0=Math.min(...s),s1=Math.max(...s),d0=Math.min(...d),d1=Math.max(...d);return [f.xz(s0,d0),f.xz(s1,d0),f.xz(s1,d1),f.xz(s0,d1)];};
    const top=(s:Range,d:Range,h:number[])=>{const s0=Math.min(...s),s1=Math.max(...s),d0=Math.min(...d),d1=Math.max(...d);surfaces.push(strip([f.xz(s0,d0),f.xz(s0,d1),f.xz(s1,d0),f.xz(s1,d1)],h));};
    const beam=(mat:string,a:V,c:V,w:number,h:number)=>{
      const axis=sub(c,a),direction=norm(axis);
      // A plumb post has no horizontal projection. Use the façade tangent
      // here, otherwise the cross product collapses each post to a line.
      const side=Math.abs(direction[1])>.9999?U:norm(cross([0,1,0],direction)),up=norm(cross(direction,side));
      solid(mat,[a[0]-side[0]*w/2-up[0]*h/2,a[1]-side[1]*w/2-up[1]*h/2,a[2]-side[2]*w/2-up[2]*h/2],scale(side,w),scale(up,h),axis);
    };
    const id=b.id+'-site-'+(part.id??index);
    if(part.kind==='box'){
      const sm=(part.s[0]+part.s[1])/2,dm=(part.d[0]+part.d[1])/2,y0=part.onGround?yOf(sm,dm,{ground:part.y[0]}):base+part.y[0],y1=part.onGround?yOf(sm,dm,{ground:part.y[1]}):base+part.y[1];
      box(part.mat,part.s,part.d,y0,y1);
      if(part.walk)top(part.s,part.d,[y1,y1,y1,y1]);
      if(part.solid)colliders.push({id,polygon:rect(part.s,part.d),bottom:y0,top:y1});
    }else if(part.kind==='stairs'){
      const [r0,r1]=part.run,dir=Math.sign(r1-r0);
      const mid=(part.across[0]+part.across[1])/2,[bs,bd]=part.axis==='d'?[mid,r0+dir*-.15]:[r0-dir*.15,mid];
      const hb=part.bottom===undefined?terrainHeight(...f.xz(bs,bd)):base+part.bottom;
      const [ts,td]=part.axis==='d'?[mid,r1+dir*.4]:[r1+dir*.4,mid],ht=part.top==='ground'?terrainHeight(...f.xz(ts,td)):base+part.top;
      const tread=Math.abs(r1-r0)/part.steps,rise=(ht-hb)/part.steps;
      for(let k=0;k<part.steps;k++){
        // Step k counts from the bottom; its top is flush with the landing at k=n-1.
        const a=r0+dir*k*tread,c=r0+dir*(k+1)*tread,h=hb+(k+1)*rise;
        const s:Range=part.axis==='d'?part.across:[a,c],d:Range=part.axis==='d'?[a,c]:part.across;
        box(part.mat,s,d,Math.min(hb,ht)-.45,h);top(s,d,[h,h,h,h]);
      }
    }else if(part.kind==='ramp'){
      const [r0,r1]=part.run,mid=(part.across[0]+part.across[1])/2,w=Math.abs(part.across[1]-part.across[0]);
      const P=(r:number,c:number):[number,number]=>part.axis==='s'?[r,c]:[c,r];
      const ht=base+part.top,hb=part.bottom===undefined?terrainHeight(...f.xz(...P(r1+Math.sign(r1-r0)*.3,mid))):base+part.bottom;
      if(part.filled){
        // Solid wedge: the rendered top and walk surface use identical vertices.
        const a=at(...P(r0,part.across[0]),ht),b=at(...P(r0,part.across[1]),ht),c=at(...P(r1,part.across[0]),hb),d=at(...P(r1,part.across[1]),hb),low=Math.min(ht,hb)-.35;
        let normal=norm(cross(sub(c,a),sub(b,a)));if(normal[1]<0)normal=scale(normal,-1);
        quad(part.mat,[a,b,d,c],normal,[0,0,w,0,w,Math.abs(r1-r0),0,Math.abs(r1-r0)]);
        for(const [u,v] of [[a,b],[b,d],[d,c],[c,a]])quad(part.mat,[[u[0],low,u[2]],[v[0],low,v[2]],v,u],norm(cross(sub(v,u),[0,1,0])),[0,0,len(sub(v,u)),0,len(sub(v,u)),Math.max(ht,hb)-low,0,Math.max(ht,hb)-low]);
      }else{const A=at(...P(r0,mid),ht-.05),C=at(...P(r1,mid),hb-.05);beam(part.mat,A,C,w,.1);}
      const [s0,d0]=P(r0,part.across[0]),[s1,d1]=P(r0,part.across[1]),[s2,d2]=P(r1,part.across[0]),[s3,d3]=P(r1,part.across[1]);
      surfaces.push(strip([f.xz(s0,d0),f.xz(s1,d1),f.xz(s2,d2),f.xz(s3,d3)],[ht,ht,hb,hb]));
      const runLen=Math.abs(r1-r0);
      for(const c of part.across){
        for(const h of part.rail?.heights??[])beam(part.rail!.mat,at(...P(r0,c),ht+h),at(...P(r1,c),hb+h),.05,.05);
        const top=Math.max(...(part.rail?.heights??[0]));
        for(let k=0;part.rail&&k<=Math.floor(runLen/part.rail.post);k++){
          const r=r0+Math.sign(r1-r0)*Math.min(runLen,k*part.rail.post),y=ht+(hb-ht)*Math.min(1,k*part.rail.post/runLen),g=terrainHeight(...f.xz(...P(r,c)));
          beam(part.rail.mat,at(...P(r,c),g-.1),at(...P(r,c),y+top),.05,.05);
        }
        if(part.rail){const [ax,az]=f.xz(...P(r0,c)),[cx,cz]=f.xz(...P(r1,c)),L=Math.hypot(cx-ax,cz-az),ux=(cx-ax)/L,uz=(cz-az)/L,w=.05;
          colliders.push({id:id+'-rail-'+c,polygon:[[ax-uz*w,az+ux*w],[cx-uz*w,cz+ux*w],[cx+uz*w,cz-ux*w],[ax+uz*w,az-ux*w]],bottom:hb-.3,top:ht+1});}
      }
    }else if(part.kind==='rail'){
      const pts=part.points.map(([s,d,y])=>at(s,d,yOf(s,d,y))),high=Math.max(...part.heights);
      for(let k=1;k<pts.length;k++){
        const a=pts[k-1],c=pts[k],L=Math.hypot(c[0]-a[0],c[2]-a[2]);
        for(const h of part.heights)beam(part.mat,[a[0],a[1]+h,a[2]],[c[0],c[1]+h,c[2]],.05,.05);
        for(let t=0;t<L-1e-6;t+=part.post){const u=Math.min(1,t/L),p:V=[a[0]+(c[0]-a[0])*u,a[1]+(c[1]-a[1])*u,a[2]+(c[2]-a[2])*u];beam(part.mat,[p[0],p[1]-.05,p[2]],[p[0],p[1]+high,p[2]],.05,.05);}
        if(part.solid){const ux=(c[0]-a[0])/L,uz=(c[2]-a[2])/L,w=.05;colliders.push({id:id+'-'+k,polygon:[[a[0]-uz*w,a[2]+ux*w],[c[0]-uz*w,c[2]+ux*w],[c[0]+uz*w,c[2]-ux*w],[a[0]+uz*w,a[2]-ux*w]],bottom:Math.min(a[1],c[1])-.3,top:Math.max(a[1],c[1])+high});}
      }
      const last=pts.at(-1)!;beam(part.mat,[last[0],last[1]-.05,last[2]],[last[0],last[1]+high,last[2]],.05,.05);
    }else if(part.kind==='beam'){
      const [s0,d0,y0]=part.from,[s1,d1,y1]=part.to;beam(part.mat,at(s0,d0,yOf(s0,d0,y0)),at(s1,d1,yOf(s1,d1,y1)),part.w,part.h);
    }else if(part.kind==='hole-wall'){
      // Wall in the plane s=at, perpendicular to the facade, with a real circular opening.
      const t=part.thickness,[d0,d1]=part.d,[y0,y1]=part.y,{d:hd,y:hy,r}=part.hole,seg=32;
      const outer:[number,number][]=[[d0,y0],[d1,y0],[d1,y1],[d0,y1]],ring:[number,number][]=Array.from({length:seg},(_,k)=>[hd+Math.cos(k/seg*Math.PI*2)*r,hy+Math.sin(k/seg*Math.PI*2)*r]);
      const tris=earcut([...outer,...ring].flat(),[4]),all=[...outer,...ring];
      for(const side of [-1,1]){
        const g=buf(part.mat),o=g.p.length/3,s=part.at+side*t/2,n=scale(U,side);
        for(const [d,y] of all){g.p.push(...at(s,d,base+y));g.n.push(...n);g.uv.push(d,y);}
        for(let k=0;k<tris.length;k+=3)g.i.push(o+tris[k],o+tris[k+(side>0?1:2)],o+tris[k+(side>0?2:1)]);
      }
      for(let k=0;k<seg;k++){const [a,c]=[ring[k],ring[(k+1)%seg]];
        const p0=at(part.at-t/2,a[0],base+a[1]),p1=at(part.at+t/2,a[0],base+a[1]),p2=at(part.at+t/2,c[0],base+c[1]),p3=at(part.at-t/2,c[0],base+c[1]);
        const mx=(a[0]+c[0])/2-hd,my=(a[1]+c[1])/2-hy,ml=Math.hypot(mx,my),nn:V=[-(N[0]*mx)/ml,-my/ml,-(N[2]*mx)/ml];
        quad(part.trim??part.mat,[p0,p1,p2,p3],nn,[0,0,t,0,t,.2,0,.2]);
      }
      box(part.mat,[part.at-t/2,part.at+t/2],[d1-.001,d1],base+y0,base+y1);box(part.mat,[part.at-t/2,part.at+t/2],[d0,d0+.001],base+y0,base+y1);
      box(part.mat,[part.at-t/2,part.at+t/2],[d0,d1],base+y1-.001,base+y1);
      colliders.push({id,polygon:rect([part.at-t/2,part.at+t/2],[d0,d1]),bottom:base+y0,top:base+y1});
    }else if(part.kind==='band'){
      const [s0,s1]=part.s,pw=part.pier.width,n=part.count,ww=(s1-s0-(n+1)*pw)/n;
      for(const band of part.bands)box(band.mat,part.s,[0,.16],base+band.y[0],base+band.y[1]);
      for(const tier of part.tiers){
        const [y0,y1]=tier.y;
        for(let k=0;k<=n;k++)box(part.pier.mat,[s0+k*(ww+pw),s0+k*(ww+pw)+pw],[0,.15],base+y0,base+y1);
        for(let k=0;k<n;k++){
          const a=s0+pw+k*(ww+pw),c=a+ww,m=tier.mullions??Math.max(1,Math.round(ww/1.1));
          box(tier.glass,[a,c],[.02,.06],base+y0,base+y1);
          for(const y of [y0,y1-.06])box(part.frame,[a,c],[.02,.11],base+y,base+y+.06);
          for(let j=0;j<=m;j++){const s=Math.min(c-.03,Math.max(a+.03,a+j*ww/m));box(part.frame,[s-.03,s+.03],[.02,.11],base+y0,base+y1);}
          if(tier.grille&&part.grille){for(let s=a+.12;s<c-.05;s+=.14)box(part.grille,[s-.012,s+.012],[.11,.13],base+y0+.04,base+y1-.04);for(const y of [y0+.25,y1-.25])box(part.grille,[a+.05,c-.05],[.11,.135],base+y-.015,base+y+.015);}
        }
      }
    }else if(part.kind==='board'){
      // One full sign per board, independent of the width in metres.
      const [a,c]=part.s,[low,high]=part.y,d=part.d;
      quad(part.mat,[at(a,d,base+low),at(c,d,base+low),at(c,d,base+high),at(a,d,base+high)],N,[0,1,1,1,1,0,0,0]);
    }else if(part.kind==='pane'){
      const [a,c]=part.s,[y0,y1]=part.y,d=part.d,m=part.divisions??1;
      box(part.glass,part.s,[d,d+.04],base+y0,base+y1);
      for(const y of [y0,y1-.05])box(part.frame,part.s,[d,d+.08],base+y,base+y+.05);
      for(let j=0;j<=m;j++){const s=Math.min(c-.025,Math.max(a+.025,a+j*(c-a)/m));box(part.frame,[s-.025,s+.025],[d,d+.08],base+y0,base+y1);}
    }else if(part.kind==='column'){
      const g=terrainHeight(...f.xz(part.s,part.d))-.1,h=base+part.top,sides=10,ring=Array.from({length:sides},(_,k)=>{const a=k/sides*Math.PI*2;return f.xz(part.s+Math.cos(a)*part.r,part.d+Math.sin(a)*part.r);});
      for(let k=0;k<sides;k++){const p=ring[k],q=ring[(k+1)%sides],mx=(p[0]+q[0])/2-f.xz(part.s,part.d)[0],mz=(p[1]+q[1])/2-f.xz(part.s,part.d)[1],ml=Math.hypot(mx,mz),w=Math.hypot(q[0]-p[0],q[1]-p[1]);
        quad(part.mat,[[p[0],g,p[1]],[q[0],g,q[1]],[q[0],h,q[1]],[p[0],h,p[1]]],[mx/ml,0,mz/ml],[0,0,w,0,w,h-g,0,h-g]);}
      colliders.push({id,polygon:rect([part.s-part.r,part.s+part.r],[part.d-part.r,part.d+part.r]),bottom:g,top:h});
    }
  }
  for(const wall of model.walls??[])for(const [k,piece] of wallPieces({...wall}).entries()){
    // Retaining walls: tops follow the original ground, bodies reach the cut.
    const c:V=[piece.x,(piece.bottom+piece.top)/2,piece.z],axis:V=[Math.sin(piece.yaw),0,Math.cos(piece.yaw)],side:V=[axis[2],0,-axis[0]];
    const o:V=[c[0]-axis[0]*(piece.len+.02)/2-side[0]*wall.thickness/2,piece.bottom,c[2]-axis[2]*(piece.len+.02)/2-side[2]*wall.thickness/2];
    solid(model.wallMaterial??'brick',o,scale(side,wall.thickness),[0,piece.top-piece.bottom,0],scale(axis,piece.len+.02));
    const oc:V=[c[0]-axis[0]*(piece.len+.02)/2-side[0]*(wall.thickness+.06)/2,piece.top,c[2]-axis[2]*(piece.len+.02)/2-side[2]*(wall.thickness+.06)/2];
    solid(model.capMaterial??'cap',oc,scale(side,wall.thickness+.06),[0,.06,0],scale(axis,piece.len+.02));
    const h=wall.thickness/2;
    colliders.push({id:b.id+'-site-wall-'+wall.id+'-'+k,polygon:[[piece.a[0]+piece.nx*h,piece.a[1]+piece.nz*h],[piece.b[0]+piece.nx*h,piece.b[1]+piece.nz*h],[piece.b[0]-piece.nx*h,piece.b[1]-piece.nz*h],[piece.a[0]-piece.nx*h,piece.a[1]-piece.nz*h]],bottom:piece.bottom,top:piece.top});
  }
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const s of surfaces){x0=Math.min(x0,s.bounds[0]);z0=Math.min(z0,s.bounds[1]);x1=Math.max(x1,s.bounds[2]);z1=Math.max(z1,s.bounds[3]);}
  return {buffers,surfaces,colliders,bounds:[x0,z0,x1,z1]};
}

/** Original procedural surfaces in metric tiles. No panorama/archive pixels. */
export const finishMaterial=maker('finish',(scene,name:string,f:SiteFinish)=>{
  const m=new StandardMaterial(name,scene),t=new DynamicTexture(name+'-texture',f.legend?{width:1024,height:128}:256,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(hash(name.replace(/-\d{4}-/,'-')));
  m.diffuseColor=color('#ffffff');m.specularColor.set(.04,.04,.04);m.backFaceCulling=false;
  const tile=f.tile??({brick:1,siding:1,frieze:.4,glass:2,blinds:1,paint:1,concrete:1,stone:.6,metal:1,ribs:1,grating:.5,sign:1} as const)[f.finish];
  c.fillStyle=f.color;c.fillRect(0,0,256,256);
  const speck=(n:number,a:number)=>grain(c,256,'speck-'+n+'-'+a,specks(256,n,`rgba(255,255,255,${a})`,`rgba(0,0,0,${a})`,1,3),n,r(),r());
  if(f.finish==='brick'){
    for(let row=0;row<12;row++)for(let col=-1;col<5;col++){const x=col*64+(row%2)*32,y=row*256/12;c.fillStyle=`rgba(${r()>.5?'255,235,215':'60,25,15'},${r()*.12})`;c.fillRect(x+2,y+2,60,256/12-3);}
    c.fillStyle='rgba(214,196,168,.75)';for(let row=0;row<12;row++){const y=row*256/12;c.fillRect(0,y,256,2);for(let col=-1;col<5;col++)c.fillRect(col*64+(row%2)*32,y,2,256/12);}
    speck(2500,.05);
  }else if(f.finish==='siding'){
    for(let y=0;y<256;y+=32){c.fillStyle='rgba(40,45,45,.22)';c.fillRect(0,y,256,2);c.fillStyle='rgba(255,255,255,.22)';c.fillRect(0,y+3,256,2);c.fillStyle='rgba(0,0,0,.06)';c.fillRect(0,y+20,256,12);}
    speck(1500,.03);
  }else if(f.finish==='frieze'){
    // Decorative band of dark blotches on a light ground (interpreted pattern).
    speck(800,.04);for(let y=10;y<256;y+=36)for(let x=(y/36%2)*18;x<256;x+=36){c.fillStyle='rgba(38,41,40,.72)';c.beginPath();c.ellipse(x+r()*6,y+r()*6,5+r()*5,3+r()*4,r()*3,0,Math.PI*2);c.fill();}
  }else if(f.finish==='glass'||f.finish==='blinds'){
    const g=c.createLinearGradient(0,0,256,256);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(.5,'rgba(0,0,0,.08)');g.addColorStop(1,'rgba(255,255,255,.12)');c.fillStyle=g;c.fillRect(0,0,256,256);
    if(f.finish==='blinds'){for(let x=0;x<256;x+=16){c.fillStyle='rgba(232,232,222,.55)';c.fillRect(x,0,12,256);c.fillStyle='rgba(0,0,0,.12)';c.fillRect(x+12,0,2,256);}c.fillStyle='rgba(0,0,0,.25)';c.fillRect(0,0,256,10);}
    m.specularColor.set(.25,.27,.27);m.specularPower=48;m.metadata={panes:tile};
  }else if(f.finish==='concrete'){
    speck(9000,.06);c.fillStyle='rgba(50,50,45,.25)';for(let k=0;k<256;k+=128){c.fillRect(k,0,2,256);c.fillRect(0,k,256,2);}
  }else if(f.finish==='stone'){
    grain(c,256,'stone',(c,r)=>{for(let k=0;k<14000;k++){c.fillStyle=['rgba(255,255,255,.18)','rgba(0,0,0,.22)','rgba(120,110,100,.2)'][Math.floor(r()*3)];c.fillRect(r()*256,r()*256,1.4,1.4);}},14,r(),r());
    c.fillStyle='rgba(30,28,26,.35)';c.fillRect(0,0,256,2);c.fillRect(0,0,2,256);
  }else if(f.finish==='metal'){
    for(let x=0;x<256;x+=6){c.fillStyle='rgba(255,255,255,.08)';c.fillRect(x,0,1,256);}speck(1500,.04);m.specularColor.set(.12,.12,.12);
  }else if(f.finish==='ribs'){
    for(let x=0;x<256;x+=26){c.fillStyle='rgba(0,0,0,.42)';c.fillRect(x,0,5,256);c.fillStyle='rgba(255,255,255,.16)';c.fillRect(x+6,0,3,256);}
  }else if(f.finish==='grating'){
    c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=3;for(let k=-256;k<256;k+=22){c.beginPath();c.moveTo(k,0);c.lineTo(k+256,256);c.moveTo(k+256,0);c.lineTo(k,256);c.stroke();}
  }else if(f.finish==='sign'&&f.legend){
    c.fillStyle=f.color;c.fillRect(0,0,1024,128);
    c.textAlign='center';c.textBaseline='middle';c.font=`bold ${f.letterHeight??46}px sans-serif`;
    const width=f.side?672:1024,height=128/f.legend.length;
    c.lineWidth=3;c.strokeStyle='#ecebe5';c.fillStyle=f.ink??'#fffef5';
    for(const [j,row] of f.legend.entries()){
      const cell=width/row.length;
      for(const [i,word] of row.entries()){
        if(!f.plain)c.strokeRect(i*cell,j*height,cell,height);
        c.fillText(word,(i+.5)*cell,(j+.53)*height,cell-16);
      }
    }
    if(f.side){
      c.fillStyle='#ead385';c.fillRect(width,0,1024-width,128);
      c.fillStyle=f.color;c.fillText(f.side,(1024+width)/2,66,1024-width-24);
    }
    m.emissiveColor=color('#272727');
  }else if(f.finish==='sign'){
    // Plain coloured fascia: no lettering or logo is reproduced.
    c.fillStyle='rgba(255,255,255,.85)';c.fillRect(0,200,256,10);speck(600,.03);m.emissiveColor=color('#1b1b1b');
  }else speck(2500,.04);
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.uScale=t.vScale=1/tile;
  // A legend is one 8:1 board: `tile` is its width in metres.
  // Canvas rows run downwards; flipU for façades whose edge runs right-to-left seen from outside.
  if(f.legend){t.vScale=f.boardHeight?-1/f.boardHeight:-8/tile;if(f.flipU)t.uScale=-1/tile;}t.anisotropicFilteringLevel=4;t.update(false);m.diffuseTexture=t;
  return m;
});

/** Same geometry in every present era; only the era palette changes materials. */
export function renderSiteModel(scene:Scene,b:Building,year:Year,meshes:Mesh[],prepared?:SiteGeometry){
  const model=siteModelOf(b),geometry=prepared??siteGeometry(b);if(!model||!geometry)return;
  const palette=sitePalette(model,year),fallback=model.palettes['2025'];
  for(const [key,g] of geometry.buffers){
    const finish=palette[key]??fallback[key];if(!finish)throw new Error(`Site palette lacks ${key} for ${b.id} ${year}`);
    const name=`site-${b.id}-${year}-${key}`,mat=scene.getMaterialByName(name) as StandardMaterial|null??finishMaterial(scene,name,finish);
    const mesh=new Mesh(`site-${b.id}-${key}`,scene),vd=new VertexData(),panes=paneTile(mat);
    vd.positions=g.p;vd.normals=g.n;vd.uvs=panes?rankPanes(g.uv,hash(b.id+key),panes):g.uv;vd.indices=g.i;vd.applyToMesh(mesh);
    // Thin coplanar facade layers show unstable shadow acne; only walkable
    // horizontal finishes (landings, steps, decks, copings) receive shadows.
    mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=['concrete','stone','grating'].includes(finish.finish);mesh.metadata={buildingId:b.id,siteModel:model.basis};mesh.freezeWorldMatrix();meshes.push(mesh);
  }
  return geometry;
}

/** Walkable height of the site's landings, steps and ramps, or null. */
export function siteSurface(geometry:SiteGeometry|undefined,x:number,z:number,stripHeight:(q:GroundStrip,x:number,z:number)=>number|null){
  if(!geometry)return null;const [x0,z0,x1,z1]=geometry.bounds;if(x<x0||x>x1||z<z0||z>z1)return null;
  let best:number|null=null;for(const s of geometry.surfaces){const h=stripHeight(s,x,z);if(h!==null&&(best===null||h>best))best=h;}return best;
}

import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {Scene} from '@babylonjs/core/scene';
import {hash,inPolygon,seeded} from '../world/math';
import {rankShift,windowRank} from './window-ranks';
import {maker} from '../environment/materials';
import type {Building,Point,Year} from '../world/types';
import {buildingDatum} from './profile';

/** One-storey streets: five original house models fitted to the mapped outline.
 * A log or board house with a gable to the street and a glazed veranda; B hipped
 * roof with a corner porch; C mansard; D two-storey brick house with a balcony;
 * E outbuilding under a single slope. Colours are dated, the shape is not. */
export type CottageModel='A'|'B'|'C'|'D'|'E';
export type CottageWall='boards'|'logs'|'siding'|'brick'|'render';
export interface CottageLook {wall:[CottageWall,string];roof:string;trim:string}
export interface Cottage {model:CottageModel;looks:Record<string,CottageLook>;
  /** Unit vector from the house to its street. */
  street:Point}

type V=[number,number,number];
export interface CottageBuffer {p:number[];n:number[];uv:number[];c:number[];i:number[]}
/** Everything but brickwork shares one texture of horizontal joints; smooth
 * surfaces sample the clean middle of a plank. Two draw calls per district cell. */
export type CottageSurface='lines'|'brick';
export type CottageGeometry=Record<CottageSurface,CottageBuffer>;
export interface Block {u:[number,number];v:[number,number]}

const PLANK:Record<Exclude<CottageWall,'brick'|'render'>,number>={boards:.17,logs:.27,siding:.22};
const blank=():CottageBuffer=>({p:[],n:[],uv:[],c:[],i:[]});

/** Look of the displayed year, else the nearest later one (as in era palettes). */
export function cottageLook(c:Cottage,year:Year){
  const keys=Object.keys(c.looks).map(Number).sort((a,b)=>a-b);
  return c.looks[String(keys.find(k=>k>=year)??keys.at(-1)!)];
}

/** Axes of the outline: along its longest wall and across it. */
export function cottageAxes(ring:Point[]){
  let best=0,ux=1,uz=0;
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(l>best+1e-6){best=l;ux=(b[0]-a[0])/l;uz=(b[1]-a[1])/l;}
  }
  return {ux,uz,vx:-uz,vz:ux};
}

/** Rectangles covering a mostly right-angled outline: the main block first,
 * then its wings and porches. Slivers under 1.2 m are survey noise. */
export function cottageBlocks(ring:Point[]):Block[]{
  const {ux,uz,vx,vz}=cottageAxes(ring),local=ring.map(([x,z]):Point=>[x*ux+z*uz,x*vx+z*vz]);
  const cuts=(k:0|1)=>{
    const out:number[]=[];
    for(const v of local.map(p=>p[k]).sort((a,b)=>a-b))if(!out.length||v-out.at(-1)!>.6)out.push(v);
    const top=Math.max(...local.map(p=>p[k]));
    if(out.length>1)out[out.length-1]=top;else out.push(top);
    return out;
  };
  const us=cuts(0),vs=cuts(1),cols=us.length-1,rows=vs.length-1;
  const free=Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>inPolygon([(us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2],local)));
  const blocks:Block[]=[];
  for(;;){
    let area=0,best:number[]|undefined;
    for(let j0=0;j0<rows;j0++)for(let i0=0;i0<cols;i0++)for(let j1=j0;j1<rows;j1++)for(let i1=i0;i1<cols;i1++){
      const a=(us[i1+1]-us[i0])*(vs[j1+1]-vs[j0]);
      if(a<=area+1e-9)continue;
      let whole=true;
      for(let j=j0;j<=j1&&whole;j++)for(let i=i0;i<=i1;i++)if(!free[j][i]){whole=false;break;}
      if(whole){area=a;best=[i0,i1,j0,j1];}
    }
    if(!best)break;
    const [i0,i1,j0,j1]=best,b:Block={u:[us[i0],us[i1+1]],v:[vs[j0],vs[j1+1]]};
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)free[j][i]=false;
    if(!blocks.length||Math.min(b.u[1]-b.u[0],b.v[1]-b.v[0])>=1.2)blocks.push(b);
  }
  if(!blocks.length){
    const span=(k:0|1):[number,number]=>[Math.min(...local.map(p=>p[k])),Math.max(...local.map(p=>p[k]))];
    blocks.push({u:span(0),v:span(1)});
  }
  return blocks;
}

const mix=(a:Color3,b:Color3,t:number)=>Color3.Lerp(a,b,t);
const GLASS=Color3.FromHexString('#46545c'),STONE=Color3.FromHexString('#8f8c84'),CHIMNEY=Color3.FromHexString('#9a5a45');

export function cottageGeometry(b:Building,year:Year):CottageGeometry{
  const cottage=b.cottage!.value,look=cottageLook(cottage,year),out:CottageGeometry={lines:blank(),brick:blank()};
  const base=buildingDatum(b).base,rand=seeded(hash(b.id)),{ux,uz,vx,vz}=cottageAxes(b.footprint),blocks=cottageBlocks(b.footprint);
  const [kind,wallHex]=look.wall,wall=Color3.FromHexString(wallHex),roof=Color3.FromHexString(look.roof),trim=Color3.FromHexString(look.trim);
  const world=(u:number,v:number,y:number):V=>[u*ux+v*vx,base+y,u*uz+v*vz];
  /** A planar polygon facing `n` in (u,v,y); uv in metres along the plane. */
  const face=(points:V[],n:V,tint:Color3,uv?:[number,number][],surface:CottageSurface='lines')=>{
    const g=out[surface],start=g.p.length/3,a=points[0],q=points[1],r=points[2];
    const cx=(q[1]-a[1])*(r[2]-a[2])-(q[2]-a[2])*(r[1]-a[1]),cy=(q[2]-a[2])*(r[0]-a[0])-(q[0]-a[0])*(r[2]-a[2]),cz=(q[0]-a[0])*(r[1]-a[1])-(q[1]-a[1])*(r[0]-a[0]);
    const flip=cx*n[0]+cy*n[1]+cz*n[2]>0;
    for(const [k,p] of points.entries()){
      g.p.push(...world(p[0],p[1],p[2]));g.n.push(n[0]*ux+n[1]*vx,n[2],n[0]*uz+n[1]*vz);
      g.uv.push(...(uv?uv[k]:[.5,.5]));g.c.push(tint.r,tint.g,tint.b,1);
    }
    // (u,v,y) is a left-handed triple here, so the visible order is reversed.
    for(let k=1;k<points.length-1;k++)if(flip)g.i.push(start,start+k,start+k+1);else g.i.push(start,start+k+1,start+k);
  };
  const box=(u:[number,number],v:[number,number],y:[number,number],tint:Color3,sides='nsew t')=>{
    const [u0,u1]=u,[v0,v1]=v,[y0,y1]=y;
    if(sides.includes('s'))face([[u0,v0,y0],[u1,v0,y0],[u1,v0,y1],[u0,v0,y1]],[0,-1,0],tint);
    if(sides.includes('n'))face([[u0,v1,y0],[u1,v1,y0],[u1,v1,y1],[u0,v1,y1]],[0,1,0],tint);
    if(sides.includes('w'))face([[u0,v0,y0],[u0,v1,y0],[u0,v1,y1],[u0,v0,y1]],[-1,0,0],tint);
    if(sides.includes('e'))face([[u1,v0,y0],[u1,v1,y0],[u1,v1,y1],[u1,v0,y1]],[1,0,0],tint);
    if(sides.includes('t'))face([[u0,v0,y1],[u1,v0,y1],[u1,v1,y1],[u0,v1,y1]],[0,0,1],tint);
    if(sides.includes('b'))face([[u0,v0,y0],[u1,v0,y0],[u1,v1,y0],[u0,v1,y0]],[0,0,-1],tint);
  };
  type Side=0|1|2|3; // south, east, north, west of a block
  const side=(k:Block,i:Side)=>{
    const [u0,u1]=k.u,[v0,v1]=k.v;
    const [a,n,t,length]:[[number,number],[number,number],[number,number],number]=i===0?[[u0,v0],[0,-1],[1,0],u1-u0]:i===1?[[u1,v0],[1,0],[0,1],v1-v0]:i===2?[[u1,v1],[0,1],[-1,0],u1-u0]:[[u0,v1],[-1,0],[0,-1],v1-v0];
    return {length,n,at:(s:number,y:number,d=0):V=>[a[0]+t[0]*s+n[0]*d,a[1]+t[1]*s+n[1]*d,y],
      facing:(n[0]*ux+n[1]*vx)*cottage.street[0]+(n[0]*uz+n[1]*vz)*cottage.street[1]};
  };
  const wallFace=(k:Block,i:Side,shape:[number,number][],type:CottageWall=kind,tint=wall)=>{
    const f=side(k,i),points=shape.map(([s,y])=>f.at(s,y));
    if(type==='brick')face(points,[f.n[0],f.n[1],0],tint,shape,'brick');
    else if(type==='render')face(points,[f.n[0],f.n[1],0],tint);
    else face(points,[f.n[0],f.n[1],0],tint,shape.map(([s,y])=>[s/4,y/PLANK[type]]));
  };
  const plate=(k:Block,i:Side,s:[number,number],y:[number,number],d:number,tint:Color3,uv?:[number,number][])=>{
    const f=side(k,i);face([f.at(s[0],y[0],d),f.at(s[1],y[0],d),f.at(s[1],y[1],d),f.at(s[0],y[1],d)],[f.n[0],f.n[1],0],tint,uv);
  };
  const block=(k:Block,i:Side,s:[number,number],d:[number,number],y:[number,number],tint:Color3)=>{
    const f=side(k,i),p=f.at(s[0],0,d[0]),q=f.at(s[1],0,d[1]);
    box([Math.min(p[0],q[0]),Math.max(p[0],q[0])],[Math.min(p[1],q[1]),Math.max(p[1],q[1])],y,tint,'nsew t');
  };
  const house=hash(b.id);let windows=0;
  const window=(k:Block,i:Side,s:number,sill:number,w=.95,h=1.35,carved=false,bars=1)=>{
    const edge=carved?.16:.09,u=.5+rankShift(windowRank(house,windows++)),room:[number,number][]=[[u,.5],[u,.5],[u,.5],[u,.5]];
    plate(k,i,[s-w/2-edge,s+w/2+edge],[sill-edge,sill+h+edge*(carved?1.7:1)],.03,trim);
    if(carved){
      const f=side(k,i),y=sill+h+edge*1.7;
      face([f.at(s-w/2-.26,y,.035),f.at(s+w/2+.26,y,.035),f.at(s,y+.24,.035)],[f.n[0],f.n[1],0],trim);
    }
    // Panes between bars; the frame shows through as the lighter background.
    const cell=w/(bars+1);
    for(let j=0;j<=bars;j++)plate(k,i,[s-w/2+j*cell+.035,s-w/2+(j+1)*cell-.035],[sill+.04,sill+h-(carved?.42:.04)],.045,GLASS,room);
    if(carved)plate(k,i,[s-w/2+.035,s+w/2-.035],[sill+h-.36,sill+h-.04],.045,GLASS,room);
  };
  const row=(k:Block,i:Side,sill:number,pitch:number,w:number,h:number,carved=false,skip?:[number,number])=>{
    const L=side(k,i).length,n=Math.max(1,Math.floor((L-.7)/pitch));
    for(let j=0;j<n;j++){
      const s=L*(j+.5)/n;
      if(L<w+.7||skip&&s+w/2>skip[0]&&s-w/2<skip[1])continue;
      window(k,i,s,sill,w,h,carved);
    }
  };
  const door=(k:Block,i:Side,s:number,canopy=true)=>{
    const leaf=mix(wall,Color3.FromHexString('#4d3b2d'),.6);
    plate(k,i,[s-.58,s+.58],[.42,2.62],.03,trim);plate(k,i,[s-.47,s+.47],[.45,2.5],.045,leaf);
    block(k,i,[s-.85,s+.85],[0,1.15],[-.4,.38],STONE);block(k,i,[s-.7,s+.7],[1.15,1.5],[-.4,.18],STONE);
    if(!canopy)return;
    block(k,i,[s-1.05,s+1.05],[0,1.35],[2.72,2.8],roof);
    for(const x of [s-.92,s+.86])block(k,i,[x,x+.07],[1.15,1.22],[.38,2.72],trim);
  };
  /** Plinth and four walls up to the eaves. */
  const shell=(k:Block,H:number,type:CottageWall=kind,tint=wall)=>{
    for(const i of [0,1,2,3] as Side[]){
      const L=side(k,i).length;
      wallFace(k,i,[[0,.4],[L,.4],[L,H],[0,H]],type,tint);plate(k,i,[-.04,L+.04],[-.6,.42],.04,STONE);
    }
  };
  /** A sloping roof plane with its under-side; ribs follow the slope. */
  const slope=(a:V,q:V,r:V,s:V,tint=roof)=>{
    const e1:V=[q[0]-a[0],q[1]-a[1],q[2]-a[2]],e2:V=[s[0]-a[0],s[1]-a[1],s[2]-a[2]];
    let n:V=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    const l=Math.hypot(...n)||1;n=n.map(v=>v/l*(n[2]<0?-1:1)) as V;
    const run=Math.hypot(...e1)||1,along=(p:V)=>((p[0]-a[0])*e1[0]+(p[1]-a[1])*e1[1]+(p[2]-a[2])*e1[2])/run;
    const points=[a,q,r,s];
    face(points,n,tint,points.map(p=>[0,along(p)/.3]));
    face(points.map(p=>[p[0],p[1],p[2]-.09] as V),[-n[0],-n[1],-n[2]],mix(trim,STONE,.35));
  };
  /** Pitched roof with the ridge along u or v and boarded gables. */
  const gable=(k:Block,H:number,rise:number,ridge:'u'|'v',type:CottageWall,tint:Color3,o=.45)=>{
    const [u0,u1]=k.u,[v0,v1]=k.v,drop=o*rise/((ridge==='u'?v1-v0:u1-u0)/2),E=H-drop,T=H+rise;
    if(ridge==='u'){
      const m=(v0+v1)/2;
      slope([u0-o,v0-o,E],[u1+o,v0-o,E],[u1+o,m,T],[u0-o,m,T]);slope([u1+o,v1+o,E],[u0-o,v1+o,E],[u0-o,m,T],[u1+o,m,T]);
    }else{
      const m=(u0+u1)/2;
      slope([u0-o,v1+o,E],[u0-o,v0-o,E],[m,v0-o,T],[m,v1+o,T]);slope([u1+o,v0-o,E],[u1+o,v1+o,E],[m,v1+o,T],[m,v0-o,T]);
    }
    for(const i of (ridge==='u'?[1,3]:[0,2]) as Side[]){
      const f=side(k,i),L=f.length;
      wallFace(k,i,[[0,H],[L,H],[L/2,T]],type,tint);
      // Bargeboards close the open edge of the slopes.
      for(const [a,c] of [[-o,L/2],[L+o,L/2]])face([f.at(a,E-.2,o),f.at(c,T-.2,o),f.at(c,T+.02,o),f.at(a,E+.02,o)],[f.n[0],f.n[1],0],trim);
    }
  };
  const hip=(k:Block,H:number,rise:number,o=.45)=>{
    const [u0,u1]=[k.u[0]-o,k.u[1]+o],[v0,v1]=[k.v[0]-o,k.v[1]+o],w=u1-u0,d=v1-v0,inset=Math.min(w,d)/2,E=H-.05,T=H+rise;
    const a:V=w>=d?[u0+inset,(v0+v1)/2,T]:[(u0+u1)/2,v0+inset,T],c:V=w>=d?[u1-inset,(v0+v1)/2,T]:[(u0+u1)/2,v1-inset,T];
    const south=w>=d?c:a,north=w>=d?a:c;
    slope([u0,v0,E],[u1,v0,E],south,a);slope([u1,v0,E],[u1,v1,E],c,south);slope([u1,v1,E],[u0,v1,E],north,c);slope([u0,v1,E],[u0,v0,E],a,north);
    for(const i of [0,1,2,3] as Side[]){const L=side(k,i).length;plate(k,i,[-o,L+o],[E-.16,E+.02],o,trim);}
  };
  const shed=(k:Block,low:Side,H:number,rise:number,type:CottageWall=kind,tint=wall,o=.3)=>{
    const h=(i:Side,s:number)=>{const L=side(k,i).length;return i===low?H:i===(low+2)%4?H+rise:i===(low+1)%4?H+rise*s/L:H+rise*(1-s/L);};
    for(const i of [0,1,2,3] as Side[]){
      const L=side(k,i).length;
      wallFace(k,i,[[0,.15],[L,.15],[L,h(i,L)],[0,h(i,0)]],type,tint);plate(k,i,[0,L],[-.6,.18],.03,STONE);
    }
    const f=side(k,low),L=f.length,D=side(k,((low+1)%4) as Side).length,g=o*rise/D;
    slope(f.at(-o,H-g+.05,o),f.at(L+o,H-g+.05,o),f.at(L+o,H+rise+g+.05,-D-o),f.at(-o,H+rise+g+.05,-D-o));
    plate(k,low,[-o,L+o],[H-g-.1,H-g+.05],o,trim);
  };
  const chimney=(u:number,v:number,top:number)=>{
    const [u0,u1,v0,v1]=[u-.27,u+.27,v-.27,v+.27],y0=top-1.5,y1=top+.75;
    box([u0,u1],[v0,v1],[y0,y1],CHIMNEY);box([u0-.06,u1+.06],[v0-.06,v1+.06],[y1-.16,y1],mix(CHIMNEY,STONE,.4));
  };

  const main=blocks[0],w=main.u[1]-main.u[0],d=main.v[1]-main.v[0],sides=[0,1,2,3] as Side[];
  const front=sides.reduce((a,i)=>side(main,i).facing>side(main,a).facing+1e-6?i:a,0 as Side);
  const ends=(w>=d?[1,3]:[0,2]) as Side[],street=side(main,ends[0]).facing>=side(main,ends[1]).facing?ends[0]:ends[1];
  const rear=((street+2)%4) as Side,flank=(side(main,((street+1)%4) as Side).facing>=side(main,((street+3)%4) as Side).facing?(street+1)%4:(street+3)%4) as Side;
  const touching=(k:Block,i:Side)=>{ // stretch of this wall hidden behind a wing
    const s=side(k,i);let hit:[number,number]|undefined;
    for(const o of blocks){
      if(o===k)continue;
      const c=[o.u[0],o.u[1]].flatMap(u=>o.v.map(v=>[u,v])),p=s.at(0,0),q=s.at(1,0),t=[q[0]-p[0],q[1]-p[1]];
      const depth=c.map(x=>(x[0]-p[0])*s.n[0]+(x[1]-p[1])*s.n[1]),along=c.map(x=>(x[0]-p[0])*t[0]+(x[1]-p[1])*t[1]);
      if(Math.abs(Math.min(...depth))<.7&&Math.max(...along)>.2&&Math.min(...along)<s.length-.2)hit=[Math.min(hit?.[0]??Infinity,...along),Math.max(hit?.[1]??-Infinity,...along)];
    }
    return hit;
  };
  const alongU=w>=d,rise=(k:number,max:number)=>Math.min(max,Math.min(w,d)/2*k);

  if(cottage.model==='E'){
    const low=((front+2)%4) as Side,H=2.15,k=rise(.36,.9);
    shed(main,low,H,k);
    const L=side(main,front).length,wide=L>3&&Math.min(w,d)>4.6;
    const s=wide?L/2:Math.min(1.1,L/2);
    plate(main,front,[s-(wide?1.3:.48),s+(wide?1.3:.48)],[.05,2.08],.03,mix(wall,Color3.Black(),.28));
    if(!wide&&L>3.2)window(main,front,L-1.1,1.05,.6,.6,false,0);
    for(const k of blocks.slice(1))shed(k,front,1.9,.35);
    return out;
  }
  if(cottage.model==='A'){
    const H=3.05,R=rise(.92,3.1),paint=kind==='logs'?mix(wall,trim,.25):wall;
    shell(main,H);gable(main,H,R,alongU?'u':'v',kind==='brick'||kind==='render'?'boards':kind,paint);
    const L=side(main,street).length,n=L<4.2?2:L<7.5?3:4;
    for(let j=0;j<n;j++)window(main,street,L*(j+.75)/(n+.5),1.05,.82,1.4,true);
    window(main,street,L/2,H+R*.28,.62,.75,true);
    for(const i of [flank,((flank+2)%4) as Side])row(main,i,1.05,2.6,.82,1.4,true,touching(main,i));
    if(kind!=='brick'&&kind!=='render')for(const i of sides){const l=side(main,i).length;plate(main,i,[-.04,.16],[.4,H],.05,trim);plate(main,i,[l-.16,l+.04],[.4,H],.05,trim);}
    chimney((main.u[0]+main.u[1])/2+(alongU?(rand()-.5)*w*.3:.5),(main.v[0]+main.v[1])/2+(alongU?.5:(rand()-.5)*d*.3),H+R);
    if(blocks.length<2)door(main,flank,side(main,flank).length*.78);
  }else if(cottage.model==='B'){
    const H=3.1,R=rise(.72,2.9);
    shell(main,H);hip(main,H,R);
    for(const i of sides)row(main,i,1.05,2.9,1.05,1.35,false,i===front?[0,2.3]:touching(main,i));
    door(main,front,1.15);
    chimney((main.u[0]+main.u[1])/2+.6,(main.v[0]+main.v[1])/2+(rand()-.5),H+R);
  }else if(cottage.model==='C'){
    const H=2.95,span=Math.min(w,d),inset=Math.min(1.25,span*.17),K=H+2.15,T=K+Math.min(1.7,(span/2-inset)*.55),o=.4;
    shell(main,H);
    const gables=(alongU?[1,3]:[0,2]) as Side[],eaves=(alongU?[0,2]:[1,3]) as Side[];
    for(const i of gables){
      const L=side(main,i).length;
      wallFace(main,i,[[0,H],[L,H],[L-inset,K],[L/2,T],[inset,K]],kind==='brick'||kind==='render'?'boards':kind,mix(wall,trim,kind==='brick'?.45:.12));
      window(main,i,L/2,H+.75,1.25,1.25,false);
      const f=side(main,i);
      for(const m of [0,1]){
        const x=(s:number)=>m?L-s:s;
        for(const [a,c,ya,yc] of [[-.25,inset,H-.3,K],[inset,L/2,K,T]] as const)face([f.at(x(a),ya-.14,o),f.at(x(c),yc-.14,o),f.at(x(c),yc+.06,o),f.at(x(a),ya+.06,o)],[f.n[0],f.n[1],0],trim);
      }
    }
    for(const i of eaves){
      const f=side(main,i),L=f.length;
      slope(f.at(-o,H-.3,.25),f.at(L+o,H-.3,.25),f.at(L+o,K,-inset),f.at(-o,K,-inset));
      slope(f.at(-o,K,-inset),f.at(L+o,K,-inset),f.at(L+o,T,-span/2),f.at(-o,T,-span/2));
    }
    for(const i of sides)row(main,i,1.0,2.9,1.2,1.35,false,i===flank?[side(main,i).length*.62,side(main,i).length]:touching(main,i));
    door(main,flank,side(main,flank).length*.8);
    chimney((main.u[0]+main.u[1])/2+(alongU?w*.2:.5),(main.v[0]+main.v[1])/2+(alongU?.5:d*.2),T);
  }else{
    const H=5.9,R=rise(.7,2.7),ridge=alongU?'u':'v';
    shell(main,H);gable(main,H,R,ridge,kind,wall,.5);
    for(const i of sides){
      const L=side(main,i).length,skip=touching(main,i);
      plate(main,i,[0,L],[3.12,3.3],.035,mix(wall,trim,.5));
      row(main,i,1.0,3.1,1.25,1.4,false,i===front?[0,2.5]:skip);row(main,i,3.95,3.1,1.25,1.4);
    }
    const L=side(main,front).length,c=Math.min(L/2,L-1.7);
    door(main,front,1.25);
    block(main,front,[c-1.5,c+1.5],[0,1.15],[3.28,3.42],STONE);
    for(let s=c-1.5;s<=c+1.5;s+=.25)block(main,front,[s-.015,s+.015],[1.08,1.11],[3.42,4.35],trim);
    block(main,front,[c-1.53,c+1.53],[1.06,1.13],[4.35,4.41],trim);
    chimney((main.u[0]+main.u[1])/2+(alongU?w*.22:.7),(main.v[0]+main.v[1])/2+(alongU?.7:d*.22),H+R);
  }
  // Wings: a glazed veranda on an old house, otherwise a lower lean-to.
  for(const [index,k] of blocks.slice(1).entries()){
    const centre=(b:Block):[number,number]=>[(b.u[0]+b.u[1])/2,(b.v[0]+b.v[1])/2],a=centre(k),m=centre(main);
    const du=(a[0]-m[0])/w,dv=(a[1]-m[1])/d,low=(Math.abs(du)>Math.abs(dv)?du>0?1:3:dv>0?2:0) as Side;
    const veranda=cottage.model==='A'||cottage.model==='B',H=2.3,type:CottageWall=veranda&&kind!=='siding'?'boards':kind;
    shed(k,low,H,Math.min(.75,side(k,((low+1)%4) as Side).length*.22),type,veranda?mix(wall,trim,.15):wall);
    const open=[low,((low+1)%4) as Side,((low+3)%4) as Side].filter(i=>!touching(k,i)),entry=open.reduce((a,i)=>side(k,i).facing>side(k,a).facing?i:a,open[0]??low);
    for(const i of open){
      const L=side(k,i).length;
      if(index===0&&i===entry&&L>1.9){
        door(k,i,.95,false);
        if(L>3.2)window(k,i,(L+1.7)/2,1.0,L-2.1,1.15,false,Math.max(1,Math.round((L-2.1)/.55)-1));
      }else if(veranda&&L>1.5)window(k,i,L/2,1.0,L-.5,1.15,false,Math.max(1,Math.round((L-.5)/.55)-1));
      else if(L>2.2)window(k,i,L/2,1.0,1,1.15);
    }
  }
  return out;
}

const surfaceMaterial=maker('cottage',(scene,surface:CottageSurface)=>{
  const name='cottage-'+surface,known=scene.getMaterialByName(name) as StandardMaterial|null;
  if(known)return known;
  const m=new StandardMaterial(name,scene),t=new DynamicTexture(name+'-texture',surface==='brick'?256:128,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(31);
  m.specularColor.set(.03,.03,.03);
  c.fillStyle='#ffffff';c.fillRect(0,0,256,256);
  if(surface==='brick'){
    // 1 m of wall: twelve courses, four stretchers.
    for(let j=0;j<12;j++)for(let i=-1;i<5;i++){c.fillStyle=`rgba(70,30,20,${r()*.16})`;c.fillRect(i*64+(j%2)*32+2,j*256/12+2,60,256/12-3);}
    c.fillStyle='rgba(238,228,210,.7)';
    for(let j=0;j<12;j++){c.fillRect(0,j*256/12,256,2);for(let i=-1;i<5;i++)c.fillRect(i*64+(j%2)*32,j*256/12,2,256/12);}
  }else{
    // One plank: a dark joint, a lit upper edge and a clean middle for smooth faces.
    const g=c.createLinearGradient(0,0,0,128);
    g.addColorStop(0,'#8d8d8d');g.addColorStop(.09,'#dcdcdc');g.addColorStop(.3,'#ffffff');g.addColorStop(.7,'#ffffff');g.addColorStop(.93,'#d2d2d2');g.addColorStop(1,'#8d8d8d');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=4;t.update(false);m.diffuseTexture=t;
  return m;
});

/** The small houses of a sector are merged, so all of them cost at most two draw calls. */
export class CottageBatches{
  private cells=new Map<string,{surface:CottageSurface;g:CottageBuffer;ids:string[]}>();
  constructor(private scene:Scene,private meshes:Mesh[]){}
  add(b:Building,year:Year){
    const geometry=cottageGeometry(b,year);
    for(const surface of ['lines','brick'] as const){
      const g=geometry[surface];if(!g.i.length)continue;
      const key=surface;
      let cell=this.cells.get(key);if(!cell)this.cells.set(key,cell={surface,g:blank(),ids:[]});
      const to=cell.g,start=to.p.length/3;cell.ids.push(b.id);
      for(const v of g.p)to.p.push(v);for(const v of g.n)to.n.push(v);for(const v of g.uv)to.uv.push(v);for(const v of g.c)to.c.push(v);for(const v of g.i)to.i.push(start+v);
    }
  }
  /** Returns the shared wall meshes of every house for the research overlay. */
  finish(){
    const walls=new Map<string,Mesh[]>();
    for(const [key,{surface,g,ids}] of this.cells){
      const mesh=new Mesh('cottages-'+key,this.scene),vd=new VertexData();
      vd.positions=g.p;vd.normals=g.n;vd.uvs=g.uv;vd.colors=g.c;vd.indices=g.i;vd.applyToMesh(mesh);
      mesh.material=surfaceMaterial(this.scene,surface);mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();this.meshes.push(mesh);
      for(const id of ids)walls.set(id,[...walls.get(id)??[],mesh]);
    }
    return walls;
  }
}

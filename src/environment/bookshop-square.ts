import plan from '../../data/overrides/bookshop-square.json';
import type {Point,PublicSpace,Year} from '../world/types';
import type {Collider} from '../player/collision';
import {seeded,terrainHeight} from '../world/math';
import {spaceGround} from './public-spaces';
import type {GroundStrip} from './surfaces';
import type {SurfaceLayer} from './surface-layout';

const c=Math.cos(plan.yaw),s=Math.sin(plan.yaw),[x0,z0]=plan.origin;
const g=plan.galleryGrade;
const unit=(t:number)=>Math.max(0,Math.min(1,t));
export function galleryRise(u:number,v:number){
  return g.rise*unit((u-g.start)/(g.end-g.start))*unit(1-Math.max(g.south-v,v-g.north)/g.run);
}
export const squarePoint=(u:number,v:number):Point=>[x0+c*u+s*v,z0-s*u+c*v];
export const squareLocal=(x:number,z:number):Point=>[c*(x-x0)-s*(z-z0),s*(x-x0)+c*(z-z0)];
type Finish='slabs'|'aged'|'grey'|'carpet'|'inlay'|'band'|'stone'|'grass'|'alley';
type Part={kind:'box'|'cylinder'|'plane'|'sphere';mat:string;at:number[];size:number[];yaw:number;pitch:number;profile?:Point[]};
export interface SquareModel {
  layers:SurfaceLayer<Finish>[];
  decks:GroundStrip[];
  parts:Part[];
  colliders:Collider[];
}

/** One local frame keeps the masonry, paving joints, contact surfaces and
 * collision boundaries aligned even after clipping against neighbouring paths. */
export function bookshopSquare(space:PublicSpace,year:Year):SquareModel {
  const modern=year===2025;
  const pavement=modern?'grey':year===1985?'slabs':'aged';
  const base=(u:number,v:number)=>terrainHeight(...squarePoint(u,v))+space.lift+galleryRise(u,v);
  const layers:SurfaceLayer<Finish>[]=[],parts:Part[]=[],colliders:Collider[]=[],decks:GroundStrip[]=[];
  const uv=(size:number,u=0,v=0)=>(x:number,z:number):Point=>{
    const [a,b]=squareLocal(x,z);
    return [(a-u)/size,(b-v)/size];
  };
  const pathUV=uv(8,plan.promenade[0],-2.5);
  layers.push({id:space.id,material:pavement,priority:53,solid:true,
    quads:spaceGround(space).map(q=>({...q,surfaceUV:pathUV}))});

  function strip(a:number,b:number,d:number,e:number,h:number|((u:number,v:number)=>number)):GroundStrip{
    const local=[[a,b],[a,e],[d,b],[d,e]],points=local.map(([u,v])=>squarePoint(u,v));
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    return {points,heights:local.map(([u,v])=>typeof h==='number'?h:h(u,v)),
      bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
  }
  function pave(id:string,mat:Finish,priority:number,rect:number[],rise:number|((u:number,v:number)=>number)=0,surfaceUV=pathUV){
    const [a,b,d,e]=rect;
    const us=[a,...[g.start,g.end].filter(x=>a<x&&x<d),d];
    const breaks=[g.south-g.run,g.south,plan.eastReturns[0][3],plan.eastReturns[4][1],g.north,g.north+g.run];
    const vs=[b,...breaks.filter(z=>b<z&&z<e&&d>g.start),e];
    const quads:GroundStrip[]=[];
    for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
      const q=strip(us[i-1],vs[j-1],us[i],vs[j],(u,v)=>base(u,v)+(typeof rise==='number'?rise:rise(u,v)));
      quads.push({...q,surfaceUV});
    }
    layers.push({id:'bookshop-'+id,material:mat,priority,solid:true,quads});
  }
  function solid(id:string,rect:number[],height:number){
    const [a,b,d,e]=rect,polygon=[squarePoint(a,b),squarePoint(a,e),squarePoint(d,e),squarePoint(d,b)];
    const y=polygon.map(p=>base(...squareLocal(...p)));
    colliders.push({id:'bookshop-'+id,polygon,bottom:Math.min(...y)-.05,top:Math.max(...y)+height});
  }
  function part(mat:string,u:number,v:number,h:number,w:number,depth:number,height:number,kind:Part['kind']='box',angle=0,pitch=0){
    const [x,z]=squarePoint(u,v);
    parts.push({kind,mat,at:[x,base(u,v)+h,z],size:[w,height,depth],yaw:plan.yaw+angle,pitch});
  }

  // The promenade is raised relative to the dance court. Cross the slope
  // between the two returns, or follow the gentler grade at either end.
  pave('gallery',pavement,54,[g.start,g.south-g.run,26.1,g.north+g.run]);
  if(modern){
    const [u,v]=plan.medallion,[left,right]=plan.promenade;
    pave('court','carpet',55,plan.court,0,uv(8,plan.court[0],plan.court[1]));
    pave('mosaic','inlay',57,[u-4,v-4,u+4,v+4],0,uv(8,u-4,v-4));
    for(const x of [left,right])pave('stripe-'+x,'band',56,[x-.35,-19.8,x+.35,45.8],0,uv(1,x-.5));
    for(const z of [v-4,v+4,11.5,23.5]){
      const across=uv(1,0,z-.5);
      pave('cross-'+z,'band',56,[left,z-.35,right,z+.35],0,(x,z)=>{
        const [u,v]=across(x,z);return [v,u];
      });
    }
  }

  // Both ends of each gallery slope down to the boulevard. Each intermediate
  // tread fades to grade alongside the ramp, avoiding a cliff at the corner.
  for(const t of plan.terraces){
    const {front,back,direction,start,end,ramp,height,steps,tread,name}=t;
    const span=(a:number,b:number,v:number,w:number)=>[Math.min(a,b),v,Math.max(a,b),w];
    const edge=front+direction*steps*tread;
    const apron=modern?'stone':pavement;
    const rampStrip=(id:string,a:number,b:number,h:number)=>{
      pave(id+'-south',apron,58,span(a,b,start-ramp,start),(_,v)=>h*(v-start+ramp)/ramp);
      pave(id+'-north',apron,58,span(a,b,end,end+ramp),(_,v)=>h*(end+ramp-v)/ramp);
    };
    pave(name+'-landing',apron,58,span(edge,back,start,end),height);
    rampStrip(name,edge,back,height);
    for(let i=0;i<steps;i++){
      const a=front+direction*i*tread,b=a+direction*tread,h=height*(i+1)/steps;
      pave(name+'-tread-'+i,apron,58,span(a,b,start,end),h);
      rampStrip(name+'-side-'+i,a,b,h);
      part(modern?'cap':'trim',a,(start+end)/2,h-.036,.09,end-start,.07);
      if(name==='west'&&modern){
        for(const [j,[lo,hi]] of plan.seating.entries()){
          const u=(a+b)/2,v=(lo+hi)/2;
          part('cap',u,v,h+.065,.64,hi-lo,.13);
          for(let k=-2;k<=2;k++)part('slat',u+k*.135,v,h+.155,.123,hi-lo,.062);
          for(const z of [lo,hi])part('plinth',u,z,h+.1,.72,.16,.2);
          if(!i)solid('seats-'+j,span(front,edge,lo-.08,hi+.08),height+.22);
        }
      }
    }
  }

  const brick=modern?'facing':'redBrick',cap=modern?'cap':year===1985?'trim':'oxide';
  function wall(id:string,r:number[],height=.66){
    const [a,b,d,e]=r,u=(a+d)/2,v=(b+e)/2;
    const width=Math.max(d-a,e-b),depth=Math.min(d-a,e-b),angle=d-a<e-b?Math.PI/2:0;
    part(brick,u,v,height/2-.055,width,depth,height-.05,'box',angle);
    part(cap,u,v,height-.035,width+.05,depth+.1,.08,'box',angle);
    if(modern)part('cap',u,v,.065,width+.015,depth+.03,.13,'box',angle);
    solid(id,r,height);
  }
  for(const [i,r] of plan.eastReturns.entries())if(year!==2005||i<4)wall('wing-'+i,r);
  if(!modern){
    // Brick retaining walls with a low pipe rail before the timber seating.
    for(const [i,[lo,hi]] of plan.seating.entries()){
      const x=plan.terraces[0].front;
      wall('west-parapet-'+i,[x-.35,lo,x,hi],.82);
      for(let j=0;j<=4;j++)part('railPaint',x-.18,lo+j*(hi-lo)/4,1.04,.062,.062,.48);
      part('railPaint',x-.18,(lo+hi)/2,1.28,.074,hi-lo+.08,.074);
    }
  }
  // Narrow brick fin and the open lattice above the eastern end of the
  // bridge appear in both the early views and the modern north-facing view.
  {
    const pier=23.85;
    for(const z of [24.9,27.25]){
      part('redBrick',pier,z,2.96,2.05,.32,6.42);
      solid('bridge-fin-'+z,[pier-1.025,z-.16,pier+1.025,z+.16],6.17);
    }
    for(const x of [pier-.44,pier+.44]){
      for(const h of [6.25,6.72])part('metal',x,26.1,h,.06,7.2,.06);
      for(let i=0;i<12;i++)part('metal',x,22.8+i*.6,6.48,.046,.77,.046,'box',0,(i%2?1:-1)*.66);
    }
    for(let i=0;i<=6;i++)part('metal',pier,22.5+i*1.2,6.72,.94,.06,.06);
    part('redBrick',6.9,24.97,2.18,.25,7.78,.91,'box',Math.PI/2,-Math.atan2(3.65,6.82));
  }
  if(year!==2005){
    wall('stair-bed',[4.2,22,9.55,22.45],.5);
    wall('stair-end',[4.2,22.45,4.65,24.1],.5);
    pave('stair-lawn','grass',59,[4.65,22.45,9.55,24.1],.39);
    solid('stair-planting',[4.65,22.45,9.55,24.1],.45);
  }
  pave('return-lawn','grass',59,[6.3,5.25,9.55,8.7],.47);
  wall('return-end',[5.8,5.01,9.55,5.25],.54);
  solid('return-planting',[6.3,5.25,9.55,8.7],.5);
  if(modern){
    const r=seeded(411);
    for(const [u,v] of [[7.2,6.1],[8.5,6.4],[7.9,7.7],[5.6,23.2],[7.1,23.2],[8.5,23.2]]){
      for(let j=0;j<4;j++){
        const x=u+r()*.73-.365,z=v+r()*.56-.28,h=.54+r()*.24;
        part('leaf0',x,z,h,.85,.82,.67,'sphere');
        for(let i=0;i<3;i++)part('trim',x+r()*.48-.24,z+r()*.48-.24,h+.3,.118,.115,.115,'sphere');
      }
    }
  }

  // The tall platform survived between events. The temporary dance floor,
  // red cloth, festival truss and flags in the June photograph are omitted.
  if(year===2005){
    const {bounds,height,stairs,tread,width}=plan.eras[2005].stage;
    const [a,b,d,e]=bounds,u=(a+d)/2,v=(b+e)/2,y=base(u,v),mid=e-width/2-.38;
    const far=d+stairs*tread,approach=base(far,mid)-y;
    const beam=(mat:string,x:number,z:number,h:number,w:number,l:number,t:number)=>
      part(mat,x,z,y-base(x,z)+h,w,l,t);
    decks.push(strip(a,b,d,e,y+height));
    beam('boards',u,v,height-.05,d-a,e-b,.1);
    for(let i=0;i<=6;i++){
      const x=a+.19+(d-a-.38)*i/6;
      beam('steel',x,v,height-.2,.115,e-b,.21);
      for(const z of [b+.22,v,e-.22]){
        beam('steel',x,z,height/2-.13,.113,.113,height-.18);
        beam('metal',x,z,.035,.28,.28,.1);
      }
    }
    for(const z of [b+.055,e-.055]){
      beam('steel',u,z,height-.165,d-a,.12,.19);
      beam('trim',u,z,height-.077,d-a+.04,.15,.035);
    }
    for(const x of [a+.055,d-.055])beam('steel',x,v,height-.165,.12,e-b,.19);
    for(let i=0;i<stairs;i++){
      const x=d+tread*(stairs-i-1),h=approach+(height-approach)*(i+1)/stairs;
      beam('boards',x+tread/2,mid,h-.038,tread+.008,width,.076);
      for(const k of [-1,1])beam('steel',x+tread/2,mid+k*(width/2-.09),h/2-.04,.085,.075,h-.07);
      decks.push(strip(x,mid-width/2,x+tread,mid+width/2,y+h));
    }
    // Guard the drops in the horizontal walking solver. The side stair is
    // the only opening. The open steel frame is below standing clearance.
    for(const [k,r] of [[a,b,d,b+.05],[a,e-.05,d,e],[a,b,a+.05,e],[d-.05,b,d,mid-width/2],
      [d-.05,mid+width/2,d,e],[d,mid-width/2,far-.32,mid-width/2+.04],[d,mid+width/2-.04,far-.32,mid+width/2]].entries())
      solid('stage-edge-'+k,r,height);
  }

  // The fountain (photo review 2026-12-16): one 8.2 x 6.4 m raised pool from
  // 2007 with a crown of jets, dry seating tiers to the west (not a water
  // cascade); a flowerbed in the same place around 2000; the sunken rubble
  // basin of the 1980s, not shown working.
  const [a,b,d,e]=plan.pool,u=(a+d)/2,v=(b+e)/2;
  if(modern){
    const rim=.45;
    solid('basin',plan.pool,rim);
    part('pool',u,v,rim-.17,d-a-.7,e-b-.7,.04);
    for(const z of [b+.19,e-.19]){part('facing',u,z,rim/2-.04,d-a,.38,rim-.08);part('cap',u,z,rim-.04,d-a+.04,.42,.08);}
    for(const x of [a+.19,d-.19]){part('facing',x,v,rim/2-.04,.38,e-b-.76,rim-.08);part('cap',x,v,rim-.04,.42,e-b-.76,.08);}
    // Low apron step along the south and east sides.
    part('cap',u+.45,b-.45,.09,d-a+.9,.9,.18);part('cap',d+.45,v,.09,.9,e-b,.18);
    // Crown of jets arching inward to about 2.2 m (2012 and 2024 views).
    const [cx,cz]=[u,v];
    for(let k=0;k<16;k++){
      const t=k*Math.PI/8,r=1.6,x=cx+r*Math.cos(t),z=cz+r*Math.sin(t);
      part('spray',x-.45*Math.cos(t),z-.45*Math.sin(t),rim+.85,.05,.05,1.75,'box',-t,.5);
    }
    part('spray',cx,cz,rim+1.1,.07,.07,2.2,'cylinder');
    part('spray',cx,cz,rim-.12,1.4,1.4,.02,'cylinder');
    // Dry seating tiers west of the pool, rising away from the water.
    const top=a-1.1,tiers=4,run=1.3;
    for(let i=0;i<tiers;i++){
      const x1=top-i*run,x0=x1-run,h=.4+i*.3;
      part(brick,(x0+x1)/2,v,h/2,run,e-b+1.6,h);
      part(cap,(x0+x1)/2,v,h,run+.04,e-b+1.66,.08);
    }
    solid('grandstand',[top-tiers*run,b-.8,top,e+.8],.4+(tiers-1)*.3);
    function bench(id:string,x:number,z:number,length:number,angle=0){
      const along=Math.cos(angle),across=Math.sin(angle);
      for(const k of [-1,1])part('stone',x+k*along*(length/2-.105),z-k*across*(length/2-.105),.24,.21,.65,.48,'box',angle);
      for(let k=-2;k<=2;k++)part('slat',x+across*k*.116,z+along*k*.116,.425,length-.4,.105,.07,'box',angle);
      part('metal',x,z,.34,length-.4,.15,.1,'box',angle);
      const w=along*length/2+across*.32,l=across*length/2+along*.32;
      solid(id,[x-w,z-l,x+w,z+l],.48);
    }
    for(const x of [-4.3,.55,5.4])bench('south-seat-'+x,x,-5.7,4.4);
    for(const z of [1.2,6.6])bench('east-seat-'+z,10.63,z,4.55,Math.PI/2);
    part('stone',10.63,3.9,.36,.61,.61,.72);
    part('metal',10.63,3.9,.723,.46,.46,.02);
    solid('bin',[10.32,3.59,10.94,4.21],.72);
  }else if(year===2005){
    // Raised flowerbed with a red-brick parapet and green coping (PastVu 2560438, 2000).
    const [a0,b0,d0,e0]=[u-3.75,v-2.75,u+3.75,v+2.75];
    solid('flowerbed',[a0,b0,d0,e0],.45);
    for(const z of [b0+.19,e0-.19]){part('redBrick',u,z,.2,d0-a0,.38,.4);part('greenCoping',u,z,.43,d0-a0+.04,.32,.06);}
    for(const x of [a0+.19,d0-.19]){part('redBrick',x,v,.2,.38,e0-b0-.76,.4);part('greenCoping',x,v,.43,.32,e0-b0-.76,.06);}
    part('soil',u,v,.36,d0-a0-.76,e0-b0-.76,.04);
    const r=seeded(2005);
    for(let i=0;i<46;i++){
      const x=a0+.6+r()*(d0-a0-1.2),z=b0+.6+r()*(e0-b0-1.2);
      part(i%3===0?'poppy':i%3===1?'lilac':'darkLeaf',x,z,.43,.42,.42,.3,'sphere');
    }
  }else{
    // A broad light stone lip and inward sloping rubble lining are visible
    // in the early photographs. The old basin's operation is not evidenced.
    const [a,b,d,e]=[u-3.75,v-2.75,u+3.75,v+2.75];
    solid('basin',[a,b,d,e],.5);
    part('rubble',u,v,.047,d-a-.6,e-b-.6,.075);
    for(const k of [-1,1]){
      const z=v+k*((e-b)/2-.21),x=u+k*((d-a)/2-.21);
      part('rubble',u,z,.16,d-a,.42,.33);
      part('rubble',x,v,.16,.42,e-b-.84,.33);
      part('trim',u,z,.37,d-a+.05,.53,.105);
      part('trim',x,v,.37,.53,e-b-.53,.105);
      part('rubble',u,z-k*.45,.195,d-a-.85,.67,.085,'box',0,-k*.5);
      part('rubble',x-k*.45,v,.195,e-b-.85,.67,.085,'box',Math.PI/2,-k*.5);
    }
    for(const x of [a-.35,d+.35]){
      for(let j=0;j<=4;j++)part('railPaint',x,b+(e-b)*j/4,.43,.07,.07,.86);
      for(const h of [.48,.87])part('railPaint',x,v,h,.065,e-b+.12,.065);
      solid('rail-'+x,[x-.045,b,x+.045,e],.89);
    }
  }
  // Recessed display line with masonry piers, projecting fascia and doors.
  part(modern?'facing':'redBrick',25.57,10.5,3.88,1.12,28.75,1.24);
  part('soffit',25.33,10.5,3.24,1.52,28.75,.13);
  for(const z of [-3.55,2.4,8.4,14.4,20.4,24.5]){
    part('redBrick',25.54,z,1.63,.67,.5,3.29);
    solid('pier-'+z,[25.2,z-.25,25.89,z+.25],3.29);
  }
  for(const z of [5.4,17.4]){
    part('metal',25.62,z,1.65,.15,2.21,2.65);
    for(const k of [-1,1]){
      part('panelGlass',25.52,z+k*.53,1.72,.1,.97,2.27);
      part('trim',25.43,z+k*.13,1.45,.09,.04,.42);
    }
  }
  if(year===2005)part('bookSign',25.74,11.4,2.38,5.4,.04,.78,'plane',Math.PI/2);
  return {layers,decks,parts,colliders};
}

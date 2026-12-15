import plan from '../../data/overrides/sirenevy-boulevard.json';
import type {Landmark,Point,Year} from '../world/types';
import {seeded,terrainHeight} from '../world/math';
import type {SquareModel} from './bookshop-square';
import {polygonGround} from './public-spaces';
import {stripQuads,type GroundStrip} from './surfaces';

export const boulevardRoutes=new Set([plan.main,plan.side,plan.extension,plan.round]);
export function boulevardPaving(id:string,quads:GroundStrip[],year:Year){
  const narrow=id===plan.side||id===plan.round&&year!==2025,width=plan.widths[year][narrow?1:0];
  for(const q of quads){
    const uv=q.surfaceUV!;
    q.surfaceUV=(x,z)=>{
      const [along,across]=uv(x,z);
      return [along/2,year===2025?((narrow?0:3)+across*width)/8:across*width/8];
    };
  }
  return year===2025?'alley':year===1985?'slabs':'aged';
}

type Part=SquareModel['parts'][number];
type Finish=SquareModel['layers'][number]['material'];
const tau=2*Math.PI;
const circle=([x,z]:number[],r:number,n=40):Point[]=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),z+r*Math.sin(i*tau/n)]);

/** Survey-local frames for the garden, dial, avenue furniture and northern
 * turning circle. All small painted parts are merged once at generation. */
export function sirenevyBoulevard(year:Year,landmarks:Landmark[]):SquareModel{
  const result:SquareModel={parts:[],layers:[],decks:[],colliders:[]},modern=year===2025,rng=seeded(6107);
  const surface=(id:string,points:Point[],material:Finish,priority:number,lift=.15)=>{
    const quads=polygonGround(points,lift);
    for(const q of quads)q.surfaceUV=(x,z)=>[(x*.981+z*.194)/8,(z*.981-x*.194)/8];
    result.layers.push({id:'sirenevy-'+id,material,priority,solid:true,quads});
  };
  function frame([x,z]:number[],yaw=0,lift=.15){
    const c=Math.cos(yaw),s=Math.sin(yaw),base=terrainHeight(x,z)+lift;
    const pos=(u:number,v:number):Point=>[x+c*u+s*v,z-s*u+c*v];
    const rect=(u:number,v:number,w:number,d:number)=>[pos(u-w/2,v-d/2),pos(u+w/2,v-d/2),pos(u+w/2,v+d/2),pos(u-w/2,v+d/2)];
    function solid(id:string,polygon:Point[],height:number){
      result.colliders.push({id:'sirenevy-'+id,polygon,bottom:base-.25,top:base+height});
    }
    function part(mat:string,u:number,v:number,y:number,w:number,h:number,d:number,kind:Part['kind']='box',angle=0,pitch=0,profile?:Point[]){
      const [a,b]=pos(u,v);
      result.parts.push({mat,kind,at:[a,base+y,b],size:[w,h,d],yaw:yaw+angle,pitch,profile});
    }
    function rim(radius:number,y:number,h:number,width:number,mat:string,segments=40){
      for(let i=0;i<segments;i++){
        const a=tau*i/segments;
        part(mat,Math.sin(a)*radius,Math.cos(a)*radius,y,2*radius*Math.tan(Math.PI/segments)+.012,h,width,'box',a);
      }
    }
    return {pos,rect,solid,part,rim};
  }
  const garden=plan.garden;
  if(year===1985){
    const f=frame(garden.origin,garden.yaw,.08);
    // Keep an actual walk around the island and connect it at both ends.
    surface('garden',f.rect(0,0,16,18),'grass',54,.12);
    surface('axis',f.rect(0,0,2.1,18),'slabs',55,.08);
    surface('outer',circle(garden.origin,garden.radius+garden.walk),'slabs',56,.08);
    surface('island',circle(garden.origin,garden.radius),'grass',57,.13);
    f.rim(garden.radius,.05,.15,.16,'paper');
    f.rim(garden.radius+garden.walk,.045,.13,.14,'stone');
    for(const sign of [-1,1])for(const end of [-1,1]){
      const x=sign*5.4,z=end*6.4;
      f.part('darkLeaf',x,z,.17,1.7,.35,1.45,'sphere');
      f.part('leaf0',x+.27,z,.43,.84,.72,.84,'sphere');
    }
  }else{
    const f=frame(garden.origin,garden.yaw,.43);
    for(const side of [-1,1])for(let i=0;i<11;i++){
      const v=-7.2+i*1.44,x=side*(5+rng());
      f.part(i%2?'leaf0':'darkLeaf',x,v,.44,2.8,1.25,2.4,'sphere');
      if(modern)for(let k=0;k<4;k++)f.part('petal',x+rng()*1.5-.75,v+rng()-.5,.98+rng()*.16,.47,.29,.45,'sphere');
    }
  }

  const clock=landmarks.find(l=>l.kind==='sundial');
  if(clock){
    surface('dial-court',plan.dialCourt as Point[],modern?'grey':'aged',49);
    const f=frame(clock.position,0),colour=modern?'silver':'gold';
    f.part('shadow',0,0,.24,4.35,.49,4.35,'cylinder');
    f.part('dial',0,0,.5,4.32,.052,4.32,'cylinder');
    f.rim(2.11,.53,.025,.06,colour);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      f.part('shadow',Math.sin(a)*1.89,Math.cos(a)*1.89,.532,.035,.01,i%3?.18:.36,'box',a);
      if(i%3===0)for(const side of [-1,1]){
        const b=a+side*.16;
        f.part('slate',Math.sin(b)*.91,Math.cos(b)*.91,.533,.026,.012,1.45,'box',a-side*.195);
      }
    }
    // A flat plate, aligned north. The two profiles follow 1999 and 2025.
    f.part(colour,0,0,.53,1,1,.095,'box',-Math.PI/2,0,modern?
      [[-.61,0],[.57,0],[.34,.26],[.32,.53],[.68,1.34],[.51,1.35],[-.32,.29]]:
      [[-.65,0],[.63,0],[.51,.27],[.51,1.49]]);
    f.solid('sundial-plinth',circle(clock.position,2.18),2.02);

    const g=frame(plan.vane,-.2);
    g.part('stone',0,0,.2,4.8,.44,8.35);
    g.part('cap',0,0,.45,4.84,.09,8.42);
    g.part('dial',0,0,.51,4.6,.05,8.1);
    for(let j=0;j<20;j++){
      const d=(j-9.5)*.417;
      g.part(modern&&j%3===0?'cap':'stone',2.92,d,.205,.41,.13,1.25,'box',Math.PI/2,.398);
    }
    g.solid('vane-platform',g.rect(.27,0,5.55,8.42),.55);
    g.part('silver',0,0,4.8,.105,8.65,.105,'cylinder');
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      g.part('silver',Math.sin(a)*.28,Math.cos(a)*.28,.97,.06,1.1,.12,'box',a,-.54);
      g.part('gold',0,0,7.85,.035,.04,1.83,'box',a);
    }
    g.part('shadow',0,0,8.43,1,1,.055,'box',.62,0,
      [[-.94,.18],[-.7,.46],[-.38,.35],[.24,.39],[.48,.8],[.9,.65],[.89,.5],[.63,.52],[.55,.18],[.79,-.08],[.65,-.13],[.3,.09],[-.3,.08],[-.57,-.27],[-.76,-.22],[-.51,.18],[-.65,.29]]);
    g.solid('vane',g.rect(0,0,.22,.22),9.2);
    for(const l of landmarks.filter(l=>l.id.startsWith('sirenevy5-square-bed-'))){
      const bed=frame(l.position,-.3,l.height);
      for(let i=-4;i<=4;i++){
        bed.part('darkLeaf',i*.51,0,.18,.88,.62,1.28,'sphere');
        for(const v of [-.36,.25])bed.part(modern?'lilac':i%2?'poppy':'petal',i*.51,v,.52,.46,.32+rng()*.38,.48,'sphere');
      }
    }
  }

  if(year===2005){
    for(const [x,z,len] of plan.hedges){
      const f=frame([x,z],-.195,.09);
      for(let j=0;j<len;j++)f.part(j%2?'leaf0':'darkLeaf',0,j-len/2,.45,1.06,1.05+rng()*.18,1.75,'sphere');
    }
    for(const [x,z] of plan.northBeds){
      const f=frame([x,z],-.15);
      for(const side of [-1,1])f.part('paper',side*.67,0,.065,.11,.21,8.4);
      for(const end of [-4.18,4.18])f.part('paper',0,end,.065,1.44,.21,.11);
      for(let j=0;j<18;j++){
        const v=j*.45-3.85;
        f.part('leaf0',0,v,.15,1.3,.37,.87,'sphere');
        for(const sign of [-1,1])f.part(j%6<3?'petal':'poppy',sign*.27,v,.34,.52,.27,.54,'sphere');
      }
    }
  }
  if(modern){
    for(const [i,p] of plan.infoBoards.entries()){
      const f=frame(p,-.77);
      for(const side of [-1,1])f.part('blue',side*.6,0,1.22,.075,2.48,.1);
      f.part('blue',0,0,1.45,1.28,1.96,.1);
      for(let j=0;j<3;j++)for(const side of [-1,1]){
        f.part('paper',0,.055*side,.81+j*.56,1.16,.5,.015);
        for(let k=0;k<3;k++)f.part(k===j?'slate':'stone',(k-1)*.36,.066*side,.85+j*.56,.33,.28,.012);
      }
      f.solid('info-'+i,f.rect(0,0,1.28,.14),2.45);
    }
    function seat(p:number[],yaw:number,i:string,bin:boolean){
      const f=frame(p,yaw);
      for(const u of [-.86,.86])f.part('shadow',u,0,.22,.18,.48,.58);
      for(let j=-2;j<=2;j++)f.part('slat',0,j*.118,.48,2.45,.081,.099);
      if(bin){
        for(let k=0;k<3;k++)f.part('slat',0,.29,.69+k*.14,2.45,.115,.077);
        for(const u of [-.86,.86])f.part('shadow',u,.34,.71,.07,.63,.064);
        f.part('stone',1.72,0,.35,.55,.72,.55,'cylinder');
        f.part('shadow',1.72,0,.71,.42,.02,.42,'cylinder');
      }
      f.solid('seat-'+i,f.rect(bin?.35:0,0,bin?3.23:2.43,.6),bin?1.02:.52);
    }
    plan.seats.forEach((p,i)=>seat(p,1.42,String(i),true));
    const pool=landmarks.find(l=>l.kind==='globe-fountain');
    if(pool){
      const f=frame(pool.position);
      surface('fountain-circle',circle(pool.position,12.6),'grey',52);
      // Cut both inlays directly into the graded paving. A horizontal disc
      // would float at its lower edge and disappear into the uphill side.
      for(const r of [6.9,11.9]){
        const path=circle(pool.position,r,64);
        const quads=stripQuads([...path,path[0]],.62,.15,0,undefined,1.5,true);
        for(const q of quads){
          const uv=q.surfaceUV!;
          q.surfaceUV=(x,z)=>{const [u,v]=uv(x,z);return [.12+v*.76,u*4];};
        }
        result.layers.push({id:'sirenevy-fountain-band-'+r,material:'band',quads,priority:53,solid:true});
      }
      for(let i=-3;i<=3;i++){
        const a=-Math.PI/2+i*.204;
        seat(f.pos(Math.sin(a)*12.2,Math.cos(a)*12.2),a,'arc-'+i,false);
      }
      f.part('cap',0,0,.18,8,.45,8,'cylinder');
      f.part('stone',0,0,.44,8.08,.12,8.08,'cylinder');
      f.part('pool',0,0,.51,7.55,.035,7.55,'cylinder');
      f.part('slate',0,0,.68,2.4,.33,2.4,'cylinder');
      f.part('slate',0,0,1.7,1.87,1.87,1.87,'sphere');
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        for(let j=0;j<5;j++){
          const r=1.1+(j+.5)*.435,h=(k:number)=>.54+Math.sin(k*Math.PI/5)*(i%2?.7:1.04);
          const dy=h(j+1)-h(j);
          f.part('spray',r*Math.sin(a),r*Math.cos(a),(h(j)+h(j+1))/2,.045,.045,Math.hypot(.435,dy)+.01,'box',a,-Math.atan2(dy,.435));
        }
      }
      f.solid('globe-2025-basin',circle(pool.position,4),2.66);
    }
  }
  return result;
}

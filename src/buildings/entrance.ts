import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import earcut from 'earcut';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Batches } from '../environment/batch';
import { material,signMaterial,wallMaterial } from '../environment/materials';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { terrainHeight,nearestOnSegment } from '../world/math';
import type { Building, Entrance, EntranceDesign, Year,Point } from '../world/types';
import type {Collider} from '../player/collision';
import type {GroundStrip} from '../environment/surfaces';

/** A partial site model can author a shopfront while keeping the residential
 * porch on the opposite face and its existing movement/collision behavior. */
export function siteReplacesEntrance(b:Building,entry:Entrance){
 const model=b.siteModel?.value;if(!model)return false;if(!model.entranceEdges)return true;
 let edge=-1,distance=Infinity;
 for(let i=0;i<b.footprint.length;i++){const q=nearestOnSegment(entry.position,b.footprint[i],b.footprint[(i+1)%b.footprint.length]),d=Math.hypot(entry.position[0]-q[0],entry.position[1]-q[1]);if(d<distance){edge=i;distance=d;}}
 return model.entranceEdges.includes(edge);
}

export const entranceDesign=(b:Building,entry?:Entrance,year?:Year):EntranceDesign=>{
  const fallback:EntranceDesign=b.entranceDesign?.value??{kind:'generic',observedFrom:2025,width:2.05,depth:.35,doorWidth:1.35,landingHeight:b.entrances?.value.length ? .36 : 0,landingDepth:.55,steps:2,tread:.275};
  const observed=entry?.design;
  const design=observed?.modernOnly&&year!==undefined&&year<observed.observedFrom?fallback:observed??fallback;
  // Newly observed accessibility ramps, signs and cladding are never backdated.
  return year!==undefined&&year<design.observedFrom?{...design,serviceDoor:undefined,straightRamp:undefined,sideRamp:undefined,
    canopy:design.canopy?{...design.canopy,sign:undefined,cladding:'concrete'}:undefined,returnRamp:undefined,...(design.straightRamp?{landingHeight:.18,steps:1}: {})}:design;
};

/** Coordinates are along the facade (s) and outward from it (d). */
export function entryRise(design:EntranceDesign,s:number,d:number):number|null {
  const h=design.landingHeight,run=design.steps*design.tread;
  if(design.serviceDoor&&Math.abs(s-design.serviceDoor.side*design.serviceDoor.offset)<=design.serviceDoor.width/2+.4&&d>=0&&d<=1.7)return .025;
  if(design.straightRamp&&Math.abs(s)<=design.straightRamp.width/2&&d>=design.landingDepth&&d<=design.landingDepth+design.straightRamp.length)return h*(1-(d-design.landingDepth)/design.straightRamp.length);
  if(design.returnRamp){
    const r=design.returnRamp,q=s*r.side,start=r.d0+r.turn,innerLen=r.innerEnd-start,outerLen=r.outerEnd-start,t=h*outerLen/(outerLen+innerLen),outer=r.inner+r.width+r.gap;
    if(q>=design.width/2&&q<=r.inner+r.width/2&&d>=r.innerEnd-1.2&&d<=r.innerEnd)return h;
    if(Math.abs(q-r.inner)<=r.width/2&&d>=start&&d<=r.innerEnd)return t+(h-t)*(d-start)/innerLen;
    if(Math.abs(q-outer)<=r.width/2&&d>=start&&d<=r.outerEnd)return t*(1-(d-start)/outerLen);
    if(q>=r.inner-r.width/2&&q<=outer+r.width/2&&d>=r.d0&&d<start)return t;
  }
  if(design.sideRamp){
    const r=design.sideRamp,along=s*r.side-design.width/2,gap=r.gap??.2;
    if(along>=0&&along<=r.length&&d>=gap&&d<=gap+r.width)return h*(1-along/r.length);
  }
  if(Math.abs(s)<=design.width/2&&d>=0&&d<=design.landingDepth+run) {
    return d<=design.landingDepth?h:Math.ceil((run-(d-design.landingDepth))/design.tread)*h/Math.max(1,design.steps);
  }
  if((design.kind==='tower-ramp'||design.kind==='tower-brick')&&design.rampSide!==0) {
    s*=design.rampSide??1;
    if(s>=2&&s<=8&&d>=1.05&&d<=2.15)return h*(1-(s-2)/12);
    if(s>=2&&s<=8&&d>=2.25&&d<=3.35)return h*(s-2)/12;
    if(s>=8&&s<=9.1&&d>=1.05&&d<=3.35)return h/2;
    if(s>=design.width/2&&s<2&&d>=.2&&d<=2.15)return h;
  }
  return null;
}

export function entranceSurface(b:Building,entry:Entrance,x:number,z:number,year?:Year):number|null {
  if(siteReplacesEntrance(b,entry))return null;
  const dx=x-entry.position[0],dz=z-entry.position[1],[nx,nz]=entry.normal;
  const rise=entryRise(entranceDesign(b,entry,year),dx*nz-dz*nx,dx*nx+dz*nz);
  return rise===null?null:terrainHeight(...entry.position)+rise;
}

/** Small pre-existing porch aprons share the ground layout, instead of boxes
 * buried halfway in the lawn on a slope. Route masks trim their road end. */
export function entranceAprons(b:Building,entry:Entrance,year:Year):GroundStrip[]{
  if(siteReplacesEntrance(b,entry))return [];
  const design=entranceDesign(b,entry,year),[nx,nz]=entry.normal,[x,z]=entry.position;
  const apron=(s0:number,s1:number,d0:number,d1:number,lift:number):GroundStrip=>{
    const points=[[s0,d0],[s1,d0],[s0,d1],[s1,d1]].map(([s,d])=>[x+nz*s+nx*d,z-nx*s+nz*d] as Point);
    return {points,heights:points.map(p=>terrainHeight(...p)+lift),bounds:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]};
  };
  const end=design.landingDepth+design.steps*design.tread,half=(design.width+.65)/2;
  const out=[apron(-half,half,end,end+1.2,.05)];
  if(year>=design.observedFrom&&design.serviceDoor){const s=design.serviceDoor,mid=s.side*s.offset;out.push(apron(mid-(s.width+.8)/2,mid+(s.width+.8)/2,0,1.7,.025));}
  return out;
}

export function renderEntrance(scene:Scene,b:Building,entry:Entrance,year:Year,batch:Batches,m:Record<string,StandardMaterial>) {
  // Authored site models render their own porches; entrance records stay as data.
  if(siteReplacesEntrance(b,entry))return terrainHeight(...entry.position);
  const style=entranceDesign(b,entry,year),[nx,nz]=entry.normal,[x,z]=entry.position,ground=terrainHeight(x,z),yaw=Math.atan2(nx,nz);
  const at=(s:number,y:number,d:number)=>new Vector3(x+nz*s+nx*d,ground+y,z-nx*s+nz*d);
  const box=(key:string,mat:StandardMaterial,s:number,y:number,d:number,w:number,h:number,depth:number)=>batch.add(key+'-'+mat.name,'box',mat,at(s,y,d),new Vector3(w,h,depth),yaw);
  const beam=(key:string,mat:StandardMaterial,a:Vector3,b:Vector3,w=.045,h=.045)=>{
    const delta=b.subtract(a),length=Math.hypot(delta.x,delta.z);
    batch.add(key+'-'+mat.name,'box',mat,a.add(b).scale(.5),new Vector3(w,h,delta.length()),Math.atan2(delta.x,delta.z),-Math.atan2(delta.y,length));
  };
  const paint=(name:string,hex:string)=>(scene.getMaterialByName(name) as StandardMaterial|null)??material(scene,name,hex);
  const garden=style.front==='garden',wing=style.front==='wing',shop=style.front==='civic';
  const railsMat=style.paintedRails?paint('porch-red-steel','#793e35'):wing||garden?m.entryGray:m.metal;
  const modern=year>=style.observedFrom,doorMat=garden?paint('porch-chocolate','#554338'):modern?m.entryGray:m.door;
  const customName='entry-painted-wall-'+style.wallColor,existing=scene.getMaterialByName(customName) as StandardMaterial|null;
  const wall=style.wallColor?(existing??wallMaterial(scene,'paint',style.wallColor)):style.kind==='tower-brick'||style.brickwork?m.entryBrick:m.entryWall,landing=style.landingHeight;
  if(style.wallColor)wall.name=customName;
  const tower=style.kind.startsWith('tower'),brick=style.kind==='tower-brick',vest=style.vestibule,depth=vest?vest.depth:style.depth;
  // Real panel entrances are shallow enclosed vestibules with two unequal
  // metal leaves, a narrow glazed strip and a low concrete threshold.
  const total=style.width,doorWidth=style.doorWidth,doorHeight=2.25;
  if(vest) {
    // Observed closed brick vestibule; the door sits in its front face.
    const off=vest.offset??0,w=vest.width,h=vest.height,glass=vest.clerestory?.7:0;
    box('entry-vestibule-front',m.entryBrick,off,landing+(h-glass)/2,depth-.12,w,h-glass,.24);
    for(const side of [-1,1])box('entry-vestibule-sides',m.entryBrick,off+side*(w/2-.12),landing+(h-glass)/2,depth/2,.24,h-glass,depth);
    if(glass){
      box('entry-vestibule-clerestory',m.balconyGlass,off,landing+h-glass/2,depth-.12,w-.1,glass-.08,.1);
      for(const side of [-1,1])box('entry-vestibule-clerestory',m.balconyGlass,off+side*(w/2-.12),landing+h-glass/2,depth/2,.1,glass-.08,depth-.1);
      for(let k=0;k<=Math.round(w/1.2);k++)box('entry-vestibule-mullions',m.trim,off-w/2+k*w/Math.round(w/1.2),landing+h-glass/2,depth-.06,.07,glass,.08);
    }
    box('entry-vestibule-floor',m.trim,off,landing-.02,depth/2,w,.06,depth);
  } else {
    box('entry-fronts',wall,0,landing+1.2,depth,total,2.4,.12);
    for(const side of [-1,1])box('entry-sidewalls',tower?m.plinth:wall,side*(total/2-.09),landing+1.2,depth/2,.18,2.4,depth);
  }
  box('entry-door-leaves',doorMat,0,landing+doorHeight/2,depth+.075,doorWidth,doorHeight,.06);
  if(tower) {
    if(!brick&&!vest)box('entry-tower-glass',m.balconyGlass,0,landing+1.32,depth+.115,doorWidth-.13,1.55,.035);
    else box('entry-rear-transom',m.balconyGlass,0,landing+2.4,depth+.115,vest?doorWidth:total-.35,.3,.035);
    for(const side of [-1,0,1])box('entry-door-frames',vest?m.metal:wall,side*doorWidth/2,landing+1.12,depth+.145,.045,2.25,.045);
    box('entry-door-transoms',vest?m.metal:wall,0,landing+1.95,depth+.145,doorWidth,.055,.045);
  } else {
    box('entry-door-joints',m.metal,doorWidth*.12,landing+1.12,depth+.115,.028,2.24,.025);
    box('entry-door-slots',m.carGlass,doorWidth*.12-.17,landing+1.35,depth+.119,.17,.84,.018);
    box('entry-door-handles',m.metal,doorWidth*.12-.32,landing+1.08,depth+.16,.035,.33,.06);
    box('entry-intercoms',m.metal,-doorWidth/2-.13,landing+1.38,depth+.1,.11,.22,.05);
  }
  if(wing){
    const y=landing+2.42;
    for(const s of [-1,-.5,0,.5,1])box('entry-transom-frame',m.entryGray,s*(total/2-.17),y,depth+.15,.048,.36,.065);
    for(const s of [-1,1])box('entry-handles',m.metal,s*.12,landing+1.12,depth+.21,.035,.43,.075);
    box('entry-call',m.door,-doorWidth/2-.12,landing+1.31,depth+.13,.11,.26,.055);
  }
  if(shop||style.front==='glazed'){
    for(const side of [-1,1]){
      const w=(total-doorWidth)/2;
      box('entry-sidelights',m.balconyGlass,side*(doorWidth+w)/2,landing+1.34,depth+.1,w-.11,1.94,.04);
      box('entry-handles',m.wood,side*.14,landing+1.18,depth+.205,.04,.62,.065);
    }
  }
  if(garden){
    // Leave the central approach and the right-hand service door clear.
    for(const side of [-1,1]){
      box('entry-frame',m.entryWall,side*(doorWidth/2+.065),landing+1.14,depth+.12,.105,2.28,.15);
      const s=2*side,d=7.6,base=terrainHeight(at(s,0,d).x,at(s,0,d).z)-ground+.14;
      const pot=(mat:StandardMaterial,r:number,h:number,y:number)=>batch.add('entry-pots','cylinder',mat,at(s,base+y,d),new Vector3(r,h,r),yaw);
      pot(m.entryWall,.86,.27,.12);pot(m.trim,.95,.1,.28);pot(m.bark,.79,.035,.335);
      for(let i=0;i<12;i++){
        const a=i*2.4,r=i<4?.13:.287;
        const flower=at(s+Math.sin(a)*r,base+.415+.025*Math.sin(i),d+Math.cos(a)*r);
        batch.add('entry-leaves','sphere',m.bin,flower,new Vector3(.21,.17,.19));
        batch.add('entry-blooms','sphere',i%3?paint('porch-flowers','#c92d42'):m.entryWall,flower.add(new Vector3(0,.085,0)),new Vector3(.116,.095,.124));
      }
    }
    for(const d of [2.4,3.8])box('entry-bench-feet',m.metal,2.31,.34,d,.44,.47,.065);
    for(let i=0;i<3;i++){
      box('entry-bench-seat',m.wood,2.11+i*.15,.565,3.1,.135,.054,1.85);
      box('entry-bench-back',m.wood,2.55,.72+i*.134,3.1,.05,.112,1.85);
    }
    for(const d of [2.4,3.8])box('entry-bench-rails',m.metal,2.59,.78,d,.045,.58,.055);
    box('entry-recycling',m.bin,-1.37,.535,1.37,.42,.78,.47);
    box('entry-recycling-slot',m.door,-1.37,.79,1.61,.34,.15,.035);
  }
  const civic=style.civicCanopy,c=style.canopy;
  if(c) {
    // Observed canopy: concrete slab or ribbed grey cladding, optional sign fascia.
    const y=c.height??landing+2.5,off=c.offset??0,clad=c.cladding==='siding'?m.rail:m.trim;
    box('entry-canopy-soffits',m.trim,off,y+.04,c.depth/2,c.width,.08,c.depth);
    box('entry-canopy-bodies',clad,off,y+c.thickness/2,c.depth/2,c.width-.06,c.thickness-.04,c.depth-.06);
    box('entry-canopy-caps',m.roof,off,y+c.thickness+.03,c.depth/2,c.width+.08,.06,c.depth+.08);
    if(c.posts)for(const side of c.postSides??[-1,1]){const w=c.postWidth??.22,mat=shop||garden?m.metal:c.postWidth?wall:m.entryGray;batch.add('entry-canopy-columns-'+mat.name,c.postWidth?'box':'cylinder',mat,at(off+side*(c.width/2-.45),y/2,c.postDepth??c.depth-.45),new Vector3(w,y,w),yaw);}
    if(c.accent==='blue')box('entry-blue-fascia',m.rinkBlue,off,y+c.thickness*.5,c.depth,c.width,.31,.05);
    if(c.accent==='lime'){
      box('entry-fascia',m.entryWall,-1.88,y+.53,c.depth,.96,.96,.095);
      box('entry-fascia-colour',paint('porch-lime','#81b03f'),-1.88,y+.53,c.depth+.06,.84,.83,.03);
    }
    if(wing||shop){
      for(const d of (shop?[2.3,4.7,6.7]:[2.2]))for(const s of [off-1,off+1])
        batch.add('entry-lights','cylinder',m.light,at(s,y-.026,d),new Vector3(.24,.062,.24));
      for(let i=1;i<c.thickness/.093;i++)box('entry-louvres',m.entryGray,off,y+i*.093,c.depth-.006,c.width,.026,.046);
    }
    if(c.sign?.length){
      const segment=c.width/c.sign.length;
      for(const [i,part] of c.sign.entries()){
        const plane=MeshBuilder.CreatePlane('entry-sign-'+b.id+'-'+i,{width:segment-.06,height:c.thickness*.86},scene);
        plane.material=signMaterial(scene,b.id+'-'+i,part.text,part.color,part.textColor);
        // +s is the viewer's left when facing the facade, so read right-to-left in s.
        plane.position=at(off+c.width/2-segment*(i+.5),y+c.thickness/2,c.depth+.012);plane.rotation.y=yaw+Math.PI;plane.isPickable=false;batch.meshes.push(plane);
      }
    }
  } else {
    const canopyDepth=civic?5.4:tower?style.landingDepth+.55:depth+.65,canopyWidth=civic?6.5:total+(tower?1.05:.5),canopyY=landing+2.5;
    box('entry-canopy-slabs',wall,0,canopyY,canopyDepth/2,canopyWidth,civic?.42:.14,canopyDepth);
    box('entry-canopy-fascia',m.roof,0,canopyY+.03,canopyDepth-.03,canopyWidth,.08,.07);
    if(civic) {
      box('entry-civic-pylon',m.entryWall,total/2+.9,3.25,2.25,1.1,6.5,.5);
      box('entry-civic-relief',m.metal,total/2+.9,5.7,2.55,.65,.8,.1);
      box('entry-civic-support',m.metal,-total/2-.3,canopyY/2,3.7,.12,canopyY,.12);
    } else if(tower&&!brick)for(const side of [-1,1])box('entry-canopy-posts',m.metal,side*(canopyWidth/2-.25),landing+1.2,canopyDepth-.22,.1,2.4,.1);
  }
  if(landing>0) {
    box('entry-landings',m.trim,0,landing/2,style.landingDepth/2,total,landing,style.landingDepth);
    for(let i=0;!style.straightRamp&&i<style.steps;i++) {
      const rise=landing*(style.steps-i)/style.steps,d=style.landingDepth+(i+.5)*style.tread;
      box('entry-stair-treads',m.trim,0,rise/2,d,total,rise,style.tread);
      const lip=style.brickCheeks?.12:0;
      for(const side of style.brickCheeks??(civic?[-1,1]:[]))box('entry-brick-stair-cheeks',m.entryBrick,side*(total/2+.15),(rise+lip)/2,d,.3,rise+lip,style.tread);
    }
  }
  if(style.straightRamp){
    const {length,width}=style.straightRamp,start=style.landingDepth,end=start+length;
    beam('entry-straight-ramp-deck',m.entryGray,at(0,landing-.04,start),at(0,-.04,end),width,.08);
    for(const side of [-1,1]){
      beam('entry-straight-ramp-rail',m.oxide,at(side*width/2,landing+.9,start),at(side*width/2,.9,end));
      for(let d=0;d<=length;d+=1.5)box('entry-straight-ramp-posts',m.oxide,side*width/2,landing*(1-d/length)+.45,start+d,.035,.9,.035);
    }
  }
  if(modern&&style.serviceDoor){
    const s=style.serviceDoor,side=s.side,offset=side*s.offset,doorHeight=s.height;
    box('entry-service-surrounds',m.entryWall,offset,doorHeight/2+.08,.075,s.width+.22,doorHeight+.16,.12);
    box('entry-service-doors',m.entryGray,offset,doorHeight/2+.05,.15,s.width,doorHeight,.055);
    box('entry-service-latches',m.metal,offset-side*s.width*.3,1,.19,.12,.045,.04);
    for(const y of [.26,.34,.42])box('entry-service-vents',m.metal,offset,y,.18,s.width*.65,.024,.018);
    const wing=offset+side*(s.width/2+.19);
    box('entry-service-wingwalls',m.entryWall,wing,s.wingHeight/2,s.wingDepth/2,.18,s.wingHeight,s.wingDepth);
    box('entry-service-canopies',m.entryWall,offset,s.wingHeight-.08,s.wingDepth*.4,s.width+.5,.14,s.wingDepth*.8);
  }
  if(style.brickCheeks?.length&&landing>0)for(const side of style.brickCheeks){
    if(style.returnRamp?.side!==side)box('entry-brick-cheek-landings',m.entryBrick,side*(total/2+.15),(landing+.12)/2,style.landingDepth/2,.3,landing+.12,style.landingDepth);
    // Tiled sloping coping over the stepped brick cheek, as photographed.
    const s=side*(total/2+.15),end=style.landingDepth+style.steps*style.tread;
    box('entry-cheek-copings',m.trim,s,landing+.15,style.landingDepth/2,.4,.06,style.landingDepth);
    beam('entry-cheek-copings',m.trim,at(s,landing+.15,style.landingDepth),at(s,.15,end),.4,.06);
  }
  const rails=style.railings??(tower?[-1,1].filter(side=>!style.brickCheeks?.includes(side)).map(side=>side*(total/2-.08)):[]);
  if(style.steps>0)for(const s of rails) {
    const end=style.landingDepth+style.steps*style.tread;
    for(const rise of style.front?[.52,.92]:[.92]){
      beam('entry-stair-handrails',railsMat,at(s,landing+rise,style.landingDepth),at(s,rise,end));
      if(Math.abs(s)>total/2-.2&&(!wing||s>0)&&style.sideRamp?.side!==Math.sign(s))
        beam('entry-stair-return-rails',railsMat,at(s,landing+rise,depth),at(s,landing+rise,style.landingDepth));
    }
    const intervals=Math.ceil(style.steps/2);
    for(let i=0;i<=intervals;i++) {
      const d=style.landingDepth+(end-style.landingDepth)*i/intervals,h=landing*(1-i/intervals);
      box('entry-railing-posts',railsMat,s,h+.46,d,.045,.92,.045);
    }
  }
  if(style.returnRamp){
    // Observed metal switchback ramp: grating decks, double rails, posts to ground.
    const r=style.returnRamp,g=r.side,start=r.d0+r.turn,innerLen=r.innerEnd-start,outerLen=r.outerEnd-start,t=landing*outerLen/(outerLen+innerLen),outer=r.inner+r.width+r.gap;
    const deck=(s0:number,d0:number,h0:number,d1:number,h1:number)=>beam('entry-return-ramp-decks',m.entryGray,at(g*s0,h0-.05,d0),at(g*s0,h1-.05,d1),r.width,.08);
    deck(r.inner,start,t,r.innerEnd,landing);deck(outer,start,t,r.outerEnd,0);
    const turnW=outer+r.width/2-(r.inner-r.width/2);
    box('entry-return-ramp-platforms',m.entryGray,g*(r.inner-r.width/2+turnW/2),t-.05,r.d0+r.turn/2,turnW,.1,r.turn);
    const bridgeW=r.inner+r.width/2-style.width/2;
    box('entry-return-ramp-platforms',m.entryGray,g*(style.width/2+bridgeW/2),landing-.05,r.innerEnd-.6,bridgeW,.1,1.2);
    const rail=(s:number,d0:number,h0:number,d1:number,h1:number)=>{for(const y of [.9,.5])beam('entry-return-ramp-rails',m.oxide,at(g*s,h0+y,d0),at(g*s,h1+y,d1));
      for(let d=d0;d<=d1+.01;d+=1.2){const hh=h0+(h1-h0)*(d-d0)/Math.max(.01,d1-d0);box('entry-return-ramp-posts',m.oxide,g*s,(hh+.9)/2,d,.045,hh+.9,.045);}};
    rail(r.inner-r.width/2,start,t,r.innerEnd-1.2,landing-(landing-t)*1.2/innerLen);
    rail(r.inner+r.width/2+r.gap/2,start,t,r.innerEnd,landing);
    rail(outer+r.width/2,r.d0,t,r.outerEnd,0);
    rail(outer+r.width/2,r.d0,t,r.d0+r.turn,t);
    beam('entry-return-ramp-rails',m.oxide,at(g*(r.inner-r.width/2),t+.9,r.d0),at(g*(outer+r.width/2),t+.9,r.d0));
    for(const s of [r.inner,outer])box('entry-return-ramp-supports',m.metal,g*s,t/2,r.d0+r.turn/2,.08,t,.08);
  }
  if(style.sideRamp){
    // Ramp along the facade; a brick ramp is a solid stepped body with a cap.
    const r=style.sideRamp,sign=r.side,gap=r.gap??.2,mid=gap+r.width/2,start=total/2,steps=Math.max(2,Math.ceil(r.length/.6));
    if(r.brick)for(let i=0;i<steps;i++){
      const a=i/steps,h=landing*(1-(a+.5/steps));
      box('entry-brick-ramp-bodies',m.entryBrick,sign*(start+r.length*(a+.5/steps)),h/2,mid,r.length/steps+.01,h,r.width);
    }
    beam('entry-side-ramp-decks',r.brick?m.trim:m.entryGray,at(sign*start,landing-.04,mid),at(sign*(start+r.length),-.04,mid),r.width,.08);
    for(const d of [gap,gap+r.width]){
      beam('entry-side-ramp-rails',m.metal,at(sign*start,landing+.9,d),at(sign*(start+r.length),.9,d));
      beam('entry-side-ramp-rails',m.metal,at(sign*start,landing+.5,d),at(sign*(start+r.length),.5,d));
      for(let k=0;k<=r.length;k+=1.5)box('entry-side-ramp-posts',m.metal,sign*(start+k),landing*(1-k/r.length)+.45,d,.04,.9,.04);
    }
  }
  if((style.kind==='tower-ramp'||brick)&&style.rampSide!==0) {
    // Two parallel runs and a return landing, as visible at house 12.
    const sign=style.rampSide??1,point=(s:number,y:number,d:number)=>at(s*sign,y,d);
    for(const [d,h0,h1] of [[1.6,landing,landing/2],[2.8,0,landing/2]]) {
      beam('entry-ramp-decks',m.metal,point(2,h0-.05,d),point(8,h1-.05,d),1.1,.1);
      for(const side of [-1,1]) {
        for(const y of [.5,.9])beam('entry-ramp-handrails',railsMat,point(2,h0+y,d+side*.54),point(8,h1+y,d+side*.54));
        for(let i=0;i<=6;i+=2)box('entry-ramp-posts',railsMat,(2+i)*sign,(h0+(h1-h0)*i/6+.9)/2,d+side*.54,.04,h0+(h1-h0)*i/6+.9,.04);
      }
    }
    box('entry-ramp-turn',m.metal,8.55*sign,landing/2-.05,2.2,1.1,.1,2.3);
    const linkWidth=2-total/2;
    if(linkWidth>0)box('entry-ramp-link',m.metal,(2-linkWidth/2)*sign,landing-.05,1.175,linkWidth,.1,1.95);
    if(wing){
      for(const d of [1.08,3.32]){
        box('entry-ramp-posts',railsMat,9.06*sign,(landing/2+.9)/2,d,.046,landing/2+.9,.046);
        for(const y of [.5,.9])beam('entry-ramp-rails',railsMat,point(8,landing/2+y,d),point(9.06,landing/2+y,d));
      }
      for(const y of [.5,.9])beam('entry-ramp-rails',railsMat,point(9.06,landing/2+y,1.08),point(9.06,landing/2+y,3.32));
    }
  }
  if(brick) {
    // The rear porch has a distinctive round opening in its brick wing wall.
    // Original mesh, with a real hole rather than a dark painted circle.
    const length=wing?(style.canopy?.depth??4)-.12:2.9,height=wing?landing+2.5:3;
    const radius=wing?.84:.66,cy=1.7,cd=length*.55,side=total/2+.12,segments=32;
    const ring=Array.from({length:segments},(_,i)=>[cd+Math.cos(i*Math.PI*2/segments)*radius,cy+Math.sin(i*Math.PI*2/segments)*radius]);
    const outline=[[0,0],[length,0],[length,height],[0,height],...(style.roundOpening?ring:[])];
    const faces=earcut(outline.flat(),style.roundOpening?[4]:undefined),indices:number[]=[],positions:number[]=[],uvs:number[]=[],normals:number[]=[];
    for(const offset of wing?[-.12,.12]:[0]){
      const start=positions.length/3;
      for(const [d,y] of outline){positions.push(...at(side+offset,y,d).asArray());uvs.push(d,y);}
      for(const i of offset>0?[...faces].reverse():faces)indices.push(start+i);
    }
    if(wing)box('entry-wing-end',m.entryBrick,side,height/2,length,.24,height,.04);
    const mesh=new Mesh('round-porch-wall-'+b.id+'-'+entry.side,scene),vd=new VertexData();
    VertexData.ComputeNormals(positions,indices,normals);vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
    mesh.material=m.entryBrick;m.entryBrick.backFaceCulling=false;mesh.isPickable=false;mesh.receiveShadows=true;batch.meshes.push(mesh);
    for(let i=0;style.roundOpening&&i<segments;i++) {
      const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
      beam('entry-round-white-trim',m.entryWall,at(side,cy+Math.sin(a)*(radius+.045),cd+Math.cos(a)*(radius+.045)),at(side,cy+Math.sin(b)*(radius+.045),cd+Math.cos(b)*(radius+.045)),wing?.275:.13,.10);
    }
  }
  // Approach aprons are drawn once by the shared ground layout.
  return ground+landing;
}

export function serviceWall(b:Building,entry:Entrance,year:Year){
  if(siteReplacesEntrance(b,entry))return null;
  const design=entranceDesign(b,entry,year),s=design.serviceDoor;if(!s)return null;
  const offset=s.side*(s.offset+s.width/2+.19),[nx,nz]=entry.normal;
  const polygon:Point[]=[[-.09,0],[.09,0],[.09,s.wingDepth],[-.09,s.wingDepth]].map(([a,d])=>[entry.position[0]+nz*(offset+a)+nx*d,entry.position[1]-nx*(offset+a)+nz*d]);
  const bottom=terrainHeight(...entry.position);return {polygon,bottom,top:bottom+s.wingHeight};
}

/** Solid observed entrance volumes (closed vestibules, canopy columns). */
export function entranceColliders(b:Building,entry:Entrance,year:Year){
  if(siteReplacesEntrance(b,entry))return [];
  const design=entranceDesign(b,entry,year),[nx,nz]=entry.normal,[x,z]=entry.position,bottom=terrainHeight(x,z),out:Omit<Collider,'id'>[]=[];
  const rect=(s0:number,s1:number,d0:number,d1:number):Point[]=>[[s0,d0],[s1,d0],[s1,d1],[s0,d1]].map(([s,d])=>[x+nz*s+nx*d,z-nx*s+nz*d]);
  if(design.front==='garden'){
    for(const s of [-2,2])out.push({polygon:rect(s-.4,s+.4,7.2,8),bottom,top:bottom+.6});
    out.push({polygon:rect(2,2.6,2.17,4.03),bottom,top:bottom+1.17});
  }
  if(design.front==='wing'){
    const length=(design.canopy?.depth??4)-.12,s=design.width/2+.12,d=length*.55;
    const opening=design.roundOpening?{center:[x+nz*s+nx*d,z-nx*s+nz*d] as Point,axis:entry.normal,y:bottom+1.7,radius:.84,halfDepth:.12}:undefined;
    out.push({polygon:rect(s-.12,s+.12,0,length),bottom,top:bottom+design.landingHeight+2.5,opening});
  }
  const v=design.vestibule;
  if(v){const off=v.offset??0;out.push({polygon:rect(off-v.width/2,off+v.width/2,.05,v.depth),bottom,top:bottom+design.landingHeight+v.height});}
  const r=design.returnRamp;
  if(r){
    // Railings of the switchback stop walking off the raised runs and platforms.
    const g=r.side,start=r.d0+r.turn,outer=r.inner+r.width+r.gap,top=bottom+design.landingHeight+1,t=.03;
    const line=(s0:number,s1:number,d0:number,d1:number)=>out.push({polygon:rect(Math.min(g*s0,g*s1)-t,Math.max(g*s0,g*s1)+t,d0-t,d1+t),bottom,top});
    line(outer+r.width/2,outer+r.width/2,r.d0,r.outerEnd);
    line(r.inner+r.width/2+r.gap/2,r.inner+r.width/2+r.gap/2,start,r.innerEnd);
    line(design.width/2,r.inner+r.width/2+r.gap/2,r.innerEnd,r.innerEnd);
  }
  const c=design.canopy;
  if(c?.posts){const off=c.offset??0,y=c.height??design.landingHeight+2.5,w=(c.postWidth??.26)/2;for(const side of c.postSides??[-1,1]){const s=off+side*(c.width/2-.45),d=c.postDepth??c.depth-.45;out.push({polygon:rect(s-w,s+w,d-w,d+w),bottom,top:bottom+y});}}
  return out;
}

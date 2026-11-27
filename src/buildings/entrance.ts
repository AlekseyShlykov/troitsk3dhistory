import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import earcut from 'earcut';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Batches } from '../environment/batch';
import { terrainHeight } from '../world/math';
import type { Building, Entrance, EntranceDesign, Year } from '../world/types';

export const entranceDesign=(b:Building,entry?:Entrance):EntranceDesign=>entry?.design??b.entranceDesign?.value??{kind:'generic',observedFrom:2025,width:2.05,depth:.35,doorWidth:1.35,landingHeight:b.entrances?.value.length ? .36 : 0,landingDepth:.55,steps:2,tread:.275};

/** Coordinates are along the facade (s) and outward from it (d). */
export function entryRise(design:EntranceDesign,s:number,d:number):number|null {
  const h=design.landingHeight,run=design.steps*design.tread;
  if(Math.abs(s)<=design.width/2&&d>=0&&d<=design.landingDepth+run) {
    return d<=design.landingDepth?h:Math.ceil((run-(d-design.landingDepth))/design.tread)*h/Math.max(1,design.steps);
  }
  if(design.kind==='tower-ramp'||design.kind==='tower-brick') {
    s*=design.rampSide??1;
    if(s>=2&&s<=8&&d>=1.05&&d<=2.15)return h*(1-(s-2)/12);
    if(s>=2&&s<=8&&d>=2.25&&d<=3.35)return h*(s-2)/12;
    if(s>=8&&s<=9.1&&d>=1.05&&d<=3.35)return h/2;
    if(s>=design.width/2&&s<2&&d>=.2&&d<=2.15)return h;
  }
  return null;
}

export function entranceSurface(b:Building,entry:Entrance,x:number,z:number):number|null {
  const dx=x-entry.position[0],dz=z-entry.position[1],[nx,nz]=entry.normal;
  const rise=entryRise(entranceDesign(b,entry),dx*nz-dz*nx,dx*nx+dz*nz);
  return rise===null?null:terrainHeight(...entry.position)+rise;
}

export function renderEntrance(scene:Scene,b:Building,entry:Entrance,year:Year,batch:Batches,m:Record<string,StandardMaterial>) {
  const style=entranceDesign(b,entry),[nx,nz]=entry.normal,[x,z]=entry.position,ground=terrainHeight(x,z),yaw=Math.atan2(nx,nz);
  const at=(s:number,y:number,d:number)=>new Vector3(x+nz*s+nx*d,ground+y,z-nx*s+nz*d);
  const box=(key:string,mat:StandardMaterial,s:number,y:number,d:number,w:number,h:number,depth:number)=>batch.add(key+'-'+mat.name,'box',mat,at(s,y,d),new Vector3(w,h,depth),yaw);
  const beam=(key:string,mat:StandardMaterial,a:Vector3,b:Vector3,w=.045,h=.045)=>{
    const delta=b.subtract(a),length=Math.hypot(delta.x,delta.z);
    batch.add(key+'-'+mat.name,'box',mat,a.add(b).scale(.5),new Vector3(w,h,delta.length()),Math.atan2(delta.x,delta.z),-Math.atan2(delta.y,length));
  };
  const modern=year>=style.observedFrom,doorMat=modern?m.entryGray:m.door,wall=style.kind==='tower-brick'?m.entryBrick:m.entryWall,landing=style.landingHeight;
  const tower=style.kind.startsWith('tower'),brick=style.kind==='tower-brick',depth=style.depth;
  // Real panel entrances are shallow enclosed vestibules with two unequal
  // metal leaves, a narrow glazed strip and a low concrete threshold.
  const total=style.width,doorWidth=style.doorWidth,doorHeight=2.25;
  box('entry-fronts',wall,0,landing+1.2,depth,total,2.4,.12);
  for(const side of [-1,1])box('entry-sidewalls',tower?m.plinth:wall,side*(total/2-.09),landing+1.2,depth/2,.18,2.4,depth);
  box('entry-door-leaves',doorMat,0,landing+doorHeight/2,depth+.075,doorWidth,doorHeight,.06);
  if(tower) {
    if(!brick)box('entry-tower-glass',m.balconyGlass,0,landing+1.32,depth+.115,doorWidth-.13,1.55,.035);
    else box('entry-rear-transom',m.balconyGlass,0,landing+2.4,depth+.115,total-.35,.3,.035);
    for(const side of [-1,0,1])box('entry-door-frames',wall,side*doorWidth/2,landing+1.12,depth+.145,.045,2.25,.045);
    box('entry-door-transoms',wall,0,landing+1.95,depth+.145,doorWidth,.055,.045);
  } else {
    box('entry-door-joints',m.metal,doorWidth*.12,landing+1.12,depth+.115,.028,2.24,.025);
    box('entry-door-slots',m.carGlass,doorWidth*.12-.17,landing+1.35,depth+.119,.17,.84,.018);
    box('entry-door-handles',m.metal,doorWidth*.12-.32,landing+1.08,depth+.16,.035,.33,.06);
    box('entry-intercoms',m.metal,-doorWidth/2-.13,landing+1.38,depth+.1,.11,.22,.05);
  }
  const civic=style.civicCanopy,canopyDepth=civic?5.4:tower?style.landingDepth+.55:depth+.65,canopyWidth=civic?6.5:total+(tower?1.05:.5),canopyY=landing+2.5;
  box('entry-canopy-slabs',wall,0,canopyY,canopyDepth/2,canopyWidth,civic?.42:.14,canopyDepth);
  box('entry-canopy-fascia',m.roof,0,canopyY+.03,canopyDepth-.03,canopyWidth,.08,.07);
  if(civic) {
    box('entry-civic-pylon',m.entryWall,total/2+.9,3.25,2.25,1.1,6.5,.5);
    box('entry-civic-relief',m.metal,total/2+.9,5.7,2.55,.65,.8,.1);
    box('entry-civic-support',m.metal,-total/2-.3,canopyY/2,3.7,.12,canopyY,.12);
  } else if(tower&&!brick)for(const side of [-1,1])box('entry-canopy-posts',m.metal,side*(canopyWidth/2-.25),landing+1.2,canopyDepth-.22,.1,2.4,.1);
  if(landing>0) {
    box('entry-landings',m.trim,0,landing/2,style.landingDepth/2,total,landing,style.landingDepth);
    for(let i=0;i<style.steps;i++) {
      const rise=landing*(style.steps-i)/style.steps,d=style.landingDepth+(i+.5)*style.tread;
      box('entry-stair-treads',m.trim,0,rise/2,d,total,rise,style.tread);
      if(civic)for(const side of [-1,1])box('entry-brick-stair-cheeks',m.entryBrick,side*(total/2+.15),rise/2,d,.3,rise,style.tread);
    }
  }
  if(tower)for(const side of [-1,1]) {
    const s=side*(total/2-.08),end=style.landingDepth+style.steps*style.tread;
    beam('entry-stair-handrails',m.metal,at(s,landing+.92,style.landingDepth-.3),at(s,.92,end));
    for(let i=0;i<=style.steps;i+=2) {
      const d=style.landingDepth+i*style.tread,h=landing*(1-i/style.steps);
      box('entry-railing-posts',m.metal,s,h+.46,d,.045,.92,.045);
    }
  }
  if(style.kind==='tower-ramp'||brick) {
    // Two parallel runs and a return landing, as visible at house 12.
    const sign=style.rampSide??1,point=(s:number,y:number,d:number)=>at(s*sign,y,d);
    for(const [d,h0,h1] of [[1.6,landing,landing/2],[2.8,0,landing/2]]) {
      beam('entry-ramp-decks',m.metal,point(2,h0-.05,d),point(8,h1-.05,d),1.1,.1);
      for(const side of [-1,1]) {
        beam('entry-ramp-handrails',m.metal,point(2,h0+.9,d+side*.54),point(8,h1+.9,d+side*.54));
        for(let i=0;i<=6;i+=2)box('entry-ramp-posts',m.metal,(2+i)*sign,h0+(h1-h0)*i/6+.45,d+side*.54,.04,.9,.04);
      }
    }
    box('entry-ramp-turn',m.metal,8.55*sign,landing/2-.05,2.2,1.1,.1,2.3);
    box('entry-ramp-link',m.metal,1.8*sign,landing-.05,1.175,.45,.1,1.95);
  }
  if(brick) {
    // The rear porch has a distinctive round opening in its brick wing wall.
    // Original mesh, with a real hole rather than a dark painted circle.
    const radius=.66,cy=1.7,cd=1.4,side=total/2+.12,segments=32;
    const ring=Array.from({length:segments},(_,i)=>[cd+Math.cos(i*Math.PI*2/segments)*radius,cy+Math.sin(i*Math.PI*2/segments)*radius]);
    const outline=[[0,0],[2.9,0],[2.9,3.0],[0,3.0],...(style.roundOpening?ring:[])];
    const positions=outline.flatMap(([d,y])=>at(side,y,d).asArray()),indices=earcut(outline.flat(),style.roundOpening?[4]:undefined),normals:number[]=[];
    const mesh=new Mesh('round-porch-wall-'+b.id+'-'+entry.side,scene),vd=new VertexData();
    VertexData.ComputeNormals(positions,indices,normals);vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=outline.flatMap(([d,y])=>[d,y]);vd.applyToMesh(mesh);
    mesh.material=m.entryBrick;m.entryBrick.backFaceCulling=false;mesh.isPickable=false;mesh.receiveShadows=true;batch.meshes.push(mesh);
    for(let i=0;style.roundOpening&&i<segments;i++) {
      const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
      beam('entry-round-white-trim',m.entryWall,at(side+.015,cy+Math.sin(a)*(radius+.045),cd+Math.cos(a)*(radius+.045)),at(side+.015,cy+Math.sin(b)*(radius+.045),cd+Math.cos(b)*(radius+.045)),.13,.10);
    }
  }
  // A small approach apron, never a newly invented historical network path.
  box('entry-aprons',m.sidewalk,0,.025,style.landingDepth+style.steps*style.tread+.6,total+.65,.05,1.2);
  return ground+landing;
}

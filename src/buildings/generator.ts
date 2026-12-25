import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import earcut from 'earcut';
import { center, hash, seeded, terrainHeight,outwardNormal,originalTerrainHeight } from '../world/math';
import { Batches } from '../environment/batch';
import type { StillGeometry } from './still-geometry';
import { color, material, named, paint, sharedWall, wallMaterial, panelWindowMaterial } from '../environment/materials';
import type { Building, Point, Year } from '../world/types';
import { rankShift, windowRank } from './window-ranks';
import { buildingProfile,buildingDatum } from './profile';
import { renderEntrance } from './entrance';
import {civicDetails} from './civic';
import {towerDetailAt,towerDetails} from './tower';
import {panelDetails} from './panel';
import {passageCut,passageOf,renderPassage} from './passage';

/** Two triangles of a wall quad (a-low, b-low, b-high, a-high) whose normals face
 * the street for either winding of the footprint. */
export function wallQuad(points:Point[]){
  const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  return area>0?(k:number)=>[k,k+1,k+2,k,k+2,k+3]:(k:number)=>[k,k+2,k+1,k,k+3,k+2];
}

export function footprintMesh(scene:Scene,b:Building,wall:StandardMaterial|(()=>StandardMaterial),roofMat:StandardMaterial,height=b.height.value,blankEdges:number[]=[],year:Year=2025,shared?:{panes:()=>StandardMaterial;still:StillGeometry}) {
  const facade=()=>typeof wall==='function'?wall():wall;
  const points=b.footprint,face4=wallQuad(points);
  // A coarse DEM's highest corner is not a surveyed finished-floor level. Local
  // cuts beside a building lower only its exposed foundation, never its floors.
  const {base,bottom}=buildingDatum(b);
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[],extra:Mesh[]=[];
  const profile=buildingProfile(b),factor=height/profile.bodyHeight;
  const levels=[bottom-base,...profile.levels.map(y=>y*factor),height];
  const vLevels=[(bottom-base-profile.levels[0])/(profile.levels[1]-profile.levels[0])/4,0,...profile.levels.slice(1).map((_,i)=>(i+1)/4),b.floors.value/4+.001];
  const house=hash(b.id),finishGroups=new Map<StandardMaterial,{p:number[];i:number[];uv:number[]}>(),finishMaterials=new Map<string,StandardMaterial>();
  const panelActive=year>=(b.panelDetail?.value.from??Infinity);
  const panelPane=panelActive?(scene.getMaterialByName('panel-window-pane') as StandardMaterial|null??panelWindowMaterial(scene)):undefined;
  // Observed ground-floor openings replace the atlas row on those edges only.
  const tower=towerDetailAt(b,year),plainGround=new Set([...(tower?.groundFloors??[]).map(g=>g.edge),...(tower?.plinths??[]).map(p=>p.edge),...(b.siteModel?points.map((_,i)=>i):[])]);
  const finishMaterial=(finish:string,tint:string)=>{const key=finish+tint;if(!finishMaterials.has(key))finishMaterials.set(key,scene.getMaterialByName('wall-'+finish+'-'+tint) as StandardMaterial|null??wallMaterial(scene,finish,tint));return finishMaterials.get(key)!;};
  for(let i=0;i<points.length;i++) {
    const a=points[i],p=points[(i+1)%points.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);
    const windowLayout=b.facadeWindows?.value.find(f=>year>=f.from&&f.edge===i);
    const finish=b.wallFinishes?.value.find(f=>year>=f.from&&f.edges.includes(i))??(windowLayout||b.civic?{finish:panelActive?'panel-concrete':b.civic&&b.facade.value==='brick'?'brick':'paint',color:b.appearance?.value.facadeColor??'#deded5',brickBase:undefined,brickLower:undefined,baseColor:undefined,windowColumns:[],windowWidth:undefined,windowHeight:undefined}:undefined);
    if(finish){
      const surface=finishMaterial(finish.finish,finish.color),brick=finish.brickBase?finishMaterial('brick',finish.baseColor??'#b36d48'):undefined;
      const groups=finishGroups;
      // A through-passage leaves the finished wall open below its ceiling.
      const cut=passageCut(b,i),passageTop=passageOf(b)?.height??0;
      const quad=(material:StandardMaterial,y0:number,y1:number,t0:number,t1:number)=>{
        if(!groups.has(material))groups.set(material,{p:[],i:[],uv:[]});const g=groups.get(material)!,start=g.p.length/3;
        const q0=[a[0]+(p[0]-a[0])*t0,a[1]+(p[1]-a[1])*t0],q1=[a[0]+(p[0]-a[0])*t1,a[1]+(p[1]-a[1])*t1];
        g.p.push(q0[0],base+y0,q0[1],q1[0],base+y0,q1[1],q1[0],base+y1,q1[1],q0[0],base+y1,q0[1]);g.i.push(...face4(start));
        g.uv.push(t0*len/2.7,y0/2.7,t1*len/2.7,y0/2.7,t1*len/2.7,y1/2.7,t0*len/2.7,y1/2.7);
      };
      const face=(material:StandardMaterial,y0:number,y1:number)=>{
        if(!cut||y0>=passageTop){quad(material,y0,y1,0,1);return;}
        const top=Math.min(y1,passageTop);quad(material,y0,top,0,cut[0]);quad(material,y0,top,cut[1],1);
        if(y1>passageTop)quad(material,passageTop,y1,0,1);
      };
      if(brick&&finish.brickLower){face(finishMaterial('brick','#c98559'),bottom-base,finish.brickLower);face(brick,finish.brickLower,finish.brickBase!);face(surface,finish.brickBase!,height);}
      else if(brick){face(brick,bottom-base,finish.brickBase!);face(surface,finish.brickBase!,height);}else face(surface,bottom-base,height);
      const [nx,nz]=outwardNormal(points,i);
      const columns=windowLayout?.columns??(finish.windowColumns??[]).map(fraction=>({fraction,width:finish.windowWidth??1.4,height:finish.windowHeight??1.55,offsets:[.65],skipGroundLow:false}));
      let index=i*1024;
      for(const column of columns)for(let floor=0;floor<b.floors.value;floor++)for(const offset of column.offsets){
        if(column.skipGroundLow&&floor===0&&offset<1)continue;
        const fraction=column.fraction,y0=profile.levels[floor]*factor+offset,y1=Math.min(y0+column.height,profile.levels[floor+1]*factor-.12),half=column.width/2/len;
        if(cut&&y0<passageTop&&fraction+half>cut[0]&&fraction-half<cut[1])continue;
        // Only the frame and the glass of the atlas show here, never the paint of the wall.
        const pane=panelPane??shared?.panes()??facade();
        if(!groups.has(pane))groups.set(pane,{p:[],i:[],uv:[]});const g=groups.get(pane)!,start=g.p.length/3;
        for(const [f,y] of [[fraction-half,y0],[fraction+half,y0],[fraction+half,y1],[fraction-half,y1]])g.p.push(a[0]+(p[0]-a[0])*f+nx*.018,base+y,a[1]+(p[1]-a[1])*f+nz*.018);
        g.i.push(...face4(start));
        // Sixteen windows share the atlas, each with its own curtains and its own bedtime.
        const rank=windowRank(house,index++),room=panelActive?rankShift(rank):rank%4/4,storey=panelActive?0:(rank>>2)%4/4;
        for(const [u,v] of panelActive?[[0,0],[1,0],[1,1],[0,1]]:[[26/512,29/512],[105/512,29/512],[105/512,104/512],[26/512,104/512]])g.uv.push(u+room,v+storey);
      }
      continue;
    }
    const bayWidth=b.architecture?.value.bayWidth??3;
    const cut=passageCut(b,i),passageTop=passageOf(b)?.height??0;
    for(let floor=0;floor<levels.length-1;floor++) {
      // Below-grade foundations and roof slabs must never repeat residential
      // windows, which would falsely add storeys on sloping terrain.
      const plain=floor===0||floor===levels.length-2||blankEdges.includes(i)||(floor===1&&plainGround.has(i)),v0=plain ? .01 : vLevels[floor],v1=plain ? .01 : vLevels[floor+1];
      const bays=Math.max(1,Math.round(len/bayWidth));
      // A through-passage leaves its ground-storey rows open on the cut edges.
      const spans:[number,number][]=cut&&levels[floor+1]<=passageTop+.05?[[0,cut[0]],[cut[1],1]]:[[0,1]];
      for(const [t0,t1] of spans){
        if(t1-t0<1e-4)continue;
        const q0=[a[0]+(p[0]-a[0])*t0,a[1]+(p[1]-a[1])*t0],q1=[a[0]+(p[0]-a[0])*t1,a[1]+(p[1]-a[1])*t1],start=positions.length/3;
        positions.push(q0[0],base+levels[floor],q0[1],q1[0],base+levels[floor],q1[1],q1[0],base+levels[floor+1],q1[1],q0[0],base+levels[floor+1],q0[1]);
        uvs.push(bays/4*t0,v0,bays/4*t1,v0,bays/4*t1,v1,bays/4*t0,v1);
        indices.push(...face4(start));
      }
    }
  }
  for(const [material,g] of finishGroups){const mesh=new Mesh(b.id+'-wall-'+material.name,scene),vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(g.p,g.i,normals);vd.positions=g.p;vd.indices=g.i;vd.normals=normals;vd.uvs=g.uv;vd.applyToMesh(mesh);mesh.material=material;material.backFaceCulling=false;mesh.metadata={buildingId:b.id};mesh.receiveShadows=!(panelActive&&material===panelPane);mesh.freezeWorldMatrix();extra.push(mesh);}
  const mesh=new Mesh(b.id,scene);
  // When every edge has its own finish, extra contains the actual facade.
  // Preserve the address anchor without uploading an empty position buffer.
  if(positions.length){
    const vd=new VertexData(),normals:number[]=[];
    VertexData.ComputeNormals(positions,indices,normals);
    vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
  }
  // The four-floor atlas is a large texture: paint it only for walls that show it.
  const mat=positions.length?facade():roofMat;
  mat.backFaceCulling=false;mesh.material=mat;mesh.receiveShadows=true;
  mesh.metadata={buildingId:b.id};mesh.freezeWorldMatrix();
  const top={p:points.flatMap(p=>[p[0],base+height,p[1]]),n:points.flatMap(()=>[0,1,0]),uv:points.flatMap(p=>[p[0]/20,p[1]/20]),i:earcut(points.flat())};
  roofMat.backFaceCulling=false;
  if(shared){shared.still.add('house-roofs',roofMat,top,true);return {meshes:[mesh,...extra],walls:[mesh,...extra],base,height};}
  const roof=new Mesh(b.id+'-roof',scene),rvd=new VertexData();
  rvd.positions=top.p;rvd.indices=top.i;rvd.normals=top.n;rvd.uvs=top.uv;rvd.applyToMesh(roof);
  roof.material=roofMat;roof.isPickable=false;roof.receiveShadows=true;roof.freezeWorldMatrix();
  return {meshes:[mesh,roof,...extra],walls:[mesh,...extra],base,height};
}

export function details(scene:Scene,b:Building,base:number,height:number,batches:Batches,mats:Record<string,StandardMaterial>,year:Year,meshes:Mesh[],adaptedShell=false) {
  if(b.civic){civicDetails(scene,b,base,height,year,batches,mats,meshes);renderPassage(b,base,batches,mats);for(const entry of b.entrances?.value??[])if(year>=b.civic.value.from)renderEntrance(scene,b,entry,year,batches,mats);return;}
  if(b.lowRise){lowRiseDetails(scene,b,base,height,batches,mats,meshes,year);return;}
  if(b.background||b.kind==='church'||b.floors.value<2)return;
  const random=seeded(hash(b.id)),points=b.footprint,c=center(points);
  const appearance=b.appearance&&year>=b.appearance.value.from?b.appearance.value:undefined;
  const plinth=appearance?.plinthColor?sharedWall(scene,'paint',appearance.plinthColor):mats.plinth;
  const profile=buildingProfile(b);
  const eligible=points.map((a,i)=>({a,b:points[(i+1)%points.length],index:i})).filter(({a,b})=>Math.hypot(a[0]-b[0],a[1]-b[1])>10);
  const tower=towerDetailAt(b,year);
  for(const {a,b:p,index} of adaptedShell?[]:eligible) {
    const length=Math.hypot(p[0]-a[0],p[1]-a[1]),dx=(p[0]-a[0])/length,dz=(p[1]-a[1])/length;
    const [nx,nz]=outwardNormal(points,index);
    const yaw=Math.atan2(dx,dz)+Math.PI/2;
    // Slender parapets and plinths follow the actual footprint edge.
    // An authored site model supplies its own ground storey; keep only the parapet.
    for(const [y,h,depth,mat] of ([[height,.24,.28,mats.trim],[(appearance?.plinthHeight??.8)/2,appearance?.plinthHeight??.8,.08,plinth]] as const).slice(0,b.siteModel?1:2)) {
      batches.add('building-'+mat.name,'box',mat,new Vector3((a[0]+p[0])/2+nx*.06,base+y,(a[1]+p[1])/2+nz*.06),new Vector3(length,h,depth),yaw);
    }
    if(appearance?.blankEdges?.includes(index)) {
      for(const level of profile.levels.slice(1))batches.add('blank-gable-panel-joints','box',mats.plinth,new Vector3((a[0]+p[0])/2+nx*.012,base+level,(a[1]+p[1])/2+nz*.012),new Vector3(length,.022,.026),yaw);
      continue;
    }
    if(length<13||b.eraModel&&b.siteModel?.value.basis==='authored-entrances')continue;
    if(tower?.loggias?.edges.includes(index)||year>=(b.panelDetail?.value.from??Infinity)&&b.panelDetail!.value.facades.some(f=>f.edge===index))continue;
    if(appearance&&!appearance.balconyEdges.includes(index))continue;
    // Towers have full-width loggia bands. Their silhouette must differ from
    // the shorter blocks' separate projecting balconies.
    if(appearance?.bands) {
      for(let floor=1;floor<b.floors.value;floor++) {
        const y=base+profile.levels[floor]+.12,x=(a[0]+p[0])/2+nx*.18,z=(a[1]+p[1])/2+nz*.18;
        batches.add('loggia-bands','box',mats.trim,new Vector3(x,y,z),new Vector3(length,.16,.55),yaw);
        batches.add('loggia-panels','box',mats.rail,new Vector3(x+nx*.16,y+.48,z+nz*.16),new Vector3(length-.2,.85,.09),yaw);
        batches.add('loggia-glazing','box',mats.balconyGlass,new Vector3(x,y+1.6,z),new Vector3(length-.4,1.3,.06),yaw);
        for(let d=.7;d<length;d+=2.8)batches.add('loggia-frames','box',mats.trim,new Vector3(a[0]+dx*d+nx*.24,y+1.05,a[1]+dz*d+nz*.24),new Vector3(.055,2.1,.08),yaw);
      }
      continue;
    }
    const bays=Math.floor(length/(b.architecture?.value.bayWidth??3.1)),every=appearance?.balconyEvery??b.architecture?.value.balconyEvery??3;
    const sections=b.stairwells?.value??b.entrances?.value.length??3;
    const observedColumns=appearance?.balconyColumns?.find(c=>c.edge===index);
    const columns=observedColumns?.fractions??(appearance?.pairedBalconies?Array.from({length:sections},(_,i)=>[(i+.4)/sections,(i+.6)/sections]).flat()
      :Array.from({length:Math.max(0,bays-1)},(_,i)=>i+1).filter(col=>every!==0&&col%every===1%every&&(appearance||random()>=.18)).map(col=>(col+.5)/bays));
    for(const fraction of columns) {
      const balconyDepth=appearance?.balconyDepth??b.architecture?.value.balconyDepth??.9,bw=observedColumns?.width??appearance?.balconyWidth??2.15;
      const x=a[0]+dx*fraction*length+nx*balconyDepth/2,z=a[1]+dz*fraction*length+nz*balconyDepth/2;
      for(let floor=1;floor<b.floors.value;floor++) {
        const y=base+profile.levels[floor]+.12;
        batches.add('balcony-slabs','box',mats.trim,new Vector3(x,y,z),new Vector3(bw,.12,balconyDepth),yaw);
        const glazed=year>1985&&random()<(appearance?.glazedShare??(year===2005?.45:.75));
        const edge=balconyDepth/2-.03;
        batches.add(glazed?'balcony-glazed':'balcony-rails','box',glazed?mats.balconyGlass:mats.rail,new Vector3(x+nx*edge,y+(glazed?.85:.48),z+nz*edge),new Vector3(bw-.1,glazed?1.58:.88,.08),yaw);
        for(const side of [-1,1])batches.add('balcony-cheeks','box',mats.trim,new Vector3(x+dx*side*(bw/2-.05),y+.48,z+dz*side*(bw/2-.05)),new Vector3(.1,.85,balconyDepth),yaw);
        if(glazed)batches.add('balcony-mullions','box',mats.trim,new Vector3(x+nx*(edge+.06),y+.85,z+nz*(edge+.06)),new Vector3(.055,1.65,.07),yaw);
      }
    }
  }
  panelDetails(b,base,batches,mats,year,adaptedShell);
  renderPassage(b,base,batches,mats);
  // Context buildings retain a procedural fallback. Address overrides select
  // observed facade sides and distinct panel/tower entrance assemblies.
  const edge=eligible.sort((x,y)=>Math.hypot(y.a[0]-y.b[0],y.a[1]-y.b[1])-Math.hypot(x.a[0]-x.b[0],x.a[1]-x.b[1]))[0];
  if(!edge)return;
  const fallback:Point=[(edge.a[0]+edge.b[0])/2,(edge.a[1]+edge.b[1])/2];
  const [nx,nz]=outwardNormal(points,edge.index);
  const entrances=b.entrances?.value??[{position:fallback,normal:[nx,nz] as Point,label:''}];
  for(const [number,entry] of entrances.entries()) {
    const mid=entry.position,[nx,nz]=entry.normal,doorY=renderEntrance(scene,b,entry,year,batches,mats);
    if((b.address.startsWith('Солнечная')||b.address.startsWith('Октябрьский'))&&!(year>=(entry.design?.observedFrom??0)&&entry.design?.canopy?.sign)&&!entry.noPlate) {
    const sign=MeshBuilder.CreatePlane('address-'+b.id+'-'+number,{width:2.7,height:.46,sideOrientation:Mesh.DOUBLESIDE},scene);
    const plate='address-plate-'+b.id+'-'+number;
    sign.material=named(scene,plate,()=>{
    const tex=new DynamicTexture('address-text-'+b.id+'-'+number,{width:512,height:96},scene,false),ctx=tex.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle=year===1985?'#234b61':'#28525c';ctx.fillRect(0,0,512,96);ctx.fillStyle='#f0ede3';ctx.textAlign='center';ctx.font='30px sans-serif';
    ctx.font='26px sans-serif';ctx.fillText((b.address.startsWith('Октябрьский')?'ОКТЯБРЬСКИЙ ':'СОЛНЕЧНАЯ ')+(b.tags['addr:housenumber']??'')+(entry.label?' · '+entry.label:''),256,59);tex.update();
    const mat=material(scene,plate,'#ffffff');mat.diffuseTexture=tex;mat.emissiveColor=color('#333333');return mat;
    });
    sign.position.set(mid[0]+nx*.24,doorY+3.1,mid[1]+nz*.24);sign.rotation.y=Math.atan2(nx,nz)+Math.PI;
    sign.isPickable=false;meshes.push(sign);
  }
  }
  if(!adaptedShell)towerDetails(scene,b,base,height,batches,mats,year,meshes);
  if(!adaptedShell&&!tower?.roofRoom&&(appearance?.roofRooms||profile.technicalHeight>0)) {
    // Lift overruns follow the reported entrance sections; dimensions inferred.
    for(const entry of b.stairwells?.value===1?entrances.slice(0,1):entrances) {
      const [nx,nz]=entry.normal,x=entry.position[0]-nx*4,z=entry.position[1]-nz*4,yaw=Math.atan2(nx,nz);
      const h=profile.technicalHeight||1.8;
      batches.add('lift-overruns','box',mats.plinth,new Vector3(x,base+height+h/2-.08,z),new Vector3(3.7,h-.16,3.6),yaw);
      batches.add('lift-overrun-caps','box',mats.roof,new Vector3(x,base+height+h-.08,z),new Vector3(4.1,.16,4),yaw);
    }
  }
}

function lowRiseDetails(scene:Scene,b:Building,base:number,height:number,batch:Batches,m:Record<string,StandardMaterial>,meshes:Mesh[],year:Year) {
  const spec=b.lowRise!.value,points=b.footprint,c=center(points),a=points[0],p=points[1],length=Math.hypot(p[0]-a[0],p[1]-a[1]),yaw=Math.atan2(p[0]-a[0],p[1]-a[1])+Math.PI/2;
  if(spec.kind==='utility'&&b.eraModel)return;
  const roof=paint(scene,'low-roof-'+b.id,spec.roofColor);
  if(spec.kind==='shop'&&year>=(spec.observedFrom??2025)) {
    // Low commercial volumes replace the erroneous five-storey fallback.
    const pizza=spec.shopStyle==='pizza';
    if(pizza){
      const expanded=points.map(p=>[c[0]+(p[0]-c[0])*1.06,c[1]+(p[1]-c[1])*1.06]);
      const r=new Mesh('shop-hipped-roof-'+b.id,scene),v=new VertexData(),pos=expanded.flatMap(p=>[p[0],base+height,p[1]]),idx:number[]=[];
      pos.push(c[0],base+height+spec.roofHeight,c[1]);for(let i=0;i<points.length;i++)idx.push(i,(i+1)%points.length,points.length);
      const normals:number[]=[];VertexData.ComputeNormals(pos,idx,normals);v.positions=pos;v.indices=idx;v.normals=normals;v.uvs=[...expanded.flatMap(p=>[p[0]/2,p[1]/2]),0,0];v.applyToMesh(r);r.material=roof;roof.backFaceCulling=false;r.isPickable=false;meshes.push(r);
    }
    for(let i=0;i<points.length;i++){
      const a=points[i],p=points[(i+1)%points.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]),yaw=Math.atan2(p[0]-a[0],p[1]-a[1])+Math.PI/2;
      const [nx,nz]=outwardNormal(points,i);
      const at=(f:number,y:number,d=.08)=>new Vector3(a[0]+(p[0]-a[0])*f+nx*d,base+y,a[1]+(p[1]-a[1])*f+nz*d);
      batch.add('shop-roof-fascia','box',pizza?roof:m.entryGray,at(.5,height-.05),new Vector3(len+.2,.28,.35),yaw);
      if(i!==(spec.doorEdge??0)&&i!==((spec.doorEdge??0)+1)%points.length)continue;
      for(let j=0;j<Math.max(2,Math.floor(len/2));j++){const f=(j+.5)/Math.max(2,Math.floor(len/2));batch.add('shop-glazing','box',m.balconyGlass,at(f,1.65),new Vector3(1.45,1.35,.07),yaw);batch.add('shop-window-sills','box',m.entryWall,at(f,.97,.14),new Vector3(1.6,.08,.2),yaw);}
      if(pizza)for(let d=.4;d<len;d+=.8){const f=d/len;for(const y of [.25,height-.3])batch.add('shop-red-checkers','box',m.playRed,at(f,y),new Vector3(.4,.4,.09),yaw);}
      if(i===(spec.doorEdge??0)){
        batch.add('shop-doors','box',m.entryGray,at(.5,1.2),new Vector3(1.25,2.4,.13),yaw);
        batch.add('shop-door-glass','box',m.balconyGlass,at(.5,1.5,.16),new Vector3(.9,1.55,.05),yaw);
        for(let step=0;step<3;step++)batch.add('shop-steps','box',m.trim,at(.5,(3-step)*.075,.35+step*.3),new Vector3(1.8,(3-step)*.15,.3),yaw);
        if(pizza){const arch=MeshBuilder.CreateCylinder('shop-arched-gable',{height:.14,diameter:3.1,tessellation:24},scene);arch.rotation.x=Math.PI/2;arch.rotation.y=Math.atan2(nx,nz);arch.position=at(.5,height-.1,.15);arch.material=m.entryWall;arch.isPickable=false;meshes.push(arch);}
      }
    }
  }else if(spec.kind==='pavilion') {
    // Four sloped roof planes, original geometry inferred from licensed photos.
    const expanded=points.map(p=>[c[0]+(p[0]-c[0])*1.12,c[1]+(p[1]-c[1])*1.08]);
    const r=new Mesh('hipped-roof-'+b.id,scene),vd=new VertexData(),positions=expanded.flatMap(p=>[p[0],base+height,p[1]]),indices:number[]=[];
    positions.push(c[0],base+height+spec.roofHeight,c[1]);
    for(let i=0;i<points.length;i++)indices.push(i,(i+1)%points.length,points.length);
    const normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.applyToMesh(r);roof.backFaceCulling=false;r.material=roof;r.isPickable=false;r.receiveShadows=true;meshes.push(r);
    for(let i=0;i<points.length;i++) {
      const a=points[i],p=points[(i+1)%points.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);
      const [nx,nz]=outwardNormal(points,i);
      const y=Math.atan2(p[0]-a[0],p[1]-a[1])+Math.PI/2;
      if(nx<-.5)for(const f of [.23,.55,.83])batch.add('pavilion-shopfront','box',m.balconyGlass,new Vector3(a[0]+(p[0]-a[0])*f+nx*.03,base+1.45,a[1]+(p[1]-a[1])*f+nz*.03),new Vector3(f===.55?1.1:1.5,f===.55?2.4:1.3,.06),y);
    }
  } else if(spec.kind==='garage') {
    const lengths=points.map((a,i)=>Math.hypot(points[(i+1)%points.length][0]-a[0],points[(i+1)%points.length][1]-a[1]));
    const longest=Math.max(...lengths);
    for(let i=0;i<points.length;i++){
      if(lengths[i]<longest*.7)continue;
      const a=points[i],end=points[(i+1)%points.length],dx=end[0]-a[0],dz=end[1]-a[1];
      const n=Math.max(1,Math.round(lengths[i]/3.2)),yaw=Math.atan2(dx,dz)+Math.PI/2;
      const [nx,nz]=outwardNormal(points,i);
      const at=(t:number,d:number,h:number)=>new Vector3(a[0]+dx*t+nx*d,base+h,a[1]+dz*t+nz*d);
      if(spec.pairedDoors)batch.add('garage-coping','box',m.metal,at(.5,.12,height),new Vector3(lengths[i],.14,.32),yaw);
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,variant=spec.pairedDoors?(j*7+i+b.osmId)%11:0;
        const door=variant===1?m.entryBrick:variant===2?m.metal:variant>=7?m.entryWall:m.entryGray;
        batch.add('garage-row-doors-'+door.name,'box',door,at(f,0,1.15),new Vector3(lengths[i]/n-.18,2.15,.09),yaw);
        if(!spec.pairedDoors)continue;
        batch.add('garage-seam','box',m.metal,at(f,.058,1.15),new Vector3(.033,2.15,.036),yaw);
        batch.add('garage-bolt','box',m.metal,at(f,.086,1.04),new Vector3(.26,.06,.045),yaw);
      }
    }
  } else if(spec.kind==='ventilation') {
    batch.add('ventilation-cap','box',roof,new Vector3(...[c[0],base+height,c[1]]),new Vector3(length+.3,.12,5.8),yaw);
    for(const side of [-1,1]) {
      const x=c[0]+side*.9;
      const pipe=MeshBuilder.CreateTube('green-vent-cowl-'+side,{path:[new Vector3(x,base+height,c[1]),new Vector3(x,base+height+.8,c[1]),new Vector3(x,base+height+1.2,c[1]+.3),new Vector3(x,base+height+1.35,c[1]+.8)],radius:.28,tessellation:10,cap:Mesh.CAP_START},scene);
      pipe.material=roof;pipe.isPickable=false;meshes.push(pipe);
    }
  } else {
    const observed=spec.observedFrom!==undefined&&year>=spec.observedFrom;
    if(observed&&spec.roofForm) {
      const p=points,positions=p.flatMap(v=>[v[0],base+height,v[1]]),indices:number[]=[];
      if(spec.roofForm==='gable') {
        positions.push((p[0][0]+p[1][0])/2,base+height+spec.roofHeight,(p[0][1]+p[1][1])/2,(p[2][0]+p[3][0])/2,base+height+spec.roofHeight,(p[2][1]+p[3][1])/2);
        indices.push(0,3,4,3,5,4,4,5,1,5,2,1,0,4,1,3,2,5);
      } else {positions[1]+=spec.roofHeight;positions[4]+=spec.roofHeight;indices.push(0,2,1,0,3,2);}
      const mesh=new Mesh('observed-utility-roof-'+b.id,scene),v=new VertexData(),n:number[]=[];VertexData.ComputeNormals(positions,indices,n);v.positions=positions;v.indices=indices;v.normals=n;v.applyToMesh(mesh);mesh.material=roof;roof.backFaceCulling=false;mesh.isPickable=false;meshes.push(mesh);
    }
    // Distinct small service volumes, with no repeated residential window atlas.
    for(let i=0;i<points.length;i++) {
      const a=points[i],p=points[(i+1)%points.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);
      const [nx,nz]=outwardNormal(points,i);
      const y=Math.atan2(p[0]-a[0],p[1]-a[1])+Math.PI/2;
      const at=(f:number,h:number)=>new Vector3(a[0]+(p[0]-a[0])*f+nx*.08,base+h,a[1]+(p[1]-a[1])*f+nz*.08);
      batch.add('utility-parapets','box',observed?m.entryWall:roof,at(.5,height-.03),new Vector3(len,.16,.25),y);
      if(observed) {
        // Only the photographed service facade receives specific openings.
        // Unseen sides retain plain walls instead of invented repeated windows.
        batch.add('utility-white-upper','box',m.utilityWhite,at(.5,height-.72),new Vector3(len,1.35,.06),y);
        if(i===(spec.doorEdge??0)) {
          if(spec.utilityType==='transformer')for(const f of [.25,.75]) {
            batch.add('observed-transformer-doors','box',m.entryGray,at(f,.95),new Vector3(len*.43,1.9,.13),y);
            batch.add('observed-transformer-vents','box',m.metal,at(f,2.4),new Vector3(1.6,.43,.16),y);
            for(let h=2.24;h<2.6;h+=.075)batch.add('utility-vent-slats','box',m.entryGray,at(f,h),new Vector3(1.5,.025,.19),y);
            batch.add('utility-door-seams','box',m.metal,at(f,.95),new Vector3(.025,1.85,.17),y);
          } else {
            batch.add('observed-heating-door','box',m.entryGray,at(.32,1.45),new Vector3(3.2,2.9,.16),y);
            batch.add('utility-door-seams','box',m.metal,at(.32,1.45),new Vector3(.035,2.85,.19),y);
            batch.add('utility-high-window','box',m.carGlass,at(.77,2.95),new Vector3(1.25,.75,.13),y);
            batch.add('utility-lintel','box',m.entryBrick,at(.32,3.05),new Vector3(3.5,.22,.14),y);
            batch.add('utility-doorstep','box',m.trim,at(.32,.10),new Vector3(3.5,.20,.8),y);
            const v=at(.32,height+.6);batch.add('utility-flue','cylinder',m.entryGray,v,new Vector3(.24,1.4,.24));
          }
        }
        continue;
      }
      if(i===0)for(const f of [.27,.73]) {
        batch.add('utility-metal-doors','box',m.entryGray,at(f,1.25),new Vector3(spec.utilityType==='transformer'?2.1:1.6,2.5,.12),y);
        for(let h=1.6;h<2.3;h+=.12)batch.add('utility-door-louvres','box',m.metal,at(f,h),new Vector3(1.3,.035,.15),y);
      }
      if(spec.utilityType==='heating'&&len>14)for(const f of [.2,.4,.6,.8])batch.add('utility-upper-glazing','box',m.carGlass,at(f,3),new Vector3(1.5,.7,.12),y);
      if(spec.utilityType==='transformer'&&i===2)for(const f of [.25,.75])batch.add('transformer-vents','box',m.metal,at(f,2.2),new Vector3(1.3,.65,.15),y);
    }
  }
}

export function church(scene:Scene,b:Building,mat:StandardMaterial,roof:StandardMaterial,meshes:Mesh[],year:Year=2025) {
  const c=center(b.footprint),base=terrainHeight(...c),appearance=b.churchAppearance?.value,style=appearance&&year>=appearance.from?appearance:undefined;
  const gold=paint(scene,'church-cross-metal'+(style?.crossColor??''),style?.crossColor??'#a38a51'),domeMat=style?paint(scene,'church-dark-dome'+style.domeColor,style.domeColor):gold;
  const roofing=style?paint(scene,'church-dark-roof'+style.roofColor,style.roofColor):roof;
  domeMat.specularColor.set(.3,.3,.32);domeMat.specularPower=48;
  // The published total is to the cross tip. Keep the provisional silhouette's
  // proportions, but make its rendered top agree with the data height.
  const scale=b.height.value/28.6;
  const main=footprintMesh(scene,b,mat,roofing,10*scale);meshes.push(...main.meshes);
  const drum=MeshBuilder.CreateCylinder('church-drum',{height:8,diameter:8,tessellation:24},scene);drum.position.set(c[0],base+14,c[1]);drum.material=mat;
  const dome=MeshBuilder.CreateLathe('church-dome',{shape:[new Vector3(0,0,0),new Vector3(2.8,0,0),new Vector3(4,2.1,0),new Vector3(3.4,4.2,0),new Vector3(1.5,6,0),new Vector3(.15,8,0)],tessellation:24,sideOrientation:Mesh.DOUBLESIDE},scene);
  dome.position.set(c[0],base+18,c[1]);dome.material=domeMat;
  const stem=MeshBuilder.CreateBox('cross-stem',{width:.14,height:2.6,depth:.14},scene);stem.position.set(c[0],base+27.3,c[1]);stem.material=gold;
  const cross=MeshBuilder.CreateBox('cross-arm',{width:1.25,height:.14,depth:.14},scene);cross.position.set(c[0],base+27.7,c[1]);cross.material=gold;
  for(const m of [drum,dome,stem,cross]){m.position.y=main.base+(m.position.y-base)*scale;m.scaling.y=scale;m.isPickable=false;m.receiveShadows=true;meshes.push(m);}
}

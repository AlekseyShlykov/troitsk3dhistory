import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import earcut from 'earcut';
import { center, hash, seeded, terrainHeight } from '../world/math';
import { Batches } from '../environment/batch';
import { color, material } from '../environment/materials';
import type { Building, Point, Year } from '../world/types';

export function footprintMesh(scene:Scene,b:Building,mat:StandardMaterial,roofMat:StandardMaterial,height=b.height.value) {
  const points=b.footprint,c=center(points),base=terrainHeight(...c)-.22;
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[];
  for(let i=0;i<points.length;i++) {
    const a=points[i],p=points[(i+1)%points.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]),start=positions.length/3;
    positions.push(a[0],base,a[1],p[0],base,p[1],p[0],base+height,p[1],a[0],base+height,a[1]);
    const bayWidth=b.architecture?.value.bayWidth??3,floorHeight=b.architecture?.value.floorHeight??2.85;
    uvs.push(0,0,len/(bayWidth*4),0,len/(bayWidth*4),height/(floorHeight*4),0,height/(floorHeight*4));
    indices.push(start,start+2,start+1,start,start+3,start+2);
  }
  const mesh=new Mesh(b.id,scene),vd=new VertexData(),normals:number[]=[];
  VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
  mat.backFaceCulling=false;mesh.material=mat;mesh.receiveShadows=true;
  mesh.metadata={buildingId:b.id};mesh.freezeWorldMatrix();
  const roof=new Mesh(b.id+'-roof',scene),rvd=new VertexData();
  rvd.positions=points.flatMap(p=>[p[0],base+height,p[1]]);
  rvd.indices=earcut(points.flat());rvd.normals=points.flatMap(()=>[0,1,0]);rvd.uvs=points.flatMap(p=>[p[0]/20,p[1]/20]);rvd.applyToMesh(roof);
  roofMat.backFaceCulling=false;roof.material=roofMat;roof.isPickable=false;roof.receiveShadows=true;roof.freezeWorldMatrix();
  return {meshes:[mesh,roof],base,height};
}

export function details(scene:Scene,b:Building,base:number,height:number,batches:Batches,mats:Record<string,StandardMaterial>,year:Year,meshes:Mesh[]) {
  if(b.background||b.kind==='church'||b.floors.value<4)return;
  const random=seeded(hash(b.id)),points=b.footprint,c=center(points);
  const eligible=points.map((a,i)=>({a,b:points[(i+1)%points.length]})).filter(({a,b})=>Math.hypot(a[0]-b[0],a[1]-b[1])>10);
  for(const {a,b:p} of eligible) {
    const length=Math.hypot(p[0]-a[0],p[1]-a[1]),dx=(p[0]-a[0])/length,dz=(p[1]-a[1])/length;
    let nx=-dz,nz=dx;
    if((a[0]-c[0])*nx+(a[1]-c[1])*nz<0){nx=-nx;nz=-nz;}
    const yaw=Math.atan2(dx,dz)+Math.PI/2;
    // Slender parapets and plinths follow the actual footprint edge.
    for(const [y,h,depth,mat] of [[height,.24,.28,mats.trim],[.4,.8,.08,mats.plinth]] as const) {
      batches.add('building-'+mat.name,'box',mat,new Vector3((a[0]+p[0])/2+nx*.06,base+y,(a[1]+p[1])/2+nz*.06),new Vector3(length,h,depth),yaw);
    }
    if(length<13)continue;
    const bays=Math.floor(length/(b.architecture?.value.bayWidth??3.1)),every=b.architecture?.value.balconyEvery??3;
    for(let col=1;col<bays;col++) {
      if(every===0||col%every!==1%every||random()<.18)continue;
      const balconyDepth=b.architecture?.value.balconyDepth??.9;
      const x=a[0]+dx*(col+.5)*length/bays+nx*balconyDepth/2,z=a[1]+dz*(col+.5)*length/bays+nz*balconyDepth/2;
      for(let floor=1;floor<b.floors.value;floor++) {
        const y=base+floor*(b.architecture?.value.floorHeight??2.85)+1.05;
        batches.add('balcony-slabs','box',mats.trim,new Vector3(x,y,z),new Vector3(2.15,.12,balconyDepth),yaw);
        const glazed=year>1985&&random()<(year===2005?.45:.75);
        const edge=balconyDepth/2-.03;
        batches.add(glazed?'balcony-glazed':'balcony-rails','box',glazed?mats.balconyGlass:mats.rail,new Vector3(x+nx*edge,y+(glazed?.85:.48),z+nz*edge),new Vector3(2.05,glazed?1.58:.88,.08),yaw);
        if(glazed)batches.add('balcony-mullions','box',mats.trim,new Vector3(x+nx*(edge+.06),y+.85,z+nz*(edge+.06)),new Vector3(.055,1.65,.07),yaw);
      }
    }
  }
  // Entrance at the midpoint of the longest facade; placement explicitly procedural.
  const edge=eligible.sort((x,y)=>Math.hypot(y.a[0]-y.b[0],y.a[1]-y.b[1])-Math.hypot(x.a[0]-x.b[0],x.a[1]-x.b[1]))[0];
  if(!edge)return;
  const mid:Point=[(edge.a[0]+edge.b[0])/2,(edge.a[1]+edge.b[1])/2];
  const len=Math.hypot(edge.b[0]-edge.a[0],edge.b[1]-edge.a[1]);let nx=-(edge.b[1]-edge.a[1])/len,nz=(edge.b[0]-edge.a[0])/len;
  if((mid[0]-c[0])*nx+(mid[1]-c[1])*nz<0){nx=-nx;nz=-nz;}
  const yaw=Math.atan2(edge.b[0]-edge.a[0],edge.b[1]-edge.a[1])+Math.PI/2;
  batches.add('doors','box',mats.door,new Vector3(mid[0]+nx*.12,base+1.17,mid[1]+nz*.12),new Vector3(1.35,2.35,.18),yaw);
  batches.add('canopies','box',mats.roof,new Vector3(mid[0]+nx*.7,base+2.6,mid[1]+nz*.7),new Vector3(2.7,.16,1.7),yaw);
  if(b.address.startsWith('Солнечная')) {
    const sign=MeshBuilder.CreatePlane('address-'+b.id,{width:2.7,height:.46,sideOrientation:Mesh.DOUBLESIDE},scene);
    const tex=new DynamicTexture('address-text-'+b.id,{width:512,height:96},scene,false),ctx=tex.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle=year===1985?'#234b61':'#28525c';ctx.fillRect(0,0,512,96);ctx.fillStyle='#f0ede3';ctx.textAlign='center';ctx.font='30px sans-serif';
    ctx.fillText('СОЛНЕЧНАЯ  '+(b.tags['addr:housenumber']??''),256,59);tex.update();
    const mat=material(scene,'address-plate-'+b.id,'#ffffff');mat.diffuseTexture=tex;mat.emissiveColor=color('#333333');sign.material=mat;
    sign.position.set(mid[0]+nx*.24,base+3.1,mid[1]+nz*.24);sign.rotation.y=Math.atan2(nx,nz)+Math.PI;
    sign.isPickable=false;meshes.push(sign);
  }
}

export function church(scene:Scene,b:Building,mat:StandardMaterial,roof:StandardMaterial,meshes:Mesh[]) {
  const c=center(b.footprint),base=terrainHeight(...c),gold=material(scene,'church-aged-gold','#a38a51');
  const main=footprintMesh(scene,b,mat,roof,10);meshes.push(...main.meshes);
  const drum=MeshBuilder.CreateCylinder('church-drum',{height:8,diameter:8,tessellation:24},scene);drum.position.set(c[0],base+14,c[1]);drum.material=mat;
  const dome=MeshBuilder.CreateLathe('church-dome',{shape:[new Vector3(0,0,0),new Vector3(2.8,0,0),new Vector3(4,2.1,0),new Vector3(3.4,4.2,0),new Vector3(1.5,6,0),new Vector3(.15,8,0)],tessellation:24,sideOrientation:Mesh.DOUBLESIDE},scene);
  dome.position.set(c[0],base+18,c[1]);dome.material=gold;
  const stem=MeshBuilder.CreateBox('cross-stem',{width:.14,height:2.6,depth:.14},scene);stem.position.set(c[0],base+27.3,c[1]);stem.material=gold;
  const cross=MeshBuilder.CreateBox('cross-arm',{width:1.25,height:.14,depth:.14},scene);cross.position.set(c[0],base+27.7,c[1]);cross.material=gold;
  for(const m of [drum,dome,stem,cross]){m.isPickable=false;m.receiveShadows=true;meshes.push(m);}
}

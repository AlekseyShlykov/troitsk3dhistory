import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {paint} from '../environment/materials';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Building,Year} from '../world/types';
import type {Batches} from '../environment/batch';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {outwardNormal} from '../world/math';
import {civicWings} from './civic-profile';
import {hippedRoofGeometry} from './civic-roof';
import {passageCut,passageOf} from './passage';

/** Visible public-building character, without residential balconies/doors.
 * The data retains the unmeasured dimensions and hidden-elevation limits. */
export function civicDetails(scene:Scene,b:Building,base:number,height:number,year:Year,batch:Batches,m:Record<string,StandardMaterial>,meshes:Mesh[]){
  const spec=b.civic!.value,book=spec.kind==='bookshop';
  if(year<spec.from)return;
  const frame=spec.frameColor?paint(scene,'civic-frame-'+b.id,spec.frameColor):m.trim;
  const trimColor=spec.historicBefore&&year<spec.historicBefore?spec.historicTrimColor:spec.trimColor;
  const trim=trimColor?paint(scene,'civic-trim-'+b.id+trimColor,trimColor):m.trim;
  const vault=spec.vault&&year>=spec.vault.from?spec.vault:undefined;
  for(const [i,a] of b.footprint.entries()){
    const p=b.footprint[(i+1)%b.footprint.length],dx=p[0]-a[0],dz=p[1]-a[1],len=Math.hypot(dx,dz),[nx,nz]=outwardNormal(b.footprint,i),yaw=Math.atan2(dx,dz)+Math.PI/2;
    if(len<1.3)continue;
    const at=(f:number,y:number,d=.055)=>new Vector3(a[0]+dx*f+nx*d,base+y,a[1]+dz*f+nz*d);
    const box=(key:string,mat:StandardMaterial,f:number,y:number,w:number,h:number,d=.08)=>batch.add('civic-'+key+'-'+mat.name,'box',mat,at(f,y),new Vector3(w,h,d),yaw);
    box('roof-fascia',m.trim,.5,height-.12,len,.24);
    if(spec.kind==='fire-station'){
      if(i===0)for(let door=0;door<7;door++){
        const f=(door+.5)/7;box('garage-frame',m.oxide,f,2,5.1,3.8);box('garage-door',m.play,f,2,4.75,3.45,.1);
        box('garage-door-pane',m.balconyGlass,f,2.7,1.7,.6,.13);
      }
      continue;
    }
    if(spec.blankEdges?.includes(i)||vault?.edge===i||book&&!spec.glazedEdges.includes(i))continue;
    const cut=passageCut(b,i),passageTop=passageOf(b)?.height??0;
    const face=spec.faces?.find(f=>f.edge===i),count=face?.bays??Math.max(1,Math.floor(len/(spec.bayWidth??(book?2.3:3.3))));
    for(const panel of spec.panels?.filter(p=>p.edge===i)??[]){const cladding=paint(scene,'civic-cladding-'+b.id+'-'+i+'-'+panel.fraction,panel.color);box('colour-cladding',cladding,panel.fraction,height/2,panel.width,height-.3,.09);}
    for(let j=0;j<count;j++){
      const f=(j+.5)/count;
      const floors=book||spec.upperRotunda?1:b.floors.value;
      const rows=face?.rows??spec.rows??Array.from({length:floors},(_,floor)=>({center:book?1.7:1.6+floor*(height-.6)/floors,height:book?2.5:1.55}));
      for(const row of rows){
        const y=row.center,h=row.height,w=Math.min(face?.windowWidth??(book?len/count-.13:2),len/count-.24);
        // No window across a ground-level through-passage opening.
        if(cut&&y-h/2<passageTop&&f+w/2/len>cut[0]-.002&&f-w/2/len<cut[1]+.002)continue;
        // A hollow surround avoids a coplanar full white plate behind glass,
        // whose1.5cm depth separation flickered at long street-view distances.
        for(const side of [-1,1]){box('window-surround',frame,f+side*(w+.075)/2/len,y,.075,h+.15);box('window-surround',frame,f,y+side*(h+.075)/2,w+.15,.075);}
        box('glazing',m.balconyGlass,f,y,w,h,.11);
        box('window-mullion',frame,f,y,.055,h,.13);
        const archHeight='archHeight' in row&&typeof row.archHeight==='number'?row.archHeight:0;
        if(archHeight){
          const spring=y+h/2;
          batch.add('civic-arched-surround-'+frame.name,'arch',frame,at(f,spring,.08),new Vector3(w+.15,archHeight+.075,1),yaw);
          batch.add('civic-arched-glass','arch',m.balconyGlass,at(f,spring,.115),new Vector3(w,archHeight,1),yaw);
          box('arched-mullion',frame,f,spring+archHeight/2,.055,archHeight,.14);
        }
      }
      if(spec.kind==='bathhouse'&&spec.glazedEdges.includes(i)){
        batch.add('civic-bath-transom','arch',m.balconyGlass,at(f,height-1.9,.10),new Vector3(Math.min(len/count-.5,3.2),.75,1),yaw);
        box('bath-pilaster',m.entryBrick,j/count,height/2,.25,height,.22);
      }
    }
    for(const strip of spec.verticalGlazing?.filter(p=>p.edge===i)??[]){const h=height-4.2;box('glazing-column',m.balconyGlass,strip.fraction,3.6+h/2,strip.width,h,.16);for(let floor=1;floor<b.floors.value;floor++){const y=3.4+floor*(height-3.8)/(b.floors.value-1);box('window-column-transom',frame,strip.fraction,y,strip.width,.10,.19);}for(const side of [-.5,0,.5])box('window-column-frame',frame,strip.fraction+side*strip.width/len,3.6+h/2,.075,h,.19);}
    if(spec.kind==='school-art'&&len>10&&nx<-.4){
      // Low entrance volume and light metal canopy; the complex upper wings
      // remain approximate rather than claiming a full photogrammetric model.
      box('school-canopy',m.stopRoof,.5,3.3,len*.8,.12,3.2);
      for(const f of [.16,.5,.84])batch.add('civic-school-canopy-post','box',m.metal,at(f,1.6,1.4),new Vector3(.1,3.2,.1));
    }
  }
  const wings=[...civicWings(b,height,year),...(spec.upperWing?[{...spec.upperWing,levels:spec.upperWing.levels??4,offset:0,upperHeight:spec.upperWing.height,upperLevels:spec.upperWing.levels??4,facade:undefined}]:[])];
  for(const wing of wings){
    const p=wing.points,[a,c,d]=p,w=Math.hypot(c[0]-a[0],c[1]-a[1]),depth=Math.hypot(d[0]-c[0],d[1]-c[1]),x=p.reduce((s,p)=>s+p[0],0)/p.length,z=p.reduce((s,p)=>s+p[1],0)/p.length,yaw=-Math.atan2(c[1]-a[1],c[0]-a[0]);
    // Explicit school wings extend only above the shared lower body. Drawing
    // another complete wall/window stack at the same plane causes z-fighting.
    const offset=wing.offset,h=wing.upperHeight,levels=wing.upperLevels;
    batch.add('civic-upper-wing-'+b.id,'box',spec.kind==='fire-station'?m.entryBrick:trim,new Vector3(x,base+offset+h/2,z),new Vector3(w,h,depth),yaw);
    civicDetails(scene,{...b,footprint:p,floors:{...b.floors,value:levels},civic:{...b.civic!,value:{kind:'centre',from:spec.from,glazedEdges:[],frameColor:spec.frameColor,...wing.facade}}},base+offset,h,year,batch,m,meshes);
  }
  if(vault)meshes.push(vaultedHall(scene,b,base,height,batch,m,frame,vault));
  if(spec.hippedRoof&&year>=spec.hippedRoof.from){
    const geometry=hippedRoofGeometry(b.footprint,base+height,spec.hippedRoof.rise,spec.hippedRoof.overhang),mesh=new Mesh('civic-hipped-roof-'+b.id,scene),vd=new VertexData(),normals:number[]=[];
    VertexData.ComputeNormals(geometry.positions,geometry.indices,normals);vd.positions=geometry.positions;vd.indices=geometry.indices;vd.normals=normals;vd.uvs=geometry.uvs;vd.applyToMesh(mesh);mesh.material=m.roof;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();meshes.push(mesh);
  }
  if(spec.drillTower){
    const {position:[x,z],height:h}=spec.drillTower;
    batch.add('civic-fire-drill-tower','box',m.entryBrick,new Vector3(x,base+h/2,z),new Vector3(4.5,h,4.5));
    batch.add('civic-fire-tower-opening','box',m.balconyGlass,new Vector3(x,base+h-2,z+2.27),new Vector3(2.7,1.7,.06));
  }
  if(spec.upperRotunda){
    const {position:[x,z],radius:r,height:h}=spec.upperRotunda,y=base+height;
    batch.add('school-rotunda-glass','cylinder',m.balconyGlass,new Vector3(x,y+h/2,z),new Vector3(r*2,h,r*2));
    for(const level of [0,h/2,h])batch.add('school-rotunda-bands','cylinder',m.trim,new Vector3(x,y+level,z),new Vector3(r*2+.3,.24,r*2+.3));
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2;batch.add('school-rotunda-mullions','box',m.trim,new Vector3(x+Math.cos(a)*r,y+h/2,z+Math.sin(a)*r),new Vector3(.14,h,.14));}
    batch.add('school-rotunda-roof','cone',m.stopRoof,new Vector3(x,y+h+.55,z),new Vector3(r*2+.8,1.1,r*2+.8));
  }
}

/** Bowed glazed end and a shallow barrel roof, authored from reference geometry.
 * This is a dimensional interpretation, never panorama texture projection. */
function vaultedHall(scene:Scene,b:Building,base:number,eave:number,batch:Batches,m:Record<string,StandardMaterial>,frame:StandardMaterial,v:{edge:number;rise:number;bow:number}){
  const points=b.footprint,e=v.edge,a=points[e],c=points[(e+1)%4],d=points[(e+2)%4],back=points[(e+3)%4],[nx,nz]=outwardNormal(points,e),width=Math.hypot(c[0]-a[0],c[1]-a[1]);
  const at=(t:number,u:number)=>[a[0]*(1-t)*(1-u)+c[0]*t*(1-u)+back[0]*(1-t)*u+d[0]*t*u+nx*Math.sin(t*Math.PI)*v.bow*(1-u),a[1]*(1-t)*(1-u)+c[1]*t*(1-u)+back[1]*(1-t)*u+d[1]*t*u+nz*Math.sin(t*Math.PI)*v.bow*(1-u)];
  const pos:number[]=[],idx:number[]=[],uv:number[]=[],segments=20;
  for(let u=0;u<=1;u++)for(let i=0;i<=segments;i++){const t=i/segments,p=at(t,u);pos.push(p[0],base+eave+Math.sin(t*Math.PI)*v.rise,p[1]);uv.push(t*width/3,u*10);if(u&&i){const k=u*(segments+1)+i;idx.push(k,k-1,k-segments-1,k-1,k-segments-2,k-segments-1);}}
  const mesh=new Mesh('civic-vault-roof-'+b.id,scene),vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(pos,idx,normals);vd.positions=pos;vd.indices=idx;vd.normals=normals;vd.uvs=uv;vd.applyToMesh(mesh);mesh.material=m.stopRoof;m.stopRoof.backFaceCulling=false;mesh.isPickable=false;mesh.receiveShadows=true;
  for(let i=0;i<segments;i++){
    const t0=i/segments,t1=(i+1)/segments,mid=(t0+t1)/2,p=at(t0,0),q=at(t1,0),len=Math.hypot(p[0]-q[0],p[1]-q[1]),h=eave+Math.sin(mid*Math.PI)*v.rise,yaw=-Math.atan2(q[1]-p[1],q[0]-p[0]);
    batch.add('civic-bowed-glass','box',m.balconyGlass,new Vector3((p[0]+q[0])/2,base+(h+.3)/2,(p[1]+q[1])/2),new Vector3(len+.025,h-.3,.055),yaw);
    batch.add('civic-red-glass-mullions','box',frame,new Vector3(p[0],base+h/2,p[1]),new Vector3(.09,h,.10),yaw);
    for(const y of [3.5,6.8])batch.add('civic-red-glass-transoms','box',frame,new Vector3((p[0]+q[0])/2,base+y,(p[1]+q[1])/2),new Vector3(len,.09,.10),yaw);
  }
  // Pale cladding with observed green bands on the two long sides.
  for(const edge of [(e+1)%4,(e+3)%4]){
    const a=points[edge],c=points[(edge+1)%4],[nx,nz]=outwardNormal(points,edge),len=Math.hypot(c[0]-a[0],c[1]-a[1]),yaw=-Math.atan2(c[1]-a[1],c[0]-a[0]);
    for(const y of [3.1,6.1])batch.add('civic-mall-green-bands','box',m.play,new Vector3((a[0]+c[0])/2+nx*.07,base+y,(a[1]+c[1])/2+nz*.07),new Vector3(len,.28,.14),yaw);
  }
  mesh.freezeWorldMatrix();return mesh;
}

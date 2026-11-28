import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Building,Year} from '../world/types';
import type {Batches} from '../environment/batch';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {outwardNormal} from '../world/math';

/** Visible public-building character, without residential balconies/doors.
 * The data retains the unmeasured dimensions and hidden-elevation limits. */
export function civicDetails(b:Building,base:number,height:number,year:Year,batch:Batches,m:Record<string,StandardMaterial>){
  const spec=b.civic!.value,book=spec.kind==='bookshop';
  if(year<spec.from)return;
  for(const [i,a] of b.footprint.entries()){
    const p=b.footprint[(i+1)%b.footprint.length],dx=p[0]-a[0],dz=p[1]-a[1],len=Math.hypot(dx,dz),[nx,nz]=outwardNormal(b.footprint,i),yaw=Math.atan2(dx,dz)+Math.PI/2;
    if(len<4)continue;
    const at=(f:number,y:number,d=.055)=>new Vector3(a[0]+dx*f+nx*d,base+y,a[1]+dz*f+nz*d);
    const box=(key:string,mat:StandardMaterial,f:number,y:number,w:number,h:number,d=.08)=>batch.add('civic-'+key,'box',mat,at(f,y),new Vector3(w,h,d),yaw);
    box('roof-fascia',m.trim,.5,height-.12,len,.24);
    if(spec.kind==='fire-station'){
      if(i===0)for(let door=0;door<7;door++){
        const f=(door+.5)/7;box('garage-frame',m.oxide,f,2,5.1,3.8);box('garage-door',m.play,f,2,4.75,3.45,.1);
        box('garage-door-pane',m.balconyGlass,f,2.7,1.7,.6,.13);
      }
      continue;
    }
    if(book&&!spec.glazedEdges.includes(i))continue;
    const count=Math.max(1,Math.floor(len/(book?2.3:3.3)));
    for(let j=0;j<count;j++){
      const f=(j+.5)/count;
      const floors=book||spec.upperRotunda?1:b.floors.value;
      for(let floor=0;floor<floors;floor++){
        const y=book?1.7:1.6+floor*(height-.6)/floors,h=book?2.5:1.55,w=book?len/count-.13:Math.min(2,len/count-.5);
        box('window-surround',m.trim,f,y,w+.15,h+.15);box('glazing',m.balconyGlass,f,y,w,h,.11);
        box('window-mullion',m.trim,f,y,.055,h,.13);
      }
    }
    if(spec.kind==='school-art'&&len>10&&nx<-.4){
      // Low entrance volume and light metal canopy; the complex upper wings
      // remain approximate rather than claiming a full photogrammetric model.
      box('school-canopy',m.stopRoof,.5,3.3,len*.8,.12,3.2);
      for(const f of [.16,.5,.84])batch.add('civic-school-canopy-post','box',m.metal,at(f,1.6,1.4),new Vector3(.1,3.2,.1));
    }
  }
  if(spec.upperWing){
    const wing=spec.upperWing,p=wing.points,[a,c,d]=p,w=Math.hypot(c[0]-a[0],c[1]-a[1]),depth=Math.hypot(d[0]-c[0],d[1]-c[1]),x=p.reduce((s,p)=>s+p[0],0)/p.length,z=p.reduce((s,p)=>s+p[1],0)/p.length,yaw=-Math.atan2(c[1]-a[1],c[0]-a[0]);
    batch.add('civic-fire-upper-wing','box',m.entryBrick,new Vector3(x,base+wing.height/2,z),new Vector3(w,wing.height,depth),yaw);
    civicDetails({...b,footprint:p,floors:{...b.floors,value:4},civic:{...b.civic!,value:{kind:'centre',from:spec.from,glazedEdges:[]}}},base,wing.height,year,batch,m);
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

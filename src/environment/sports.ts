import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {SportsArea,Point,WorldData,Year} from '../world/types';
import type {Batches} from './batch';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {courtSurface} from './courts';
import type {GroundStrip} from './surfaces';
export {sportsAt} from '../timeline/environment';
export function sportPoint(s:SportsArea,u:number,v:number):Point{const [a,b,,d]=s.points;return [a[0]+(b[0]-a[0])*u+(d[0]-a[0])*v,a[1]+(b[1]-a[1])*u+(d[1]-a[1])*v];}
export const sportsGround=(s:SportsArea)=>courtSurface(s.points);
export function trackGround(s:SportsArea):GroundStrip[]{
 if(!s.track)return [];
 const center=sportPoint(s,.5,.5),a=s.points[0],b=s.points[1],d=s.points[3],w=Math.hypot(b[0]-a[0],b[1]-a[1]),l=Math.hypot(d[0]-a[0],d[1]-a[1]),ux=(b[0]-a[0])/w,uz=(b[1]-a[1])/w,vx=(d[0]-a[0])/l,vz=(d[1]-a[1])/l,ground=sportsGround(s).heights[0]-.01,out:GroundStrip[]=[];
 // Rounded rectangular running surface: unlike an ellipse, its inner edge
 // stays outside all four field corners. Width/radius remain documented estimates.
 const ring=(margin:number)=>{const rx=w/2+margin,rz=l/2+margin,r=Math.min(9+margin,w/3,l/3),points:Point[]=[];
  for(const [cx,cz,start] of [[rx-r,rz-r,0],[-rx+r,rz-r,90],[-rx+r,-rz+r,180],[rx-r,-rz+r,270]])for(let i=0;i<=10;i++){const angle=(start+i*9)*Math.PI/180,x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r;points.push([center[0]+ux*x+vx*z,center[1]+uz*x+vz*z]);}return points;};
 const inner=ring(4),outer=ring(8);
 for(let i=0;i<inner.length;i++){const j=(i+1)%inner.length,q=[inner[i],outer[i],inner[j],outer[j]];out.push({points:q,heights:q.map(()=>ground),bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});}return out;
}
export function sportsDetails(s:SportsArea,batch:Batches,m:Record<string,StandardMaterial>){
 const ground=sportsGround(s).heights[0]+.01,at=(u:number,v:number,h=0)=>{const p=sportPoint(s,u,v);return new Vector3(p[0],ground+h,p[1]);};
 const line=(a:Vector3,b:Vector3,width=.10,key='mark')=>{const d=b.subtract(a);batch.add('sports-'+key,'box',m.trim,a.add(b).scale(.5),new Vector3(width,key==='mark'?.02:.08,d.length()),Math.atan2(d.x,d.z),-Math.atan2(d.y,Math.hypot(d.x,d.z)));};
 if(s.kind==='volleyball'){
  const du=1/Vector3.Distance(at(0,0),at(1,0)),dv=1/Vector3.Distance(at(0,0),at(0,1));
  const l=.5-4.5*du,r=.5+4.5*du;
  for(const u of [l,r])line(at(u,.5-9*dv),at(u,.5+9*dv),.05);
  for(const d of [-9,-3,0,3,9])line(at(l,.5+d*dv),at(r,.5+d*dv),.05);
  for(const u of [l-du,r+du])line(at(u,.5),at(u,.5,2.52),.08,'volley-post');
  for(let i=0;i<=8;i++)line(at(l-du,.5,1.43+i/8),at(r+du,.5,1.43+i/8),i===8?.05:.012,'volley-net');
  return;
 }
 if(s.kind==='tennis'){
  // Keep the run-off inside the fence. Doubles and singles sidelines, service boxes.
  const du=1/Vector3.Distance(at(0,0),at(1,0)),dv=1/Vector3.Distance(at(0,0),at(0,1));
  for(const sign of [-1,1]){
    for(const width of [4.115,5.485]){
      const u=.5+sign*width*du;
      line(at(u,.5-11.885*dv),at(u,.5+11.885*dv),.06);
    }
    for(const [depth,width] of [[11.885,5.485],[6.4,4.115]]){
      const v=.5+sign*depth*dv;
      line(at(.5-width*du,v),at(.5+width*du,v),.06);
    }
    const u=.5+sign*6.4*du;
    line(at(u,.5),at(u,.5,1.08),.085,'tennis-post');
    for(let i=1;i<=8;i++)line(at(u,.5,1.065*i/8),at(.5,.5,.914*i/8),i===8?.052:.017,'tennis-net');
  }
  line(at(.5,.5-6.4*dv),at(.5,.5+6.4*dv),.055);
  return;
 }
 if(s.historic){for(const end of [0,1]){const width=Vector3.Distance(at(0,0),at(1,0)),half=3.66/width;for(const u of [.5-half,.5+half])line(at(u,end),at(u,end,2.44),.09,'old-goals');line(at(.5-half,end,2.44),at(.5+half,end,2.44),.09,'old-goals');}return;}
 for(const side of [0,1]){line(at(0,side),at(1,side));line(at(side,0),at(side,1));}line(at(0,.5),at(1,.5));
 if(s.kind==='football'){
  const a=at(0,0),b=at(1,0),width=Vector3.Distance(a,b),depth=Vector3.Distance(at(0,0),at(0,1));
  for(const end of [0,1]){
   const v=end===0?16.5/depth:1-16.5/depth,u1=Math.max(.04,.5-20.16/width),u2=1-u1;line(at(u1,end),at(u1,v));line(at(u1,v),at(u2,v));line(at(u2,v),at(u2,end));
   const half=Math.min(.45,3.66/width);for(const u of [.5-half,.5+half])line(at(u,end),at(u,end,2.44),.09,'goals');line(at(.5-half,end,2.44),at(.5+half,end,2.44),.09,'goals');
  }
  for(let i=0;i<48;i++){const a=i/48*2*Math.PI,b=(i+1)/48*2*Math.PI;line(at(.5+Math.cos(a)*9.15/width,.5+Math.sin(a)*9.15/depth),at(.5+Math.cos(b)*9.15/width,.5+Math.sin(b)*9.15/depth));}
  if(s.track){
   for(const u of [.08,.92])for(const v of [.05,.95])batch.add('stadium-floodlight-post','cylinder',m.metal,at(u,v,7),new Vector3(.15,14,.15));
   // Low stepped spectator stand visible behind the street perimeter.
   for(let row=0;row<4;row++)for(let seat=0;seat<20;seat++)batch.add('stadium-low-bleachers','box',row===3?m.play:m.trim,at(-.06-row*.009,.25+seat*.025,.15+row*.17),new Vector3(.4,.13,1));
  }
 }
 else for(const end of [0,1]){line(at(.5,end),at(.5,end,3),.09,'basket-post');batch.add('sports-backboard','box',m.trim,at(.5,end,3),new Vector3(1.8,1.05,.12));}
}

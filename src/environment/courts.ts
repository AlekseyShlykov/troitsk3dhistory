import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {terrainHeight} from '../world/math';
import type {Point,WorldData,Year} from '../world/types';
import type {Batches} from './batch';
import type {CollisionWorld} from '../player/collision';
import type {GroundStrip} from './surfaces';

export {courtsAt} from '../timeline/environment';
export function courtSurface(points:Point[]):GroundStrip {
  const y=Math.max(...points.map(p=>terrainHeight(...p)))+.025;
  return {points:[points[0],points[1],points[3],points[2]],heights:[y,y,y,y],bounds:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]};
}
/** Graded grass hides false retaining walls introduced by the coarse DEM.
 * This is modelling, not evidence of a historical earthwork. */
export function courtApron(points:Point[],soil=terrainHeight):GroundStrip[] {
  const width=Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]),length=Math.hypot(points[2][0]-points[1][0],points[2][1]-points[1][1]);
  const ux:Point=[(points[1][0]-points[0][0])/width,(points[1][1]-points[0][1])/width],uz:Point=[(points[2][0]-points[1][0])/length,(points[2][1]-points[1][1])/length];
  const center:Point=[(points[0][0]+points[2][0])/2,(points[0][1]+points[2][1])/2],y=courtSurface(points).heights[0]-.025;
  const outer:Point[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[center[0]+a*ux[0]*(width/2+6)+b*uz[0]*(length/2+6),center[1]+a*ux[1]*(width/2+6)+b*uz[1]*(length/2+6)]);
  // Sample the outer edge along its entire length. An interpolation
  // between two corners can leave a ledge several metres long.
  const blend=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const out:GroundStrip[]=[];
  for(let i=0;i<4;i++){
    const j=(i+1)%4,n=Math.ceil(Math.hypot(outer[j][0]-outer[i][0],outer[j][1]-outer[i][1])/1.5);
    for(let k=0;k<n;k++){
      const a=blend(points[i],points[j],k/n),b=blend(points[i],points[j],(k+1)/n);
      const c=blend(outer[i],outer[j],k/n),d=blend(outer[i],outer[j],(k+1)/n);
      const q=(b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0])?[a,c,b,d]:[b,d,a,c];
      const xs=q.map(p=>p[0]),zs=q.map(p=>p[1]);
      out.push({points:q,heights:[y,soil(...q[1]),y,soil(...q[3])],bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});
    }
  }
  return out;
}
/** Estimated gentle approach compensates the coarse DEM at the observed gate. */
export function courtRamp(points:Point[],soil=terrainHeight):GroundStrip {
  const width=Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]),length=Math.hypot(points[2][0]-points[1][0],points[2][1]-points[1][1]);
  const ux:Point=[(points[1][0]-points[0][0])/width,(points[1][1]-points[0][1])/width],uz:Point=[(points[2][0]-points[1][0])/length,(points[2][1]-points[1][1])/length];
  const gate:Point=[(points[0][0]+points[3][0])/2,(points[0][1]+points[3][1])/2];
  const p:Point[]=[[-6,-.9],[-6,.9],[1,-.9],[1,.9]].map(([x,z])=>[gate[0]+ux[0]*x+uz[0]*z,gate[1]+ux[1]*x+uz[1]*z]);
  const top=courtSurface(points).heights[0];return {points:p,heights:[soil(...p[0])+.035,soil(...p[1])+.035,top,top],bounds:[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))]};
}
/** Summer rink: the project always shows summer, so no winter ice. */
export function hockeyCourt(points:Point[],batches:Batches,mats:Record<string,StandardMaterial>,collision:CollisionWorld,style:'wood-low'|'modern'='modern',boardHeight=.8) {
  const origin:Point=[(points[0][0]+points[2][0])/2,(points[0][1]+points[2][1])/2];
  const width=Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]),length=Math.hypot(points[2][0]-points[1][0],points[2][1]-points[1][1]);
  const ux:Point=[(points[1][0]-points[0][0])/width,(points[1][1]-points[0][1])/width],uz:Point=[(points[2][0]-points[1][0])/length,(points[2][1]-points[1][1])/length];
  const y=courtSurface(points).heights[0],at=(x:number,z:number,h:number)=>new Vector3(origin[0]+ux[0]*x+uz[0]*z,y+h,origin[1]+ux[1]*x+uz[1]*z);
  const add=(key:string,a:Vector3,b:Vector3,h:number,thickness:number,mat:StandardMaterial)=>{const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);batches.add(key,'box',mat,a.add(b).scale(.5),new Vector3(l,h,thickness),Math.atan2(-dz,dx));};
  const outline:Point[]=[];const radius=5;
  for(const [cx,cz,start] of [[width/2-radius,length/2-radius,0],[-width/2+radius,length/2-radius,90],[-width/2+radius,-length/2+radius,180],[width/2-radius,-length/2+radius,270]])for(let i=0;i<=6;i++){const a=(start+i*15)*Math.PI/180;outline.push([cx+Math.cos(a)*radius,cz+Math.sin(a)*radius]);}
  // A gate on the western long side remains passable; exact gate width inferred.
  const segments:Point[][]=[];
  for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];if(Math.abs(a[0]+width/2)<.01&&Math.abs(b[0]+width/2)<.01){segments.push([a,[-width/2,1]], [[-width/2,-1],b]);}else segments.push([a,b]);}
  for(const [i,[a,b]] of segments.entries()){
    const p=at(...a,.62),q=at(...b,.62),l=Vector3.Distance(p,q),count=Math.ceil(l/2.2);
    if(style==='wood-low'){
      const rows=5;
      for(let row=0;row<rows;row++)add('rink-old-timber-planks',at(...a,(row+.5)*boardHeight/rows),at(...b,(row+.5)*boardHeight/rows),boardHeight/rows-.012,.075,mats.wood);
      for(let j=0;j<=count;j++){const x=a[0]+(b[0]-a[0])*j/count,z=a[1]+(b[1]-a[1])*j/count;batches.add('rink-old-timber-posts','box',mats.wood,at(x,z,(boardHeight+.08)/2),new Vector3(.1,boardHeight+.08,.1));}
    }else{
    add('rink-white-boards',p,q,1.1,.09,mats.entryWall);add('rink-blue-bottom',at(...a,.13),at(...b,.13),.16,.13,mats.rinkBlue);
    for(const h of [1.18,2.3,3.4])add('rink-blue-rails',at(...a,h),at(...b,h),.055,.055,mats.rinkBlue);
    for(let j=0;j<=count;j++){const x=a[0]+(b[0]-a[0])*j/count,z=a[1]+(b[1]-a[1])*j/count;batches.add('rink-blue-posts','box',mats.rinkBlue,at(x,z,1.7),new Vector3(.065,3.4,.065));}
    for(let h=1.35;h<3.4;h+=.25)add('rink-net-horizontal',at(...a,h),at(...b,h),.009,.009,mats.metal);
    for(let d=.25;d<l;d+=.3){const x=a[0]+(b[0]-a[0])*d/l,z=a[1]+(b[1]-a[1])*d/l;batches.add('rink-net-vertical','box',mats.metal,at(x,z,2.28),new Vector3(.008,2.2,.008));}
    }
    const normal:Point=[-(q.z-p.z)/l*.08,(q.x-p.x)/l*.08];
    collision.colliders.push({id:'hockey-board-'+i,polygon:[[p.x+normal[0],p.z+normal[1]],[q.x+normal[0],q.z+normal[1]],[q.x-normal[0],q.z-normal[1]],[p.x-normal[0],p.z-normal[1]]],bottom:y,top:y+(style==='wood-low'?boardHeight+.08:3.4)});
  }
  // Two simple goal frames: placement/metric dimensions are an interpretation.
  for(const end of [-1,1]){const z=end*(length/2-3);for(const x of [-.915,.915])batches.add('rink-goal-uprights','box',mats.oxide,at(x,z,.61),new Vector3(.045,1.22,.045));add('rink-goal-crossbars',at(-.915,z,1.22),at(.915,z,1.22),.045,.045,mats.oxide);}
}

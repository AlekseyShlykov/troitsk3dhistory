import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { Batches } from './batch';
import type { CollisionWorld } from '../player/collision';
import { noiseMaterial } from './materials';
import { terrainHeight, seeded, hash } from '../world/math';
import type { Hedge, Point } from '../world/types';

/** Original low-poly roadside greenery: a trimmed hedge is a continuous body
 * with rounded clumps on top; a shrub row is a chain of loose bushes. Both are
 * deterministic per id. Trimmed hedges block walking; loose shrubs do not. */
const cache=new Map<Scene,StandardMaterial[]>();
function mats(scene:Scene){
  let m=cache.get(scene);
  if(!m||m.some(x=>!scene.materials.includes(x))){m=[noiseMaterial(scene,'hedge-leaves-dark','#3f6a35',3,611),noiseMaterial(scene,'hedge-leaves-light','#5a8a42',3,612)];cache.set(scene,m);}
  return m;
}
export function renderHedge(scene:Scene,h:Hedge,batch:Batches,collision:CollisionWorld){
  const [dark,light]=mats(scene),random=seeded(hash(h.id));
  for(let i=0;i+1<h.points.length;i++){
    const a=h.points[i],b=h.points[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.2)continue;
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
    const at=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    if(h.kind==='hedge'){
      const steps=Math.max(1,Math.ceil(len/4));
      for(let k=0;k<steps;k++){
        // Short boxes follow the terrain instead of one long floating slab.
        const t0=k/steps,t1=(k+1)/steps,m=at((t0+t1)/2),y=terrainHeight(...m);
        batch.add('hedge-body','box',dark,new Vector3(m[0],y+h.height*.42,m[1]),new Vector3(h.width,h.height*.84,len/steps+.05),yaw);
      }
      for(let s=.4;s<len;s+=.9){
        const p=at(s/len),y=terrainHeight(...p),r=h.width*(.55+random()*.25);
        batch.add('canopy-hedge-tops','sphere',random()<.5?dark:light,new Vector3(p[0],y+h.height*.8,p[1]),new Vector3(r,h.height*.4,r*1.2),yaw);
      }
      const nx=-uz*h.width/2,nz=ux*h.width/2,ground=Math.min(terrainHeight(...a),terrainHeight(...b));
      collision.colliders.push({id:`${h.id}-${i}`,polygon:[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],bottom:ground-.2,top:ground+h.height});
    }else{
      for(let s=random()*1.2;s<len;s+=1.3+random()*1.1){
        const p=at(s/len),y=terrainHeight(...p),r=h.width*(.5+random()*.5),hh=h.height*(.7+random()*.5),off=(random()-.5)*.6;
        batch.add('canopy-shrub-clumps','sphere',random()<.6?dark:light,new Vector3(p[0]-uz*off,y+hh*.45,p[1]+ux*off),new Vector3(r,hh,r),random()*Math.PI);
      }
    }
  }
}

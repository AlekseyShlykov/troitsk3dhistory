import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { Batches } from './batch';
import type { CollisionWorld } from '../player/collision';
import { material,noiseMaterial } from './materials';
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
  const palette=mats(scene),[dark,light]=palette,random=seeded(hash(h.id));
  const rail=h.rail?(palette[2]??=material(scene,'garden-rail','#526d64')):undefined;
  for(let i=0;i+1<h.points.length;i++){
    const a=h.points[i],b=h.points[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.2)continue;
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
    const at=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    if(rail){
      // Low painted rails follow the grade of the bed in short spans.
      const spans=Math.ceil(len/1.65);
      const edge=(t:number)=>{
        const p=at(t),x=p[0]-.42*h.width*uz,z=p[1]+.42*h.width*ux;
        return new Vector3(x,terrainHeight(x,z)+.57,z);
      };
      for(let j=0;j<=spans;j++){
        const p=edge(j/spans);
        batch.add('bed-rail','box',rail,p.add(new Vector3(0,-.25,0)),new Vector3(.055,.68,.055),yaw);
        if(!j)continue;
        const a=edge((j-1)/spans),middle=Vector3.Center(a,p);
        for(const y of [0,-.22])batch.add('bed-rail','box',rail,middle.add(new Vector3(0,y,0)),new Vector3(.045,.045,Vector3.Distance(a,p)),yaw,-Math.atan2(p.y-a.y,len/spans));
      }
    }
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
    }else if(h.dense){
      // Overlapping, uneven crowns around a low layer of foliage. Use the
      // existing two shrub materials and thin instances throughout.
      const count=Math.ceil(len/(h.width*.57));
      for(let k=0;k<count;k++){
        const p=at((k+.5)/count),off=(random()-.5)*.24;
        const x=p[0]-uz*off,z=p[1]+ux*off,y=terrainHeight(x,z)+.11;
        const r=h.width*(.78+random()*.23),hh=h.height*(.66+random()*.51);
        batch.add('canopy-shrub-clumps','sphere',random()<.65?dark:light,new Vector3(x,y+hh*.44,z),new Vector3(r,hh,1.26*r),yaw);
        const side=random()<.5?1:-1;
        batch.add('canopy-shrub-clumps','sphere',random()<.35?dark:light,new Vector3(x+uz*r*.3*side,y+.28*hh,z-ux*r*.3*side),new Vector3(.7*r,.7*hh,.84*r),yaw);
      }
    }else{
      for(let s=random()*1.2;s<len;s+=1.3+random()*1.1){
        const p=at(s/len),y=terrainHeight(...p),r=h.width*(.5+random()*.5),hh=h.height*(.7+random()*.5),off=(random()-.5)*.6;
        batch.add('canopy-shrub-clumps','sphere',random()<.6?dark:light,new Vector3(p[0]-uz*off,y+hh*.45,p[1]+ux*off),new Vector3(r,hh,r),random()*Math.PI);
      }
    }
  }
}

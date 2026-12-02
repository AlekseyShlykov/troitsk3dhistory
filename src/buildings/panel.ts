import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Batches} from '../environment/batch';
import type {Building,Year} from '../world/types';
import {hash, outwardNormal, seeded} from '../world/math';
import {buildingProfile} from './profile';

/** Present-day II-57 section interpretation. The address override determines
 * how many sections belong to each actual footprint edge and where doors face. */
export function panelDetails(b:Building,base:number,batches:Batches,m:Record<string,StandardMaterial>,year:Year,serviceOnly=false){
  const spec=b.panelDetail?.value;if(!spec||year<spec.from)return;
  const profile=buildingProfile(b),points=b.footprint,random=seeded(hash(b.id)+year);
  for(const face of serviceOnly?[]:spec.facades){
    const a=points[face.edge],p=points[(face.edge+1)%points.length],length=Math.hypot(p[0]-a[0],p[1]-a[1]);
    const dx=(p[0]-a[0])/length,dz=(p[1]-a[1])/length,[nx,nz]=outwardNormal(points,face.edge),yaw=Math.atan2(dx,dz)+Math.PI/2;
    const at=(fraction:number,y:number,d:number)=>new Vector3(a[0]+dx*fraction*length+nx*d,base+y,a[1]+dz*fraction*length+nz*d);
    const box=(key:string,mat:StandardMaterial,f:number,y:number,d:number,w:number,h:number,depth:number)=>batches.add(key,'box',mat,at(f,y,d),new Vector3(w,h,depth),yaw);
    // Continuous floor and section joints are lifted just off the facade;
    // they do not overlap the wall's material plane or the balcony slabs.
    for(let floor=1;floor<=b.floors.value;floor++)box('panel-floor-joints',m.panelJoint,.5,profile.levels[floor]-.018,.028,length,.025,.025);
    for(let section=0;section<face.sections;section++)for(const part of [.12,.44,.56,.88])for(let floor=0;floor<b.floors.value;floor++){
      const y0=profile.levels[floor],y1=profile.levels[floor+1];
      box('panel-vertical-joints',m.panelJoint,(section+part)/face.sections,(y0+y1)/2,.027,.018,y1-y0-.05,.024);
    }
    const layout=b.facadeWindows?.value.find(f=>f.edge===face.edge&&year>=f.from);
    for(const col of layout?.columns??[])for(let floor=0;floor<b.floors.value;floor++)for(const offset of col.offsets){
      if(col.skipGroundLow&&floor===0&&offset<1)continue;
      const y0=profile.levels[floor]+offset,y1=Math.min(y0+col.height,profile.levels[floor+1]-.12),h=y1-y0;
      // Existing window quad supplies the glazing. The separate frame/sill
      // gives it visible depth at oblique views without a second pane.
      box('panel-window-sills',m.panelFrame,col.fraction,y0-.055,.085,col.width+.17,.07,.17);
    }
    const bal=b.appearance?.value.balconyColumns?.find(f=>f.edge===face.edge);
    if(!bal)continue;
    const perSection=2;
    for(const [i,f] of bal.fractions.entries()){
      const shape=bal.shapes?.[i];
      if(shape){
        const depth=spec.balconyDepth,width=bal.width??spec.balconyWidth;
        const near=depth*(spec.angledDepthRatio??.4);
        const leftDepth=shape==='slope-left'?near:depth,rightDepth=shape==='slope-right'?near:depth;
        const slabYaw=Math.atan2(nx,nz),reversed=nz*dx-nx*dz<0;
        const localShape=reversed?(shape==='slope-left'?'slope-right':shape==='slope-right'?'slope-left':shape):shape;
        for(let floor=0;floor<b.floors.value;floor++){
          const y=profile.levels[floor]+.14,glazed=random()<(floor===0?.65:.79),warm=random()<.13;
          const cladding=warm?m.panelWarm:m.rail,glass=warm?m.panelGlassWarm:m.panelGlass;
          batches.add('panel-rear-slabs-'+localShape,localShape==='rectangular'?'box':localShape==='slope-left'?'panel-slope-left':'panel-slope-right',m.trim,at(f,y,depth/2),new Vector3(width,spec.slab,depth),slabYaw);
          // The entire outer face slopes in plan, including parapet and glazing.
          // Adjacent rectangular/angled units therefore share a continuous edge.
          const front=(key:string,kind:'box'|'plane',mat:StandardMaterial,h:number,height:number,thickness:number)=>{
            const a=at(f-width/2/length,y+h,leftDepth+.035),p=at(f+width/2/length,y+h,rightDepth+.035);
            const span=Vector3.Distance(a,p),angle=Math.atan2(-(p.z-a.z),p.x-a.x);
            batches.add(key,kind,mat,a.add(p).scale(.5),new Vector3(span-.025,height,kind==='plane'?1:thickness),angle);
          };
          front('panel-rear-parapets-'+(warm?'warm':'grey'),'box',cladding,.52,spec.parapet,.08);
          for(const [side,d] of [[-1,leftDepth],[1,rightDepth]])
            batches.add('panel-rear-partitions','box',m.entryWall,at(f+side*(width/2-.04)/length,y+.5,d/2),new Vector3(.07,.93,d),slabYaw);
          if(glazed)front('panel-rear-glazing-'+(warm?'warm':'grey'),'plane',glass,1.84,1.68,.035);
        }
        continue;
      }
      const left=i%perSection===0;
      const depth=spec.balconyDepth;
      const width=bal.width??spec.balconyWidth;
      for(let floor=0;floor<b.floors.value;floor++){
        const y=profile.levels[floor]+.14,glazed=random()<(floor===0?.65:.79),warm=random()<.13;
        const cladding=warm?m.panelWarm:m.rail,glass=warm?m.panelGlassWarm:m.panelGlass;
        batches.add('panel-balcony-slabs-'+(left?'left':'right'),left?'panel-wedge-left':'panel-wedge-right',m.trim,at(f,y,depth/2),new Vector3(width,spec.slab,depth),yaw);
        // Tapered cheek and ribbed parapet remain distinct from the glazing.
        const frontWidth=width*.81;
        const frontShift=left?width*.08:-width*.08;
        box('panel-balcony-parapets-'+(warm?'warm':'grey'),cladding,f+frontShift/length,y+.52,depth+.025,frontWidth,spec.parapet,.08);
        for(const side of [-1,1]){
          const sideDepth=side===(left?-1:1)?depth*.76:depth;
          box('panel-balcony-cheeks',m.entryWall,f+side*(width/2-.055)/length,y+.50,sideDepth/2+.02,.085,.93,sideDepth);
        }
        if(!glazed)continue;
        batches.add('panel-balcony-glazing-'+(warm?'warm':'grey'),'plane',glass,at(f+frontShift/length,y+1.84,depth+.075),new Vector3(frontWidth,1.68,1),yaw);
      }
    }
  }
  for(const edge of spec.gableEdges){
    const a=points[edge],p=points[(edge+1)%points.length],length=Math.hypot(p[0]-a[0],p[1]-a[1]);
    if(length<3)continue;
    const [nx,nz]=outwardNormal(points,edge),yaw=Math.atan2((p[0]-a[0])/length,(p[1]-a[1])/length)+Math.PI/2;
    if(!serviceOnly)for(const fraction of [1/3,2/3])batches.add('panel-gable-joints','box',m.panelJoint,new Vector3(a[0]+(p[0]-a[0])*fraction+nx*.028,base+profile.levels.at(-1)!/2,a[1]+(p[1]-a[1])*fraction+nz*.028),new Vector3(.025,profile.levels.at(-1)!,.025),yaw);
    const service=spec.gableService;
    if(!service||service.edge!==edge)continue;
    const at=(fraction:number,y:number,d:number)=>new Vector3(a[0]+(p[0]-a[0])*fraction+nx*d,base+y,a[1]+(p[1]-a[1])*fraction+nz*d);
    const box=(key:string,mat:StandardMaterial,f:number,y:number,d:number,w:number,h:number,depth:number,pitch=0)=>batches.add(key,'box',mat,at(f,y,d),new Vector3(w,h,depth),yaw,pitch);
    // Solnechnaya 14 south end: the uploaded 2025 view shows a tiled base,
    // yellow gas main and a light sloping cover over the service recess.
    box('panel14-tiled-plinth',m.panelTile,.5,service.plinthHeight/2,.052,length-.08,service.plinthHeight,.10);
    box('panel14-gas-main',m.gasPipe,.5,service.pipeHeight,.11,length+.24,.07,.07);
    for(let i=1;i<6;i++)box('panel14-pipe-brackets',m.metal,i/6,service.pipeHeight-.055,.075,.055,.12,.14);
    box('panel14-gas-branch',m.gasPipe,.82,service.pipeHeight+.38,.11,.065,.75,.065);
    const c=service.canopyFraction,w=service.canopyWidth,d=service.canopyDepth,h=service.canopyHeight;
    box('panel14-service-roof',m.metal,c,h+.08,d/2,w,.09,d,.09);
    for(const side of [-1,1])box('panel14-service-posts',m.entryGray,c+side*(w/2-.15)/length,h/2,d-.13,.065,h,.065);
    box('panel14-service-knee-wall',m.entryWall,c,.42,d-.04,w-.16,.84,.17);
  }
}

import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Batches } from '../environment/batch';
import { latticeGlazing, loggiaCladding, material, muralMaterial, paint, sharedWall, wallMaterial } from '../environment/materials';
import { hash, originalTerrainHeight, outwardNormal, seeded, terrainHeight } from '../world/math';
import type { Building, Point, TowerDetail, Year } from '../world/types';
import { buildingProfile } from './profile';

/** Observed tower details apply only from their recorded period. */
export const towerDetailAt=(b:Building,year:Year):TowerDetail|undefined=>b.towerDetail&&year>=b.towerDetail.value.from?b.towerDetail.value:undefined;

/** Edge frame: s runs along edge i (metres from point i), d outward, y above base. */
function edgeFrame(points:Point[],i:number,base:number){
  const a=points[i],p=points[(i+1)%points.length],length=Math.hypot(p[0]-a[0],p[1]-a[1]),dx=(p[0]-a[0])/length,dz=(p[1]-a[1])/length;
  const [nx,nz]=outwardNormal(points,i),yaw=Math.atan2(dx,dz)+Math.PI/2;
  const at=(s:number,y:number,d:number)=>new Vector3(a[0]+dx*s+nx*d,base+y,a[1]+dz*s+nz*d);
  return {a,length,dx,dz,nx,nz,yaw,at};
}

/** One textured quad in an edge frame (used for shopfront glazing). */
function quad(scene:Scene,name:string,f:ReturnType<typeof edgeFrame>,s0:number,s1:number,y0:number,y1:number,d:number,mat:StandardMaterial,uScale:number){
  const mesh=new Mesh(name,scene),vd=new VertexData(),c=[f.at(s0,y0,d),f.at(s1,y0,d),f.at(s1,y1,d),f.at(s0,y1,d)];
  vd.positions=c.flatMap(v=>v.asArray());vd.indices=[0,2,1,0,3,2];vd.normals=c.flatMap(()=>[f.nx,0,f.nz]);
  vd.uvs=[0,0,(s1-s0)/uScale,0,(s1-s0)/uScale,1,0,1];vd.applyToMesh(mesh);mat.backFaceCulling=false;mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();
  return mesh;
}

export function towerDetails(scene:Scene,b:Building,base:number,height:number,batch:Batches,m:Record<string,StandardMaterial>,year:Year,meshes:Mesh[]){
  const spec=towerDetailAt(b,year);if(!spec)return;
  const points=b.footprint,profile=buildingProfile(b),levels=profile.levels,random=seeded(hash(b.id+'-tower-detail'));
  const add=(key:string,mat:StandardMaterial,p:Vector3,size:Vector3,yaw:number)=>batch.add(key+'-'+mat.name,'box',mat,p,size,yaw);
  const wood=scene.getMaterialByName('loggia-wood-frames') as StandardMaterial|null??material(scene,'loggia-wood-frames','#7a5638'),fin=m.entryWall,recess=scene.getMaterialByName('loggia-open-recess') as StandardMaterial|null??material(scene,'loggia-open-recess','#4a4f4f');
  const cached=(name:string,finish:string,tint:string)=>{const old=scene.getMaterialByName(name) as StandardMaterial|null;if(old)return old;const mat=wallMaterial(scene,finish,tint);mat.name=name;return mat;};
  const lg=spec.loggias,cladding=lg?.claddingColor?(scene.getMaterialByName('ribbed-gray-loggia-'+lg.claddingColor) as StandardMaterial|null??loggiaCladding(scene,lg.claddingColor)):m.rail;
  const lining=lg?.periods?cached('tower-inset-mosaic','mosaic','#969691'):fin;
  const accents=(lg?.accentColors??[]).map(tint=>cached('tower-accent-'+tint,'cladding',tint));

  // Full-width loggia bands divided into observed bays by white partition fins.
  for(const edge of spec.loggias?.edges??[]){
    const f=edgeFrame(points,edge,base),bays=spec.loggias!.bays,bay=f.length/bays,front=lg?.depth??.62,panels=lg?.panels??1;
    for(let floor=spec.loggias!.edgeFromFloor?.[String(edge)]??1;floor<b.floors.value;floor++){
      const y=levels[floor],h=levels[floor+1]-levels[floor];
      add('tower-loggia-slabs',m.trim,f.at(f.length/2,y+.06,front/2+.02),new Vector3(f.length+.05,.14,front+.04),f.yaw);
      add('tower-loggia-parapets',cladding,f.at(f.length/2,y+.6,front),new Vector3(f.length-.1,.92,.06),f.yaw);
      // Renovated Central20/22 bands have small green/turquoise panels;
      // locations below are a deterministic interpretation, not a flat-by-flat count.
      for(let j=0;j<accents.length;j++)add('tower-loggia-colour-inserts',accents[j],f.at(f.length*(.16+((floor*3+j*5)%11)/16),y+.6,front+.036),new Vector3(j?.23:.7,.9,.012),f.yaw);
      for(let j=1;j<bays*panels;j++){
        add('tower-parapet-joint',m.metal,f.at(j*bay/panels,y+.6,front+.035),new Vector3(j%panels ? .022 : .046,.91,.022),f.yaw);
      }
      add('tower-loggia-parapet-caps',m.trim,f.at(f.length/2,y+1.08,front),new Vector3(f.length-.1,.05,.1),f.yaw);
      for(let k=0;k<=bays;k++)add('tower-loggia-fins',fin,f.at(Math.min(f.length-.16,Math.max(.16,k*bay)),y+h/2+.07,front/2),new Vector3(.32,h-.14,front),f.yaw);
      for(let k=0;k<bays;k++){
        // A separate stream per bay preserves the location of existing
        // open loggias as neighbouring bays acquire glazing over time.
        const paneRandom=lg?.periods?seeded(hash([b.id,edge,floor,k].join('/'))):random;
        const r=paneRandom(),mid=(k+.5)*bay,w=bay-.38,gy=y+1.11,gh=h-1.26;
        if(r<(spec.loggias!.openShare??.15)){
          const observed=spec.loggias!.openWindows;
          add('tower-loggia-recesses',observed?lining:recess,f.at(mid,gy+gh/2,.03),new Vector3(w,gh,.04),f.yaw);
          if(observed){
            for(const [s,pw] of [[mid-w*.24,.8],[mid+w*.14,Math.min(1.7,w*.34)]] as const){
              add('tower-loggia-inner-window-frames',fin,f.at(s,gy+gh*.51,.075),new Vector3(pw+.12,gh*.85,.045),f.yaw);
              add('tower-loggia-inner-window-glass',m.balconyGlass,f.at(s,gy+gh*.51,.105),new Vector3(pw,gh*.77,.02),f.yaw);
              add('tower-loggia-inner-window-mullions',fin,f.at(s,gy+gh*.51,.12),new Vector3(.045,gh*.77,.025),f.yaw);
            }
          }
          continue;
        }
        const frames=r<(spec.loggias!.openShare??.15)+(spec.loggias!.woodShare??.2)?wood:fin;
        add('tower-loggia-glass',m.balconyGlass,f.at(mid,gy+gh/2,front-.02),new Vector3(w,gh,.035),f.yaw);
        for(const yy of [gy+.03,gy+gh-.03])add('tower-loggia-rails',frames,f.at(mid,yy,front),new Vector3(w,.06,.07),f.yaw);
        const lights=Math.max(3,Math.round(w/.75)+(paneRandom()>.5?1:0));
        for(let j=0;j<=lights;j++)add('tower-loggia-mullions',frames,f.at(mid-w/2+j*w/lights,gy+gh/2,front),new Vector3(.055,gh,.07),f.yaw);
        if(paneRandom()>.55)add('tower-loggia-transoms',frames,f.at(mid,gy+gh*.72,front),new Vector3(w,.045,.06),f.yaw);
      }
    }
    // Ribbed cladding also closes the band ends against the end walls.
    for(const s of [.0,f.length])add('tower-loggia-end-strips',cladding,f.at(s,(levels[1]+levels.at(-1)!)/2,front/2),new Vector3(.08,levels.at(-1)!-levels[1],front),f.yaw);
  }

  // Ground floor plinths and openings replace the repeated atlas windows.
  const plinthMats=new Map<string,StandardMaterial>();
  for(const p of spec.plinths??[]){
    const f=edgeFrame(points,p.edge,base),s0=(p.start??0)*f.length,s1=(p.end??1)*f.length,low=terrainHeight(...f.a)-base-.35;
    if(!plinthMats.has(p.color)){
      const name='tower-brick-plinth-'+p.color,existing=scene.getMaterialByName(name) as StandardMaterial|null;
      const mat=existing??wallMaterial(scene,'brick',p.color);mat.name=name;plinthMats.set(p.color,mat);
    }
    add('tower-tile-plinths',plinthMats.get(p.color)!,f.at((s0+s1)/2,(low+p.height)/2,.07),new Vector3(s1-s0,p.height-low,.14),f.yaw);
    add('tower-plinth-copings',m.trim,f.at((s0+s1)/2,p.height+.03,.1),new Vector3(s1-s0,.06,.2),f.yaw);
  }
  let lattice:StandardMaterial|undefined;
  for(const [n,g] of (spec.groundFloors??[]).entries()){
    const rawFrame=edgeFrame(points,g.edge,base);
    // Brick overlays project .14m from the core. Openings on a high plinth
    // must sit beyond that surface, otherwise the new commercial arches vanish.
    const offset=(spec.plinths??[]).some(p=>p.edge===g.edge&&g.sill<p.height)?.15:0;
    const f={...rawFrame,at:(s:number,y:number,d:number)=>rawFrame.at(s,y,d+offset)},s0=g.start*f.length,s1=g.end*f.length,y0=g.sill,y1=g.sill+g.height;
    if(g.kind==='ribbon'){
      // Two continuous glazed rows divided by a ribbed spandrel. Openings
      // stop at the entrance cheeks, including off-centre residential doors.
      const span=s1-s0,mid=(s0+s1)/2,count=Math.max(2,Math.round(span/1.26)),step=span/count;
      const panel=(name:string,mat:StandardMaterial,s:number,y:number,d:number,w:number,h:number,t:number)=>
        add('tower-ground-window-'+name,mat,f.at(s,y,d),new Vector3(w,h,t),f.yaw);
      panel('base',m.metal,mid,.22,.02,span,.54,.06);
      panel('spandrel',cladding,mid,1.435,.065,span,.46,.12);
      panel('head',cladding,mid,(levels[1]+y1)/2,.06,span,levels[1]-y1,.12);
      for(const [low,high] of [[.46,1.21],[y0,y1]]){
        panel('glass',m.balconyGlass,mid,(low+high)/2,.049,span,high-low,.045);
        for(const y of [low,high])panel('sill',fin,mid,y,.129,span,.078,.115);
        for(let i=0;i<=count;i++)panel('mullions',fin,s0+i*step,(low+high)/2,.105,i%3?.056:.105,high-low,.085);
      }
      panel('transom',fin,mid,y1-.46,.115,span,.056,.075);
      for(let i=0;i<count;i++){
        const s=s0+(i+.5)*step;
        if((i+g.edge+n)%5===0)panel('blind',cladding,s,y0+.73,.08,step-.12,1.34,.012);
        if(i%3===0)panel('mullions',fin,s,.835,.10,.045,.69,.07);
      }
    } else if(g.kind==='lattice'){
      lattice??=latticeGlazing(scene);
      meshes.push(quad(scene,'tower-lattice-shopfront-'+b.id+'-'+n,f,s0,s1,y0,y1,.05,lattice,2.4));
      for(const y of [y0,y1])add('tower-shopfront-frames',m.entryWall,f.at((s0+s1)/2,y,.07),new Vector3(s1-s0,.09,.08),f.yaw);
      add('tower-shopfront-sills',m.trim,f.at((s0+s1)/2,y0-.05,.12),new Vector3(s1-s0+.1,.06,.2),f.yaw);
    } else if(g.kind==='windows'||g.kind==='arched-windows'){
      const count=g.count??Math.max(1,Math.round((s1-s0)/2.4)),step=(s1-s0)/count;
      for(let k=0;k<count;k++){
        const mid=s0+(k+.5)*step,w=Math.min(g.width??(g.kind==='arched-windows'?3.6:1.5),step-.4),cy=(y0+y1)/2;
        if(g.kind==='arched-windows'){
          const rise=.4,rect=g.height-rise;
          add('tower-arched-window-lower-frames',m.entryWall,f.at(mid,y0+rect/2,.04),new Vector3(w+.12,rect+.12,.06),f.yaw);
          add('tower-arched-window-lower-glass',m.balconyGlass,f.at(mid,y0+rect/2,.08),new Vector3(w,rect,.03),f.yaw);
          batch.add('tower-arched-window-heads','arch',m.balconyGlass,f.at(mid,y0+rect,.085),new Vector3(w,rise,1),f.yaw);
          for(let j=1;j<=12;j++){
            const a=(j-1)*Math.PI/12,c=j*Math.PI/12,p=f.at(mid+Math.cos(a)*w/2,y0+rect+Math.sin(a)*rise,.11),q=f.at(mid+Math.cos(c)*w/2,y0+rect+Math.sin(c)*rise,.11),delta=q.subtract(p);
            batch.add('tower-arched-window-head-frames','box',m.entryWall,p.add(q).scale(.5),new Vector3(.075,.075,delta.length()+.008),Math.atan2(delta.x,delta.z),-Math.atan2(delta.y,Math.hypot(delta.x,delta.z)));
          }
          for(const s of [-w/4,0,w/4])add('tower-arched-window-mullions',m.entryWall,f.at(mid+s,y0+rect/2,.12),new Vector3(.055,rect,.045),f.yaw);
          continue;
        }
        add('tower-ground-window-frames',m.entryWall,f.at(mid,cy,.04),new Vector3(w+.12,g.height+.12,.06),f.yaw);
        add('tower-ground-window-glass',m.balconyGlass,f.at(mid,cy,.075),new Vector3(w-.08,g.height-.08,.03),f.yaw);
        const lights=Math.max(2,Math.round(w/.9));
        for(let j=1;j<lights;j++)add('tower-ground-window-mullions',m.entryWall,f.at(mid-w/2+j*w/lights,cy,.09),new Vector3(.05,g.height-.08,.03),f.yaw);
        if(g.transom!==undefined)add('tower-ground-window-transoms',m.entryWall,f.at(mid,y0+g.height*g.transom,.1),new Vector3(w,.07,.035),f.yaw);
        if(g.grilles)for(let j=1;j<6;j++)add('tower-ground-window-grilles',m.metal,f.at(mid-w/2+j*w/6,cy,.13),new Vector3(.02,g.height,.02),f.yaw);
      }
    } else {
      const mid=(s0+s1)/2;
      add('tower-service-doors',m.entryGray,f.at(mid,y0+g.height/2,.06),new Vector3(s1-s0,g.height,.08),f.yaw);
      add('tower-service-door-seams',m.metal,f.at(mid,y0+g.height/2,.11),new Vector3(.03,g.height-.05,.02),f.yaw);
      add('tower-service-door-frames',m.trim,f.at(mid,y0+g.height+.05,.08),new Vector3(s1-s0+.16,.1,.12),f.yaw);
    }
  }

  // Low lean-to annex: profiled painted sheet walls, painted plinth, shingle roof.
  for(const [n,x] of (spec.annexes??[]).entries()){
    const f=edgeFrame(points,x.edge,base),s0=x.start*f.length,s1=x.end*f.length,w=s1-s0,mid=(s0+s1)/2,centre=f.at(mid,0,x.depth/2),ground=terrainHeight(centre.x,centre.z)-base;
    const walls=sharedWall(scene,'metal',x.wallColor),roof=paint(scene,'annex-shingle-'+x.roofColor,x.roofColor),plinthMat=x.muralBase?muralMaterial(scene):m.trim,top=ground+x.height;
    add('tower-annex-walls',walls,f.at(mid,(ground+top)/2,x.depth-.06),new Vector3(w,top-ground,.12),f.yaw);
    for(const s of [s0+.06,s1-.06])add('tower-annex-walls',walls,f.at(s,(ground+top)/2,x.depth/2),new Vector3(.12,top-ground,x.depth),f.yaw);
    add('tower-annex-plinths',plinthMat,f.at(mid,ground+.3,x.depth+.02),new Vector3(w+.1,.62,.14),f.yaw);
    for(const s of [s0-.02,s1+.02])add('tower-annex-plinths',plinthMat,f.at(s,ground+.3,x.depth/2),new Vector3(.14,.62,x.depth),f.yaw);
    for(let k=1;k<Math.round(w/1.4);k++)add('tower-annex-panel-joints',m.metal,f.at(s0+k*w/Math.round(w/1.4),(ground+top)/2+.2,x.depth+.01),new Vector3(.04,top-ground-.6,.03),f.yaw);
    const o=x.overhang??.35,r=new Mesh('tower-annex-roof-'+b.id+'-'+n,scene),vd=new VertexData();
    const c=[f.at(s0-o,top+x.roofRise,0),f.at(s1+o,top+x.roofRise,0),f.at(s1+o,top-.08,x.depth+o),f.at(s0-o,top-.08,x.depth+o)];
    vd.positions=c.flatMap(v=>v.asArray());vd.indices=[0,2,1,0,3,2];const normals:number[]=[];VertexData.ComputeNormals(vd.positions,vd.indices,normals);vd.normals=normals;vd.uvs=[0,0,w/1.5,0,w/1.5,x.depth/1.5,0,x.depth/1.5];
    vd.applyToMesh(r);roof.backFaceCulling=false;r.material=roof;r.isPickable=false;r.receiveShadows=true;meshes.push(r);
    const trim=paint(scene,'annex-red-trim','#a3342c'),edgeBeam=(p:Vector3,q:Vector3)=>{const v=q.subtract(p),l=Math.hypot(v.x,v.z);batch.add('tower-annex-roof-trim-'+trim.name,'box',trim,p.add(q).scale(.5),new Vector3(.1,.1,v.length()),Math.atan2(v.x,v.z),-Math.atan2(v.y,l));};
    edgeBeam(c[3],c[2]);edgeBeam(c[0],c[3]);edgeBeam(c[1],c[2]);
  }

  // Brick retaining/parapet walls: tops follow the original ground, bodies reach
  // the bottom of any cut, so a walled drive reads as a real slope.
  for(const wall of spec.siteWalls??[])for(const piece of wallPieces(wall)){
    batch.add('tower-site-walls-'+m.entryBrick.name,'box',m.entryBrick,new Vector3(piece.x,(piece.bottom+piece.top)/2,piece.z),new Vector3(wall.thickness,piece.top-piece.bottom,piece.len+.02),piece.yaw);
    batch.add('tower-site-wall-caps-'+m.trim.name,'box',m.trim,new Vector3(piece.x,piece.top+.03,piece.z),new Vector3(wall.thickness+.06,.06,piece.len+.02),piece.yaw);
    if(wall.ledge&&piece.ledgeTop>piece.bottom+.05){const l=wall.ledge,o=(wall.thickness+l.depth)/2;
      batch.add('tower-site-wall-ledges-'+m.trim.name,'box',m.trim,new Vector3(piece.x+piece.nx*o*l.side,(piece.ledgeBottom+piece.ledgeTop)/2,piece.z+piece.nz*o*l.side),new Vector3(l.depth,piece.ledgeTop-piece.ledgeBottom,piece.len+.02),piece.yaw);}
  }
  for(const wall of spec.siteWalls??[])if(wall.piers!==false)for(const p of [wall.points[0],wall.points.at(-1)!]){
    const bottom=terrainHeight(...p)-.25,top=originalTerrainHeight(...p)+wall.height+.12;
    batch.add('tower-site-wall-piers-'+m.entryBrick.name,'box',m.entryBrick,new Vector3(p[0],(bottom+top)/2,p[1]),new Vector3(wall.thickness+.16,top-bottom,wall.thickness+.16),0);
    batch.add('tower-site-wall-caps-'+m.trim.name,'box',m.trim,new Vector3(p[0],top+.04,p[1]),new Vector3(wall.thickness+.26,.08,wall.thickness+.26),0);
  }

  if(spec.roofRoom){
    const r=spec.roofRoom;
    batch.add('tower-roof-rooms-'+m.plinth.name,'box',m.plinth,new Vector3(r.position[0],base+height+r.height/2-.05,r.position[1]),new Vector3(r.width,r.height,r.depth),r.yaw);
    batch.add('tower-roof-room-caps-'+m.roof.name,'box',m.roof,new Vector3(r.position[0],base+height+r.height,r.position[1]),new Vector3(r.width+.3,.16,r.depth+.3),r.yaw);
  }
}


/** Split a wall polyline into ~1 m pieces sampling cut ground and original ground. */
export function wallPieces(wall:NonNullable<TowerDetail['siteWalls']>[number]){
  const out:{x:number;z:number;len:number;yaw:number;nx:number;nz:number;bottom:number;top:number;ledgeBottom:number;ledgeTop:number;a:Point;b:Point}[]=[];
  for(let i=1;i<wall.points.length;i++){
    const a=wall.points[i-1],b=wall.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len/1));
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,nx=-dz,nz=dx,yaw=Math.atan2(dx,dz);
    for(let k=0;k<n;k++){
      const p:Point=[a[0]+dx*len*k/n,a[1]+dz*len*k/n],q:Point=[a[0]+dx*len*(k+1)/n,a[1]+dz*len*(k+1)/n],x=(p[0]+q[0])/2,z=(p[1]+q[1])/2;
      const off=wall.thickness/2+.25,lowest=Math.min(...[p,q].flatMap(r=>[terrainHeight(...r),terrainHeight(r[0]+nx*off,r[1]+nz*off),terrainHeight(r[0]-nx*off,r[1]-nz*off)]));
      const top=Math.max(originalTerrainHeight(...p),originalTerrainHeight(...q))+wall.height;
      const l=wall.ledge,ledgeSide=l?.side??0,lx=x+nx*(wall.thickness/2+(l?.depth??0)/2)*ledgeSide,lz=z+nz*(wall.thickness/2+(l?.depth??0)/2)*ledgeSide,ground=terrainHeight(lx,lz);
      // The ledge only appears where the drive is actually cut below the wall.
      const cut=Math.max(0,originalTerrainHeight(lx,lz)-ground),ledge=Math.min(l?.height??0,cut*.45);
      out.push({x,z,len:len/n,yaw,nx,nz,bottom:lowest-.25,top,ledgeBottom:ground-.1,ledgeTop:ground+(ledge>=.08?ledge:-.2),a:p,b:q});
    }
  }
  return out;
}

/** Colliders for observed solid annexes and walls; walkable ramps stay surfaces. */
export function towerColliders(b:Building,year:Year){
  const spec=towerDetailAt(b,year),out:{id:string;polygon:Point[];bottom:number;top:number}[]=[];if(!spec)return out;
  const points=b.footprint;
  for(const [n,x] of (spec.annexes??[]).entries()){
    const f=edgeFrame(points,x.edge,0),s0=x.start*f.length,s1=x.end*f.length;
    const polygon=[[s0,0],[s1,0],[s1,x.depth],[s0,x.depth]].map(([s,d])=>[f.a[0]+f.dx*s+f.nx*d,f.a[1]+f.dz*s+f.nz*d] as Point);
    const bottom=Math.min(...polygon.map(p=>terrainHeight(...p)));out.push({id:b.id+'-annex-'+n,polygon,bottom:bottom-.3,top:bottom+x.height+x.roofRise});
  }
  for(const [n,wall] of (spec.siteWalls??[]).entries())for(const [i,piece] of wallPieces(wall).entries()){
    const h=wall.thickness/2,ex=(piece.b[0]-piece.a[0])/piece.len*.01,ez=(piece.b[1]-piece.a[1])/piece.len*.01;
    out.push({id:b.id+'-site-wall-'+n+'-'+i,polygon:[[piece.a[0]-ex+piece.nx*h,piece.a[1]-ez+piece.nz*h],[piece.b[0]+ex+piece.nx*h,piece.b[1]+ez+piece.nz*h],[piece.b[0]+ex-piece.nx*h,piece.b[1]+ez-piece.nz*h],[piece.a[0]-ex-piece.nx*h,piece.a[1]-ez-piece.nz*h]],bottom:piece.bottom,top:piece.top});
  }
  return out;
}

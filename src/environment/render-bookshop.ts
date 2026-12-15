import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {CreateBoxVertexData} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import {CreateCylinderVertexData} from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import {CreateSphereVertexData} from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Matrix,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {bookshopMaterials} from './bookshop-materials';
import type {Batches} from './batch';
import type {SquareModel} from './bookshop-square';
import type {Point} from '../world/types';
import earcut from 'earcut';

function relief(profile:Point[],depth:number){
  const vd=new VertexData(),positions:number[]=[],indices:number[]=[],uvs:number[]=[],normals:number[]=[];
  const triangles=earcut(profile.flat()),n=profile.length;
  for(const z of [-depth/2,depth/2])for(const [x,y] of profile){positions.push(x,y,z);uvs.push(x,y);}
  for(let i=0;i<triangles.length;i+=3){
    const [a,b,c]=triangles.slice(i,i+3);
    indices.push(a,b,c,n+c,n+b,n+a);
  }
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,i+n,j,j,i+n,j+n);}
  VertexData.ComputeNormals(positions,indices,normals);
  vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;
  return vd;
}

/** Static masonry and planks use physical UVs on all six faces. Painted parts
 * share one material and draw call, with individual colours on the vertices. */
export function renderBookshop(scene:Scene,square:SquareModel,finish:ReturnType<typeof bookshopMaterials>,batches:Batches,prefix='bookshop-'){
  const groups=new Map<string,VertexData[]>();
  for(const p of square.parts){
    if(p.kind==='plane'){
      batches.add('bookshop-'+p.mat,p.kind,finish.get(p.mat),Vector3.FromArray(p.at),Vector3.FromArray(p.size),p.yaw,p.pitch);
      continue;
    }
    const [width,height,depth]=p.size;
    const rect=(w:number,h:number)=>new Vector4(0,0,w/2,h/2);
    const front=rect(width,height),side=rect(depth,height),top=rect(width,depth);
    const vd=p.profile?relief(p.profile,depth):
      p.kind==='sphere'?CreateSphereVertexData({diameterX:width,diameterY:height,diameterZ:depth,segments:width>1.5&&p.mat==='slate'?8:1,dedupTopBottomIndices:true}):
      p.kind==='cylinder'?CreateCylinderVertexData({height,diameter:width,tessellation:width>2?40:8}):
      CreateBoxVertexData({width,height,depth,faceUV:[front,front,side,side,top,top]});
    const tint=finish.tint(p.mat),key=tint?'paint':p.mat;
    if(tint){
      const colours:number[]=[];
      for(let i=0;i<vd.positions!.length;i+=3){
        const shade=p.kind==='sphere'?.83+.35*vd.positions![i+1]/height:1;
        colours.push(shade*tint.r,shade*tint.g,shade*tint.b,1);
      }
      vd.colors=colours;
    }
    const m=Matrix.RotationYawPitchRoll(p.yaw,p.pitch,0);
    m.setTranslationFromFloats(p.at[0],p.at[1],p.at[2]);vd.transform(m);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(vd);
  }
  for(const [key,[first,...rest]] of groups){
    const mesh=new Mesh(prefix+key,scene);
    first.merge(rest).applyToMesh(mesh);mesh.material=finish.get(key);
    mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();
    batches.meshes.push(mesh);
  }
}

import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Landmark,Point} from '../world/types';
import {terrainHeight} from '../world/math';

/** Water stands just below the lowest point of the drawn bank. */
export const pondLevel=(l:Landmark)=>Math.min(...l.points!.map(p=>terrainHeight(...p)))-(l.elevation??.15);
/** Waterline: from the centre towards the bank until the (cut) ground rises above the water. */
export function pondShore(l:Landmark,margin=0):Point[]{
  const level=pondLevel(l),[cx,cz]=l.position,sides=36;
  return Array.from({length:sides},(_,k)=>{
    const a=k/sides*Math.PI*2,ux=Math.cos(a),uz=Math.sin(a);
    let r=1;
    while(r<80&&terrainHeight(cx+ux*r,cz+uz*r)<level)r+=.25;
    return [cx+ux*(r+margin),cz+uz*(r+margin)] as Point;
  });
}
export function pondMesh(scene:Scene,l:Landmark,material:StandardMaterial):Mesh{
  const ring=pondShore(l,.5),y=pondLevel(l),mesh=new Mesh(l.id,scene),data=new VertexData();
  data.positions=[l.position[0],y,l.position[1],...ring.flatMap(p=>[p[0],y,p[1]])];
  data.normals=Array.from({length:ring.length+1},()=>[0,1,0]).flat();
  data.indices=ring.flatMap((_,i)=>[0,i+1,(i+1)%ring.length+1]);
  data.applyToMesh(mesh);
  mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();
  return mesh;
}

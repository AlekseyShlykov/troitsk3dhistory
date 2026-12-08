import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';

/** Retain exact triangles, UVs and vertex normals, but let frustum culling
 * reject distant terrain/paving tiles instead of drawing one citywide mesh. */
export function chunkGround(mesh:Mesh,cell=96):Mesh[]{
 const positions=mesh.getVerticesData('position'),indices=mesh.getIndices();
 if(!positions||!indices||indices.length<18000)return [mesh];
 const channels=['position','normal','uv','color'].map(kind=>({kind,size:kind==='uv'?2:kind==='color'?4:3,data:mesh.getVerticesData(kind)})).filter(c=>c.data);
 const groups=new Map<string,{indices:number[];vertices:Map<number,number>;channels:number[][]}>();
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const key=Math.floor((positions[a]+positions[b]+positions[c])/(3*cell))+':'+Math.floor((positions[a+2]+positions[b+2]+positions[c+2])/(3*cell));
  let group=groups.get(key);if(!group)groups.set(key,group={indices:[],vertices:new Map(),channels:channels.map(()=>[])});
  for(let j=0;j<3;j++){
   const old=indices[i+j];let vertex=group.vertices.get(old);
   if(vertex===undefined){vertex=group.vertices.size;group.vertices.set(old,vertex);for(let k=0;k<channels.length;k++){const channel=channels[k];for(let n=0;n<channel.size;n++)group.channels[k].push(channel.data![old*channel.size+n]);}}
   group.indices.push(vertex);
  }
 }
 if(groups.size===1)return [mesh];
 const result:Mesh[]=[];
 for(const [key,group] of groups){
  const tile=new Mesh(mesh.name+'-cell-'+key,mesh.getScene()),vd=new VertexData();
  for(let i=0;i<channels.length;i++)vd.set(group.channels[i],channels[i].kind);
  vd.indices=group.indices;vd.applyToMesh(tile);tile.material=mesh.material;tile.receiveShadows=mesh.receiveShadows;tile.isPickable=mesh.isPickable;tile.freezeWorldMatrix();result.push(tile);
 }
 mesh.dispose(false,false);return result;
}

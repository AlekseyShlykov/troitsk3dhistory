import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Color3} from '@babylonjs/core/Maths/math.color';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Material} from '@babylonjs/core/Materials/material';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Batches,type Kind} from '../environment/batch';
import {recipeOf,type Recipe} from '../environment/materials';
import type {GroundStrip} from '../environment/surfaces';
import type {Collider} from '../player/collision';
import type {AuthoredTower,ImportedHouse} from './houses';
import {blockStride,fadeOf,type BlockShape} from './upload';
import type {Year} from './types';

/** Houses of one part of the city, finished by the build: the game only paints and places them.
 * Places are whole 1/4096 m, as exact as single precision is out there; pictures 1/4096 of a repeat. */
export const FINE=4096;
const TURN=65536,TINT=1024;
/** x y z, direction, picture, second picture, colour, corners; then trim by the piece: place, size and turns, tint. */
const STRIDES=[3,3,2,2,4,1,8,3];

/** What differs from the paint as its maker leaves it. */
export interface Look {name?:string;cull?:boolean;alpha?:number;shine?:number[];power?:number;glow?:number[];z?:number}
/** Paint of the whole city is known by its name there, any other by its recipe. */
export interface Paint {made:Recipe;look?:Look}
interface PackedMesh {name:string;paint:number;points:number;corners:number;uv2?:1;tinted?:1;receive?:1;pick?:1;fade?:number;meta?:unknown}
interface PackedBatch {name:string;kind:Kind;paint:number;count:number;tinted?:1}
export interface HouseHeader {
  year:Year;key:string;/** Whose houses these are. */ ids:string[];
  paints:Paint[];meshes:PackedMesh[];batches:PackedBatch[];walls:[string,number[]][];
  colliders:Collider[];tops:GroundStrip[];imported:ImportedHouse[];towers:AuthoredTower[];
  columns:{count:number;planes:number}[];
}
export interface HousePack extends HouseHeader {/** Not unfolded yet: that is done in steps when the houses are set down. */ packed:Uint8Array[]}

/** Steps between neighbours, folded to small positive numbers and laid out byte by byte: most
 * bytes are then zero, and those of one kind stand together. Loses nothing. */
export function encode(values:Int32Array,stride:number){
  const n=values.length,rows=n/stride,steps=new Uint32Array(n);let most=0;
  if(rows%1)throw Error('Column of houses is not whole');
  for(let c=0,k=0;c<stride;c++)for(let i=c,last=0;i<n;i+=stride,k++){
    const d=values[i]-last|0;last=values[i];steps[k]=d<<1^d>>31;most=Math.max(most,steps[k]);
  }
  const planes=most>0xffffff?4:most>0xffff?3:most>0xff?2:most?1:0,bytes=new Uint8Array(planes*n);
  for(let p=0;p<planes;p++)for(let k=0;k<n;k++)bytes[p*n+k]=steps[k]>>>8*p;
  return {planes,bytes};
}
export function decode(bytes:Uint8Array,count:number,stride:number,planes:number){
  const steps=decoding(bytes,count,stride,planes);
  for(;;){const {done,value}=steps.next();if(done)return value;}
}
/** So many numbers are unfolded in a step: a millisecond or two. */
const STEP=48000;
function* decoding(bytes:Uint8Array,count:number,stride:number,planes:number):Generator<void,Int32Array>{
  const out=new Int32Array(count),rows=count/stride,second=count,third=2*count,fourth=3*count;
  if(planes)for(let c=0;c<stride;c++)for(let row=0,last=0;row<rows;){
    let k=c*rows+row,i=c+row*stride;row=Math.min(rows,row+STEP);const end=c*rows+row;
    if(planes===1)for(;k<end;k++,i+=stride){const x=bytes[k];out[i]=last=(x>>>1^-(x&1))+last|0;}
    else if(planes===2)for(;k<end;k++,i+=stride){const x=bytes[k]|bytes[k+second]<<8;out[i]=last=(x>>>1^-(x&1))+last|0;}
    else for(;k<end;k++,i+=stride){const x=bytes[k]|bytes[k+second]<<8|bytes[k+third]<<16|(planes>3?bytes[k+fourth]<<24:0);out[i]=last=(x>>>1^-(x&1))+last|0;}
    if(rows>STEP/4)yield;
  }
  return out;
}

/** Notes trim down instead of building it. */
export class NotedBatches extends Batches{
  readonly runs=new Map<string,{name:string;kind:Kind;material:Material;places:number[];tints?:number[]}>();
  add(key:string,kind:Kind,mat:Material,p:Vector3,scale:Vector3,yaw=0,pitch=0,tint?:Color3){
    const id=[key,kind,mat.uniqueId,Boolean(tint)].join('|');let run=this.runs.get(id);
    if(!run)this.runs.set(id,run={name:key,kind,material:mat,places:[],...tint&&{tints:[]}});
    for(const v of [p.x,p.y,p.z,scale.x,scale.y,scale.z])run.places.push(Math.round(v*FINE));
    run.places.push(Math.round(yaw*TURN),Math.round(pitch*TURN));
    if(tint)run.tints!.push(...[tint.r,tint.g,tint.b].map(v=>Math.round(v*TINT)));
  }
}

const colours=(c:{r:number;g:number;b:number})=>[c.r,c.g,c.b].map(v=>Math.round(v*1e4)/1e4);
const look=(m:StandardMaterial):Required<Look>=>({name:m.name,cull:m.backFaceCulling,alpha:m.alpha,shine:colours(m.specularColor),power:m.specularPower,glow:colours(m.emissiveColor),z:m.zOffset});
/** Write one part of the city down. `fresh` makes the same paint anew, to see what the houses changed in it. */
export function packHouses(year:Year,key:string,ids:string[],built:{meshes:Mesh[];batches:NotedBatches;walls:Map<string,Mesh[]>}&Pick<HouseHeader,'colliders'|'tops'|'imported'|'towers'>,
  city:Record<string,StandardMaterial>,fresh:(made:Recipe)=>StandardMaterial){
  const paints:Paint[]=[],numbers=new Map<Material,number>(),shared=new Map<Material,string>(Object.entries(city).map(([k,m])=>[m,k]));
  const paintOf=(m:Material|null,where:string)=>{
    if(!m)throw Error('Nothing is painted on '+where);
    let at=numbers.get(m);if(at!==undefined)return at;
    const made:Recipe|undefined=shared.has(m)?['city',shared.get(m)!]:recipeOf(m);if(!made)throw Error('No recipe for '+m.name+' on '+where);
    const plain=look(fresh(made)),now=look(m as StandardMaterial),changed=Object.fromEntries(Object.entries(now).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(plain[k as keyof Look])));
    numbers.set(m,at=paints.length);paints.push({made,...Object.keys(changed).length&&{look:changed}});return at;
  };
  const columns:number[][]=STRIDES.map(()=>[]),[xyz,normal,uv,uv2,tint,corner,place,shade]=columns,seat=new Map<Mesh,number>(),meshes:PackedMesh[]=[];
  const point=new Vector3();
  for(const mesh of built.meshes){
    seat.set(mesh,meshes.length);
    const p=mesh.getVerticesData('position')??[],n=mesh.getVerticesData('normal'),t=mesh.getVerticesData('uv'),t2=mesh.getVerticesData('uv2'),c=mesh.getVerticesData('color'),faces=mesh.getIndices()??[];
    if(p.length&&!n)throw Error('No directions on '+mesh.name);
    const m=mesh.computeWorldMatrix(true),turned=!m.equals(Matrix.IdentityReadOnly);
    for(let i=0;i<p.length;i+=3){
      point.set(p[i],p[i+1],p[i+2]);if(turned)Vector3.TransformCoordinatesToRef(point,m,point);
      xyz.push(Math.round(point.x*FINE),Math.round(point.y*FINE),Math.round(point.z*FINE));
      point.set(n![i],n![i+1],n![i+2]);if(turned)Vector3.TransformNormalToRef(point,m,point);
      if(point.lengthSquared()>0)point.normalize();
      normal.push(Math.round(point.x*127),Math.round(point.y*127),Math.round(point.z*127));
    }
    for(let i=0;i<p.length/3*2;i++)uv.push(Math.round((t?.[i]??0)*FINE));
    for(const v of t2??[])uv2.push(Math.round(v*FINE));
    for(const v of c??[])tint.push(Math.round(Math.min(1,v)*255));
    for(const v of faces)corner.push(v);
    const fade=fadeOf(mesh);
    meshes.push({name:mesh.name,paint:paintOf(mesh.material,mesh.name),points:p.length/3,corners:faces.length,...t2&&{uv2:1},...c&&{tinted:1},...mesh.receiveShadows&&{receive:1},...mesh.isPickable&&{pick:1},...fade&&{fade},...mesh.metadata&&{meta:mesh.metadata}});
  }
  const batches=[...built.batches.runs.values()].map(({name,kind,material,places,tints}):PackedBatch=>{
    for(const v of places)place.push(v);for(const v of tints??[])shade.push(v);
    return {name,kind,paint:paintOf(material,name),count:places.length/8,...tints&&{tinted:1}};
  });
  if(built.tops.some(t=>t.surfaceUV))throw Error('A deck of a house has a picture of its own');
  const short=<T>(v:T):T=>JSON.parse(JSON.stringify(v,(_,x)=>typeof x==='number'?Math.round(x*1e4)/1e4:x));
  const done=columns.map((c,i)=>({count:c.length,...encode(Int32Array.from(c),STRIDES[i])}));
  const header:HouseHeader={year,key,ids,paints,meshes,batches,walls:[...built.walls].map(([id,list])=>[id,list.map(m=>seat.get(m)!)]),
    colliders:short(built.colliders),tops:short(built.tops),imported:built.imported,towers:built.towers,columns:done.map(({count,planes})=>({count,planes}))};
  const text=new TextEncoder().encode(JSON.stringify(header)),out=new Uint8Array(4+text.length+done.reduce((s,c)=>s+c.bytes.length,0));
  new DataView(out.buffer).setUint32(0,text.length,true);out.set(text,4);
  let at=4+text.length;for(const {bytes} of done){out.set(bytes,at);at+=bytes.length;}
  return out;
}
export function openHouses(bytes:Uint8Array,year:Year,key:string):HousePack{
  const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true),header:HouseHeader=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)));
  if(header.year!==year||header.key!==key||header.columns.length!==STRIDES.length)throw Error('Houses of another place: '+key);
  let at=4+size;
  const packed=header.columns.map(({count,planes})=>bytes.subarray(at,at+=count*planes));
  if(at!==bytes.length)throw Error('Houses are incomplete: '+key);
  return {...header,packed};
}
/** Unfold the numbers of a pack, a column a step. */
export function* unfold({packed,columns}:HousePack):Generator<void,Int32Array[]>{
  const places:Int32Array[]=[];
  for(const [i,{count,planes}] of columns.entries()){places.push(yield* decoding(packed[i],count,STRIDES[i],planes));if(count>12000)yield;}
  return places;
}
/** Give a fresh paint the changes that were noted down. */
export function dress(m:StandardMaterial,l:Look={}){
  if(l.name!==undefined)m.name=l.name;if(l.cull!==undefined)m.backFaceCulling=l.cull;if(l.alpha!==undefined)m.alpha=l.alpha;
  if(l.shine)m.specularColor.set(l.shine[0],l.shine[1],l.shine[2]);if(l.power!==undefined)m.specularPower=l.power;
  if(l.glow)m.emissiveColor.set(l.glow[0],l.glow[1],l.glow[2]);if(l.z!==undefined)m.zOffset=l.z;
  return m;
}
/** Hang the trim of a pack among the other batches of its sector. */
export function* placeTrim(pack:HousePack,places:Int32Array[],paint:(n:number)=>Material,batches:Batches):Generator<void,void>{
  const place=places[6],shade=places[7];let at=0,tinted=0,n=0;
  for(const {name,kind,paint:colour,count,tinted:own} of pack.batches){
    batches.addPlaced(name,kind,paint(colour),count,(i,out)=>{const k=(at+i)*8;for(let j=0;j<6;j++)out[j]=place[k+j]/FINE;out[6]=place[k+6]/TURN;out[7]=place[k+7]/TURN;},
      own?(i,out)=>{for(let j=0;j<3;j++)out[j]=shade[(tinted+i)*3+j]/TINT;}:undefined);
    at+=count;if(own)tinted+=count;
    if((n+=count)>6000){n=0;yield;}
  }
}
/** So many bytes of corners go to the graphics card together. */
const BLOCK=1<<20;
/** Meshes of a pack, ready for the graphics card: the corners of many stand in one block. */
export function* packedBlocks({meshes}:HousePack,places:Int32Array[]):Generator<{bytes:ArrayBuffer;meshes:(BlockShape&{mesh:PackedMesh})[]},void>{
  const [xyz,normal,uv,uv2,tint,corner]=places;let p=0,i=0,q=0,c=0;
  for(let first=0;first<meshes.length;){
    let size=0,end=first;while(end<meshes.length&&(size<BLOCK||end===first)){const m=meshes[end++];size+=m.points*blockStride(m);}
    const bytes=new ArrayBuffer(size),floats=new Float32Array(bytes),small=new Int8Array(bytes),done:(BlockShape&{mesh:PackedMesh})[]=[];let at=0;
    for(;first<end;first++){
      const mesh=meshes[first],{points,corners}=mesh,stride=blockStride(mesh),box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
      for(let k=0,o=at;k<points;k++,o+=stride){
        const f=o>>2,a=(p+k)*3;
        for(let j=0;j<3;j++){const v=floats[f+j]=xyz[a+j]/FINE;if(v<box[j])box[j]=v;if(v>box[j+3])box[j+3]=v;small[o+12+j]=normal[a+j];}
        floats[f+4]=uv[(p+k)*2]/FINE;floats[f+5]=uv[(p+k)*2+1]/FINE;
        if(mesh.uv2){floats[f+6]=uv2[(q+k)*2]/FINE;floats[f+7]=uv2[(q+k)*2+1]/FINE;}
        if(mesh.tinted)for(let j=0,t=o+stride-4;j<4;j++)small[t+j]=tint[(c+k)*4+j];
      }
      const slice=corner.subarray(i,i+corners),indices=points<65535?Uint16Array.from(slice):Uint32Array.from(slice);
      done.push({mesh,at,points,uv2:mesh.uv2,tinted:mesh.tinted,indices,box});
      at+=points*stride;p+=points;i+=corners;if(mesh.uv2)q+=points;if(mesh.tinted)c+=points;
    }
    yield {bytes,meshes:done};
  }
}

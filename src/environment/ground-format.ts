import type {Chunk,PackedGround} from './packed-ground';
import type {Year} from '../world/types';

/** One sector of finished ground. Positions are whole 1/4096 m: exact in single precision
 * anywhere on the map, and half the size of doubles. */
export interface Header {year:Year;sector:string;chunks:Chunk[];lengths:number[]}
export const GRID=4096;
/** Sideways parts of a unit normal; the upward part follows from them. */
export const SLOPE=16384;
/** x y z of the paving, x y z of the lawn, slope of the lawn, own texture coordinates,
 * corners of the paving, corners of the lawn, one byte per face. Zero: stored as it is. */
const strides=[3,3,2,0,1,1,0];
export type Columns=[Int32Array,Int32Array,Int32Array,Float32Array,Uint32Array,Uint32Array,Uint8Array];

/** Transpose the bytes of successive differences: neighbouring points differ in the low bytes only,
 * so the columns of high bytes compress to nothing. Works on integers and loses no bits. */
export function transpose(input:Uint8Array,field:number,encode:boolean){
  const stride=strides[field];
  if(!stride)return input;
  const n=input.length/4;
  if(n%stride!==0)throw Error('Ground column alignment');
  const result=new Uint8Array(input.length);
  const bytes=encode?result:input;
  const ints=encode?new Int32Array(input.buffer,input.byteOffset,n):new Int32Array(result.buffer);
  for(let col=0;col<stride;col++){
    let last=0,k=col*(n/stride);
    for(let i=col;i<n;i+=stride,k++){
      if(encode){
        let x=ints[i]-last|0;last=ints[i];
        x=x<<1^x>>31;
        bytes[k]=x;bytes[k+n]=x>>>8;bytes[k+2*n]=x>>>16;bytes[k+3*n]=x>>>24;
      }else{
        const x=bytes[k]|bytes[k+n]<<8|bytes[k+2*n]<<16|bytes[k+3*n]<<24;
        last=ints[i]=(x>>>1^-(x&1))+last|0;
      }
    }
  }
  return result;
}

/** Bytes of a sector as they are published, before compression. */
export function pack(year:Year,sector:string,chunks:Chunk[],columns:Columns){
  const header:Header={year,sector,chunks,lengths:columns.map(c=>c.byteLength)};
  const text=new TextEncoder().encode(JSON.stringify(header)),start=Math.ceil((text.length+4)/8)*8;
  // Every column starts on a whole word: the flags, in single bytes, come last.
  const out=new Uint8Array(start+header.lengths.reduce((a,b)=>a+b,0));
  new DataView(out.buffer).setUint32(0,text.length,true);out.set(text,4);
  let offset=start;
  columns.forEach((c,i)=>{out.set(transpose(new Uint8Array(c.buffer,c.byteOffset,c.byteLength),i,true),offset);offset+=c.byteLength;});
  return out;
}

export function columnsOf(bytes:Uint8Array,year:Year,sector:string):{chunks:Chunk[];columns:Columns}{
  const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true);
  const header:Header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)));
  if(header.year!==year||header.sector!==sector||header.lengths.length!==strides.length)throw Error('Ground snapshot mismatch');
  let offset=Math.ceil((size+4)/8)*8;
  const fields=header.lengths.map((length,i)=>{
    if(!Number.isSafeInteger(length)||length<0||offset+length>bytes.length)throw Error('Ground field length');
    const data=bytes.subarray(offset,offset+length);offset+=length;
    return transpose(data,i,false);
  });
  if(offset!==bytes.length)throw Error('Ground snapshot size');
  const words=(b:Uint8Array)=>[b.buffer,b.byteOffset,b.length/4] as [ArrayBuffer,number,number];
  const [xyz,lawn,slope,uv,refs,triangles,flags]=fields;
  return {chunks:header.chunks,columns:[new Int32Array(...words(xyz)),new Int32Array(...words(lawn)),new Int32Array(...words(slope)),
    new Float32Array(...words(uv)),new Uint32Array(...words(refs)),new Uint32Array(...words(triangles)),flags]};
}

/** From whole numbers to metres and directions for the graphics card and for walking. */
export function openGround(year:Year,sector:string,chunks:Chunk[],[xyz,lawn,slope,uv,refs,triangles,flags]:Columns):PackedGround{
  const metres=(v:Int32Array)=>{const out=new Float32Array(v.length);for(let i=0;i<v.length;i++)out[i]=v[i]/GRID;return out;};
  const normals=new Int16Array(slope.length/2*4);
  for(let i=0,k=0;i<slope.length;i+=2,k+=4){
    const x=slope[i]/SLOPE,z=slope[i+1]/SLOPE;
    normals[k]=Math.round(x*32767);normals[k+1]=Math.round(Math.sqrt(Math.max(0,1-x*x-z*z))*32767);normals[k+2]=Math.round(z*32767);
  }
  return {year,sector,chunks,xyz:metres(xyz),refs,uv,terrain:metres(lawn),normals,triangles,flags};
}

export function unpack(bytes:Uint8Array,year:Year,sector:string):PackedGround{
  const {chunks,columns}=columnsOf(bytes,year,sector);
  return openGround(year,sector,chunks,columns);
}

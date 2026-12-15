import type {Chunk,PackedGround} from './packed-ground';
import type {Year} from '../world/types';

export interface Header {year:Year;chunks:Chunk[];lengths:number[];world:string;dem:string;edits:string}
const strides=[6,0,0,1,1,0];

/** Transpose the bytes of successive coordinates and delta-code the indices.
 * Both transforms operate on integer bits, including the low bits of doubles. */
export function transpose(input:Uint8Array,field:number,encode:boolean){
  const stride=strides[field];
  if(!stride)return input;
  const n=input.length/4;
  if(n%stride!==0)throw Error('Ground column alignment');
  const result=new Uint8Array(input.length);
  const bytes=encode?result:input;
  const ints=encode?new Uint32Array(input.buffer,input.byteOffset,n):new Uint32Array(result.buffer);
  const signed=field===3||field===4;
  for(let col=0;col<stride;col++){
    let last=0,k=col*(n/stride);
    for(let i=col;i<n;i+=stride,k++){
      if(encode){
        let x=ints[i]-last;last=ints[i];
        if(signed)x=x<<1^x>>31;
        bytes[k]=x;bytes[k+n]=x>>>8;bytes[k+2*n]=x>>>16;bytes[k+3*n]=x>>>24;
      }else{
        let x=bytes[k]|bytes[k+n]<<8|bytes[k+2*n]<<16|bytes[k+3*n]<<24;
        if(signed)x=x>>>1^-(x&1);
        last=ints[i]=(x+last)>>>0;
      }
    }
  }
  return result;
}

/** Consumes the decompressed bytes in place. All six columns share this
 * buffer after decoding, so caching an era doesn't retain encoded copies. */
export function unpack(bytes:Uint8Array,year:Year,world:string,dem:string,edits:string):PackedGround{
  const headerSize=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true);
  const header:Header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+headerSize)));
  if(header.year!==year||header.world!==world||header.dem!==dem||header.edits!==edits||header.lengths.length!==6)throw Error('Ground snapshot mismatch');
  let offset=Math.ceil((headerSize+4)/8)*8;
  const fields=header.lengths.map((len,i)=>{
    if(!Number.isSafeInteger(len)||len<0||offset+len>bytes.length)throw Error('Ground field length');
    const data=bytes.subarray(offset,offset+len);
    const decoded=transpose(data,i,false);
    if(decoded!==data)data.set(decoded);
    offset+=len;
    return data;
  });
  if(offset!==bytes.length)throw Error('Ground snapshot size');
  const [xyz,terrain,uv,refs,triangles,flags]=fields;
  return {year,chunks:header.chunks,xyz:new Float64Array(xyz.buffer,xyz.byteOffset,xyz.length/8),
    terrain:new Float64Array(terrain.buffer,terrain.byteOffset,terrain.length/8),uv:new Float32Array(uv.buffer,uv.byteOffset,uv.length/4),
    refs:new Uint32Array(refs.buffer,refs.byteOffset,refs.length/4),triangles:new Uint32Array(triangles.buffer,triangles.byteOffset,triangles.length/4),flags};
}

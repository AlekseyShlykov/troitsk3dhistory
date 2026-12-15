import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {addPaving,PackedHeights,type PackedGround} from '../src/environment/packed-ground';
import {unpack,transpose} from '../src/environment/ground-format';
import {stripHeight,type GroundStrip} from '../src/environment/surfaces';
import {pavingArrays} from '../src/environment/generator';

const strip:GroundStrip={points:[[-1,-1],[1,-1],[-1,1],[1,1]],heights:[.23,.56,.67,.91],bounds:[-1,-1,1,1]};
const xyz=Float64Array.from(strip.points.flatMap(([x,z],i)=>[x,strip.heights[i],z]));
describe('compiled terrain',()=>{
  it('preserves coordinate and index bits including signs and long jumps',()=>{
    for(const field of [0,1,2,3,4,5]){
      const raw=Uint8Array.from({length:24*31},(_,i)=>(i**3*113+i*9)%256);
      expect(transpose(transpose(raw,field,true),field,false)).toEqual(raw);
    }
  });
  it('keeps only the decoded buffer for all columns in a cached year',()=>{
    const fields=[xyz,new Float64Array([2,.4,6,2,.3,2,7,.2,6]),new Float32Array([0,.5]),
      new Uint32Array([0,1,2,3]),new Uint32Array([2,1,0]),new Uint8Array([0])];
    const meta=new TextEncoder().encode(JSON.stringify({year:2005,world:'w',edits:'a',dem:'e',chunks:[],
      lengths:fields.map(f=>f.byteLength)}));
    let offset=Math.ceil((meta.length+4)/8)*8;
    const raw=new Uint8Array(offset+fields.reduce((n,f)=>n+f.byteLength,0));
    new DataView(raw.buffer).setUint32(0,meta.length,true);raw.set(meta,4);
    fields.forEach((f,i)=>{raw.set(transpose(new Uint8Array(f.buffer),i,true),offset);offset+=f.byteLength;});
    const pack=unpack(raw,2005,'w','e','a');
    [pack.xyz,pack.terrain,pack.uv,pack.refs,pack.triangles,pack.flags].forEach((value,i)=>{
      expect(value).toEqual(fields[i]);
      expect(value.buffer).toBe(raw.buffer);
    });
  });
  it('rejects a pack when a saved edit, elevation, data set or requested year differs',()=>{
    const meta=new TextEncoder().encode(JSON.stringify({year:1985,world:'world',edits:'a',dem:'dem',chunks:[],lengths:[0,0,0,0,0,0]}));
    const bytes=new Uint8Array(Math.ceil((4+meta.length)/8)*8);
    new DataView(bytes.buffer).setUint32(0,meta.length,true);bytes.set(meta,4);
    expect(unpack(bytes,1985,'world','dem','a').year).toEqual(1985);
    expect(()=>unpack(bytes,2005,'world','dem','a')).toThrow();
    expect(()=>unpack(bytes,1985,'other','dem','a')).toThrow();
    expect(()=>unpack(bytes,1985,'world','other','a')).toThrow();
    expect(()=>unpack(bytes,1985,'world','dem','b')).toThrow();
    expect(()=>unpack(bytes.slice(0,-1),1985,'world','dem','a')).toThrow();
  });
  it('keeps the original sloped diagonal, shared edges and triangle clipping',()=>{
    for(const triangle of [true,false]){
      const heights=new PackedHeights(xyz,new Uint32Array([0,1,2,3]));
      heights.add(0,triangle);
      const q=triangle?{...strip,points:strip.points.map((p,i)=>i===3?strip.points[2]:p)}:strip;
      for(let x=-1.25;x<=1.25;x+=.125)for(let z=-1.25;z<=1.25;z+=.125){
        expect(heights.height(x,z)).toEqual(stripHeight(q,x,z)??-Infinity);
      }
    }
  });
  it('keeps the same UVs and vertex positions on a raised strip and its four rims',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),mat=new StandardMaterial('paving',scene),meshes:Mesh[]=[];
    const packed:PackedGround={year:2005,flags:new Uint8Array([0,2,2,2,2]),xyz,
      // The input is clockwise. Bake reverses the shared diagonal along
      // with its UVs for upward normals and preserves the same two planes.
      refs:new Uint32Array([0,2,1,3,0,2,2,3,3,1,1,0]),uv:new Float32Array([0,.5,0,.5,0,.5,0,.5]),
      chunks:[{key:'0:0',material:'sidewalk',faces:5,vertices:20,indices:30}],
      terrain:new Float64Array(),triangles:new Uint32Array()};
    const heights=addPaving(scene,meshes,packed,()=>mat),live=pavingArrays('sample',[strip],true);
    expect(meshes[0].getVerticesData('position')).toEqual(new Float32Array(live.positions));
    expect(meshes[0].getVerticesData('uv')).toEqual(new Float32Array(live.uvs));
    expect(Array.from(meshes[0].getIndices()!)).toEqual(live.indices);
    const normals=meshes[0].getVerticesData('normal')!;
    for(let i=0;i<4;i++)expect(normals[i*3+1]).toBeGreaterThan(0);
    for(const x of [-.7,0,.4])for(const z of [-.2,.1,.9])expect(heights.height(x,z)).toBeCloseTo(stripHeight(strip,x,z)!,10);
    expect(heights.height(0,0)).toEqual(stripHeight(strip,0,0));
    expect(heights.height(2,1)).toBe(-Infinity);
    scene.dispose();engine.dispose();
  });
});

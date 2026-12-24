import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {addPaving,addTerrain,pavingHeights,PackedHeights,type PackedGround} from '../src/environment/packed-ground';
import {columnsOf,GRID,pack,SLOPE,transpose,unpack,type Columns} from '../src/environment/ground-format';
import {stripHeight,type GroundStrip} from '../src/environment/surfaces';
import {pavingArrays} from '../src/environment/generator';

// Heights are whole steps of the grid, as in a finished sector.
const heights=[.23,.56,.67,.91].map(h=>Math.round(h*GRID)/GRID);
const strip:GroundStrip={points:[[-1,-1],[1,-1],[-1,1],[1,1]],heights,bounds:[-1,-1,1,1]};
const xyz=Float32Array.from(strip.points.flatMap(([x,z],i)=>[x,strip.heights[i],z]));
const nothing=():Columns=>[new Int32Array(),new Int32Array(),new Int32Array(),new Float32Array(),new Uint32Array(),new Uint32Array(),new Uint8Array()];
describe('compiled ground of a sector',()=>{
  it('preserves coordinate and index bits including signs and long jumps',()=>{
    for(const field of [0,1,2,3,4,5,6]){
      const raw=Uint8Array.from({length:24*31},(_,i)=>(i**3*113+i*9)%256);
      expect(transpose(transpose(raw,field,true),field,false)).toEqual(raw);
    }
  });
  it('returns every column bit for bit, and metres and directions from them',()=>{
    const columns:Columns=[Int32Array.from([1,-2,3,4*GRID,5,-GRID]),Int32Array.from([0,GRID,0,GRID,GRID,0,0,GRID,-GRID]),
      Int32Array.from([0,0,SLOPE/2,0,0,-SLOPE/2]),new Float32Array([0,.5]),new Uint32Array([0,1,1,0]),new Uint32Array([2,1,0]),new Uint8Array([3])];
    const chunks=[{material:'asphalt',key:'0:0',faces:1,vertices:3,indices:3}],bytes=pack(2005,'0:-1',chunks,columns),back=columnsOf(bytes,2005,'0:-1');
    expect(back.chunks).toEqual(chunks);expect(back.columns).toEqual(columns);
    const ground=unpack(bytes,2005,'0:-1');
    expect([...ground.xyz.slice(3)]).toEqual([4,5/GRID,-1]);expect([...ground.terrain.slice(0,3)]).toEqual([0,1,0]);
    for(let i=0;i<3;i++){
      const n=[0,1,2].map(j=>ground.normals[i*4+j]/32767);
      expect(Math.hypot(...n)).toBeCloseTo(1,3);expect(n[0]).toBeCloseTo(columns[2][i*2]/SLOPE,4);expect(n[2]).toBeCloseTo(columns[2][i*2+1]/SLOPE,4);
    }
  });
  it('rejects another year, another sector and a file that was cut short',()=>{
    const bytes=pack(1985,'2:3',[],nothing());
    expect(unpack(bytes,1985,'2:3').year).toBe(1985);
    expect(()=>unpack(bytes,2005,'2:3')).toThrow();
    expect(()=>unpack(bytes,1985,'3:2')).toThrow();
    expect(()=>unpack(bytes.slice(0,-1),1985,'2:3')).toThrow();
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
    const ground:PackedGround={year:2005,sector:'0:0',flags:new Uint8Array([0,2,2,2,2]),xyz,
      // The input is clockwise. Bake reverses the shared diagonal along
      // with its UVs for upward normals and preserves the same two planes.
      refs:new Uint32Array([0,2,1,3,0,2,2,3,3,1,1,0]),uv:new Float32Array([0,.5,0,.5,0,.5,0,.5]),
      chunks:[{key:'0:0',material:'sidewalk',faces:5,vertices:20,indices:30}],
      terrain:new Float32Array(),normals:new Int16Array(),triangles:new Uint32Array()};
    for(const _ of addPaving(scene,meshes,ground,()=>mat));
    const walk=pavingHeights(ground),live=pavingArrays('sample',[strip],true);
    expect(meshes).toHaveLength(1);
    // The corners of a rim are stored in pairs, so compare what the triangles touch and not the order of the store.
    const touched=(p:ArrayLike<number>,uv:ArrayLike<number>,indices:ArrayLike<number>)=>Array.from(indices,i=>[p[i*3],p[i*3+1],p[i*3+2],uv[i*2],uv[i*2+1]].map(Math.fround));
    expect(touched(meshes[0].getVerticesData('position')!,meshes[0].getVerticesData('uv')!,meshes[0].getIndices()!)).toEqual(touched(live.positions,live.uvs,live.indices));
    const normals=meshes[0].getVerticesData('normal')!;
    for(let i=0;i<4;i++)expect(normals[i*3+1]).toBeGreaterThan(0);
    for(const x of [-.7,0,.4])for(const z of [-.2,.1,.9])expect(walk.height(x,z)).toBeCloseTo(stripHeight(strip,x,z)!,10);
    expect(walk.height(0,0)).toEqual(stripHeight(strip,0,0));
    expect(walk.height(2,1)).toBe(-Infinity);
    scene.dispose();engine.dispose();
  });
  it('cuts a heavy lawn into cells without losing a triangle, a point or a direction',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),mat=new StandardMaterial('lawn',scene),meshes:Mesh[]=[],n=180,step=1.6,at=(i:number,j:number)=>i*(n+1)+j;
    const terrain:number[]=[],normals:number[]=[],triangles:number[]=[];
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){terrain.push(i*step,(i*j)%5/4,j*step);normals.push((i*797)%9000,32000,(j*613)%9000,0);}
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)triangles.push(at(i,j),at(i+1,j),at(i,j+1),at(i+1,j),at(i+1,j+1),at(i,j+1));
    const ground:PackedGround={year:1985,sector:'0:0',chunks:[],xyz:new Float32Array(),refs:new Uint32Array(),uv:new Float32Array(),flags:new Uint8Array(),
      terrain:Float32Array.from(terrain),normals:Int16Array.from(normals),triangles:Uint32Array.from(triangles)};
    for(const _ of addTerrain(scene,meshes,mat,ground));
    expect(meshes.length).toBeGreaterThan(3);
    const corner=(p:ArrayLike<number>,d:ArrayLike<number>,wide:number,scale:number,i:number)=>[p[i*3],p[i*3+1],p[i*3+2],...[0,1,2].map(j=>Math.round(d[i*wide+j]*scale))].join();
    const source=triangles.map(i=>corner(ground.terrain,ground.normals,4,1,i)),drawn:string[]=[];
    for(const mesh of meshes){
      const p=mesh.getVerticesData('position')!,d=mesh.getVerticesData('normal')!;
      for(const i of mesh.getIndices()!)drawn.push(corner(p,d,3,32767,i));
    }
    const whole=(list:string[])=>Array.from({length:list.length/3},(_,i)=>list.slice(i*3,i*3+3).join('|')).sort();
    expect(whole(drawn)).toEqual(whole(source));
    scene.dispose();engine.dispose();
  });
});

import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Constants} from '@babylonjs/core/Engines/constants';
import {seeded} from '../world/math';
import {bothEyes} from './sky';
import type {LightSource} from './street-lights';

/** One depth-tested draw per effect. Positions stay in GPU buffers. Rain wraps
 * in a world-aligned volume around the camera, including in flight. */
function sprites(scene:Scene,name:string,points:number[][],vertex:string,fragment:string){
  const mesh=new Mesh(name,scene),data=new VertexData(),positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(const p of points){
    const i=positions.length/3;
    for(let k=0;k<4;k++)positions.push(...p);
    uvs.push(-1,-1,1,-1,1,1,-1,1);indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  data.positions=positions;data.uvs=uvs;data.indices=indices;data.applyToMesh(mesh);
  const mat=new ShaderMaterial(name,scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;attribute vec2 uv;uniform mat4 view;${bothEyes}
      uniform vec3 eye;uniform float seconds,intensity,reach;
      varying vec2 v;varying float strength;
      void main(){v=uv;
        vec3 right=vec3(view[0][0],view[1][0],view[2][0]),up=vec3(view[0][1],view[1][1],view[2][1]),away=vec3(view[0][2],view[1][2],view[2][2]);
        ${vertex}}`,
    fragmentSource:`precision mediump float;varying vec2 v;varying float strength;
      uniform vec3 tint;void main(){${fragment}}`
  },{attributes:['position','uv'],uniforms:['view','viewProjection','eye','seconds','intensity','reach','tint'],needAlphaBlending:true});
  mat.disableDepthWrite=true;mat.backFaceCulling=false;mesh.material=mat;
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.isVisible=false;
  return {mesh,mat};
}
export function rainStreaks(scene:Scene){
  const r=seeded(2104);
  return sprites(scene,'summer-rain',Array.from({length:3100},()=>[r()*32,r()*22,r()*32]),`
    float speed=.8+fract(position.x*37.)*.42;
    vec3 span=vec3(32.,22.,32.);
    vec3 d=mod(position+seconds*speed*vec3(1.35,-12.,.55)-eye+span*.5,span)-span*.5;
    float dist=length(d);
    strength=intensity*smoothstep(.85,2.,dist)*(1.-smoothstep(8.,15.8,dist))*(.16+.19*speed);
    gl_Position=EYE*vec4(eye+d+vec3(-.013,.115,-.005)*uv.y*speed+right*uv.x*(.004+dist*.00075),1.);`,`
    gl_FragColor=vec4(tint,strength*(1.-abs(v.x))*(1.-v.y*v.y));`);
}
export function halos(scene:Scene,lights:LightSource[]){
  if(!lights.length)return;
  const effect=sprites(scene,'lamp-glows',lights.map(p=>[p.x,p.y,p.z]),`
    strength=intensity*(1.-smoothstep(reach*.36,reach,dot(away,position)+view[3][2]));
    gl_Position=EYE*vec4(position+(right*uv.x+up*uv.y)*1.35-away*.18,1.);`,`
    float f=max(0.,1.-length(v));
    gl_FragColor=vec4(tint,strength*(.22*f*f+.8*pow(f,12.))); `);
  effect.mat.alphaMode=Constants.ALPHA_ADD;
  return effect;
}

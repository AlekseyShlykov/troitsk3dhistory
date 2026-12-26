import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup';
import {seeded} from '../world/math';

/** `EYE` is the way from the city to the picture. A headset draws both eyes at once and asks which one a vertex is for. */
export const bothEyes=`uniform mat4 viewProjection;
    #ifdef MULTIVIEW
    uniform mat4 viewProjectionR;
    #define EYE (gl_ViewID_OVR==0u?viewProjection:viewProjectionR)
    #else
    #define EYE viewProjection
    #endif
    `;

/** A small repeatable noise tile replaces six per-fragment cloud functions. */
export function createSky(scene:Scene) {
  const rand=seeded(7005),pixels=Uint8Array.from({length:128*128},()=>rand()*256);
  const noise=RawTexture.CreateLuminanceTexture(pixels,128,128,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  noise.wrapU=noise.wrapV=Texture.WRAP_ADDRESSMODE;
  const mat=new ShaderMaterial('summer-sky-gradient',scene,{vertexSource:`precision highp float;
    attribute vec3 position; uniform mat4 world; ${bothEyes}varying vec3 direction;
    void main(){direction=position;gl_Position=EYE*(world*vec4(position,1.0));gl_Position.z=gl_Position.w*.99999;}`,
    fragmentSource:`precision highp float;
    varying vec3 direction;
    uniform sampler2D noiseMap;
    uniform vec3 sunDirection,horizon,zenith;
    uniform float drift;
    uniform vec4 climate;
    void main(){
      vec3 ray=normalize(direction);
      float h=max(ray.y,0.),day=climate.x,cloud=climate.y,dusk=climate.z;
      vec3 sky=mix(horizon,zenith,sqrt(h));
      float toward=dot(ray,sunDirection);
      float disc=smoothstep(.99980,.99993,toward);
      float moon=smoothstep(.99971,.99987,-toward);
      float glare=pow(max(toward,0.),18.);
      sky+=vec3(1.,.61,.26)*(.25+.55*dusk)*glare*(1.-cloud);
      sky+=vec3(1.,.96,.79)*disc*(1.-cloud);
      sky+=vec3(.69,.78,.91)*(moon+.17*pow(max(-toward,0.),54.))*(1.-day);
      vec2 uv=ray.xz/(h+.09)*.036+vec2(drift,drift*.32);
      float n=texture2D(noiseMap,uv).r*.52+texture2D(noiseMap,uv*2.16).r*.29+
              texture2D(noiseMap,uv*4.4).r*.14+texture2D(noiseMap,uv*10.).r*.05;
      float cover=smoothstep(.60-cloud*.41,.78-cloud*.38,n)*smoothstep(.015,.24,h);
      vec3 overcast=mix(vec3(.085,.12,.19),vec3(.83,.86,.89),day)*(1.-.26*climate.w);
      overcast+=vec3(.19,.035,-.065)*dusk;
      sky=mix(sky,overcast*(.70+.48*n+.14*glare),cover);
      if(day<.55&&h>.05){
        vec2 p=ray.xz/(h+1.)*280.;
        float star=step(.987,texture2D(noiseMap,(floor(p)+.5)/128.).r);
        sky+=star*(1.-smoothstep(.04,.31,length(fract(p)-.5)))*(.55-day)*(1.-cover)*smoothstep(.05,.4,h);
      }
      gl_FragColor=vec4(sky,1.);
    }`},{attributes:['position'],uniforms:['world','viewProjection','sunDirection','horizon','zenith','climate','drift'],samplers:['noiseMap']});
  mat.setTexture('noiseMap',noise);mat.disableDepthWrite=true;
  const sky=MeshBuilder.CreateSphere('sky-dome',{diameter:1600,segments:12,sideOrientation:Mesh.BACKSIDE},scene);
  sky.material=mat;sky.infiniteDistance=true;sky.alwaysSelectAsActiveMesh=true;sky.isPickable=false;
  // Draw clouds last among opaque objects so the depth buffer rejects the
  // pixels behind buildings and terrain before sampling the noise texture.
  scene.setRenderingOrder(0,(a,b)=>Number(a.getMesh()===sky)-Number(b.getMesh()===sky)||RenderingGroup.PainterSortCompare(a,b));
  return mat;
}

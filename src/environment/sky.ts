import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
export function createSky(scene:Scene) {
  const mat=new ShaderMaterial('summer-sky-gradient',scene,{vertexSource:`precision highp float;
    attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 direction;
    void main(){direction=position;gl_Position=worldViewProjection*vec4(position,1.0);gl_Position.z=gl_Position.w*.99999;}`,
    fragmentSource:`precision highp float;varying vec3 direction;uniform vec3 sunDirection;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float cloud(vec3 ray,vec3 center,float size){
      vec3 p=(ray-normalize(center))/size;
      float body=exp(-dot(p*vec3(.65,1.7,1.),p*vec3(.65,1.7,1.))*2.);
      if(body<.015)return 0.;
      vec2 q=ray.xz*42.+ray.y*11.;
      float detail=noise(q)*.55+noise(q*2.07)*.3+noise(q*4.11)*.15;
      return smoothstep(.16,.72,body+detail*.35-.15);
    }
    void main(){vec3 ray=normalize(direction);float height=pow(max(ray.y,0.),.55);
      vec3 sky=mix(vec3(.82,.86,.82),vec3(.43,.64,.73),height);
      float glow=pow(max(dot(ray,normalize(sunDirection)),0.),32.);
      sky+=vec3(.15,.12,.065)*glow;
      float clouds=cloud(ray,vec3(-.7,.35,1.),.20)+cloud(ray,vec3(.8,.42,.7),.24)+cloud(ray,vec3(-1.,.28,-.4),.18)+cloud(ray,vec3(.2,.6,-1.),.22)+cloud(ray,vec3(.9,.22,-.7),.18)+cloud(ray,vec3(-.25,.65,.1),.19);
      vec3 cloudColor=mix(vec3(.75,.79,.79),vec3(.97,.975,.95),smoothstep(.12,.65,ray.y));
      sky=mix(sky,cloudColor,clamp(clouds,0.,.92)*smoothstep(.04,.14,ray.y));gl_FragColor=vec4(sky,1.);}`},
    {attributes:['position'],uniforms:['worldViewProjection','sunDirection']});
  mat.setVector3('sunDirection',new Vector3(.55,1,-.35));mat.backFaceCulling=false;mat.disableDepthWrite=true;
  const sky=MeshBuilder.CreateSphere('sky-dome',{diameter:1600,segments:12,sideOrientation:Mesh.BACKSIDE},scene);
  // Keep the background inside the camera's configurable far plane. The dome
  // radius exceeds normal map visibility and must not disappear with distance.
  sky.material=mat;sky.infiniteDistance=true;sky.alwaysSelectAsActiveMesh=true;sky.isPickable=false;sky.renderingGroupId=0;return sky;
}

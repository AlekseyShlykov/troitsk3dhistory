import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
export function createSky(scene:Scene) {
  const mat=new ShaderMaterial('summer-sky-gradient',scene,{vertexSource:`precision highp float;
    attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 direction;
    void main(){direction=position;gl_Position=worldViewProjection*vec4(position,1.0);}`,
    fragmentSource:`precision highp float;varying vec3 direction;uniform vec3 sunDirection;
    void main(){vec3 ray=normalize(direction);float height=pow(max(ray.y,0.),.55);
      vec3 sky=mix(vec3(.82,.86,.82),vec3(.43,.64,.73),height);
      float glow=pow(max(dot(ray,normalize(sunDirection)),0.),32.);
      sky+=vec3(.15,.12,.065)*glow;gl_FragColor=vec4(sky,1.);}`},
    {attributes:['position'],uniforms:['worldViewProjection','sunDirection']});
  mat.setVector3('sunDirection',new Vector3(.55,1,-.35));mat.backFaceCulling=false;mat.disableDepthWrite=true;
  const sky=MeshBuilder.CreateSphere('sky-dome',{diameter:1600,segments:12,sideOrientation:Mesh.BACKSIDE},scene);
  sky.material=mat;sky.infiniteDistance=true;sky.isPickable=false;sky.renderingGroupId=0;return sky;
}

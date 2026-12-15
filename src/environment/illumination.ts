import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {UniformBuffer} from '@babylonjs/core/Materials/uniformBuffer';
import type {Scene} from '@babylonjs/core/scene';
import type {World} from '../world/world';
import {seeded} from '../world/math';

export interface Lighting {night:number;wet:number;day:number;modern:number;windows:number}

/** Two metres per texel. R is direct lamp falloff, G soft building contact.
 * Shared by every paved surface, with one upload per city rebuild. */
export function streetMap(scene:Scene){
  const map=new DynamicTexture('street-illumination',1024,scene,true);
  map.wrapU=map.wrapV=Texture.CLAMP_ADDRESSMODE;
  const c=map.getContext() as CanvasRenderingContext2D;
  function paint(world:World){
    c.fillStyle='#000';c.fillRect(0,0,1024,1024);
    c.save();c.translate(256,320);c.scale(.5,.5);
    c.lineJoin='round';
    for(const b of world.buildings){
      c.beginPath();for(const [x,z] of b.footprint)c.lineTo(x,z);c.closePath();
      for(const [w,g] of [[15,35],[8,85],[4,175]]){
        c.lineWidth=w;c.strokeStyle='rgb(0,'+g+',0)';c.stroke();
      }
    }
    c.globalCompositeOperation='lighten';
    for(const {x,z,radius} of world.lightSources){
      const gradient=c.createRadialGradient(x,z,0,x,z,radius);
      gradient.addColorStop(0,'#ff0000');gradient.addColorStop(.4,'#a40000');gradient.addColorStop(1,'#000');
      c.fillStyle=gradient;c.fillRect(x-radius,z-radius,radius*2,radius*2);
    }
    c.restore();map.update(false);
  }
  return {map,paint};
}

class SurfaceLighting extends MaterialPluginBase{
  constructor(m:StandardMaterial,private light:Lighting,private map:DynamicTexture,private sheen:number){
    super(m,'StreetLighting',200,{},true,true);
  }
  getClassName(){return 'StreetLighting';}
  getUniforms(){return {ubo:[{name:'streetState',size:4,type:'vec4'}],fragment:'#ifndef UNIFORMBUFFERS\nuniform vec4 streetState;\n#endif'};}
  getSamplers(samplers:string[]){samplers.push('streetMap');}
  bindForSubMesh(u:UniformBuffer){
    u.updateFloat4('streetState',this.light.night,this.light.wet*this.sheen,this.light.day,this.light.modern);
    u.setTexture('streetMap',this.map);
  }
  getCustomCode(stage:string):Record<string,string>|null{
    if(stage!=='fragment')return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:'uniform sampler2D streetMap;',
      CUSTOM_FRAGMENT_BEFORE_FOG:`
        vec2 coverage=texture2D(streetMap,(vPositionW.xz+vec2(512.,640.))/2048.).rg;
        float wet=streetState.y;
        float pool=coverage.r*streetState.x;
        vec3 bulb=mix(vec3(1.,.57,.23),vec3(1.,.81,.53),streetState.w);
        color.rgb*=1.-coverage.g*.41;
        color.rgb+=pool*bulb*(.17+.84*baseColor.rgb);
        if(wet>.01){
          float fresnel=1.-clamp(abs(dot(viewDirectionW,normalW)),0.,1.);
          float glint=fresnel*fresnel*(.32+.92*baseColor.g);
          color.rgb*=1.-wet*.4;
          color.rgb+=wet*glint*(vec3(.30,.39,.51)*(.17+.83*streetState.z)+pool*bulb*.73);
        }`
    };
  }
}

/** Per-instance apartment variation uses the stable world-space centre of a
 * pane, avoiding per-frame CPU restyling of thousands of balcony instances. */
class RoomLighting extends MaterialPluginBase{
  constructor(m:StandardMaterial,private light:Lighting,private atlas:boolean){super(m,'RoomLighting',201,{},true,true);}
  getClassName(){return 'RoomLighting';}
  getUniforms(){return {ubo:[{name:'roomLight',size:2,type:'vec2'}],fragment:'#ifndef UNIFORMBUFFERS\nuniform vec2 roomLight;\n#endif'};}
  bindForSubMesh(u:UniformBuffer){u.updateFloat2('roomLight',this.light.windows,.87-.28*this.light.day);}
  getCustomCode(stage:string):Record<string,string>|null{
    if(this.atlas){
      if(stage==='vertex')return null;
      // One threshold per 4x4 atlas cell, shared by every pixel of a pane.
      // The repeat number offsets the permutation on continuous facades.
      return {CUSTOM_FRAGMENT_BEFORE_FOG:`
        #ifdef EMISSIVE
          if(roomLight.x>0.){
            vec2 cell=floor(vEmissiveUV*4.);
            float rank=fract((dot(cell,vec2(5.,12.))+.5)/16.);
            float onFraction=smoothstep(rank-.018,rank+.018,roomLight.x);
            color.rgb+=texture2D(emissiveSampler,vEmissiveUV).rgb*onFraction*roomLight.y;
          }
        #endif
      `};
    }
    if(stage==='vertex')return {
      CUSTOM_VERTEX_DEFINITIONS:'varying float room;',
      CUSTOM_VERTEX_MAIN_END:`room=fract(sin(dot(finalWorld[3].xyz,vec3(7.23,1.47,5.21)))*1437.15);`
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:'varying float room;',
      CUSTOM_FRAGMENT_BEFORE_FOG:`
        color.rgb*=.79+room*.44;
        float onFraction=smoothstep(1.-room,1.022-room,roomLight.x);
        if(onFraction>0.){
          vec2 pane=fract(vDiffuseUV);
          float reveal=smoothstep(.03,.13,min(pane.y,1.-pane.y))*smoothstep(.02,.08,min(pane.x,1.-pane.x));
          color.rgb+=vec3(.99,.69,.36)*roomLight.y*onFraction*reveal*(.44+room-.67)*(.6+baseColor.rgb*.45);
        }`
    };
  }
}

export function lightSurfaces(world:World,light:Lighting,map:DynamicTexture){
  for(const mat of world.scene.materials as StandardMaterial[]){
    const n=mat.name;
    if(/^(ground-|plaza-|summer-grass|gravel-footpath|road-marking)/.test(n)){
      new SurfaceLighting(mat,light,map,/grass|gravel/.test(n)?.14:/curb|paving|slabs/.test(n)?.58:1);
    }
    if(n==='balcony-glass'||n.startsWith('panel-balcony-glazing-'))new RoomLighting(mat,light,false);
    else if(mat.emissiveTexture?.name.startsWith('lit-'))new RoomLighting(mat,light,true);
  }
}

/** Hand-drawn masks follow the diffuse atlas, including dark frames. */
export function apartmentWindows(m:StandardMaterial,seed:number,individual=false){
  const t=new DynamicTexture('lit-'+m.name,256,m.getScene(),true);
  const c=t.getContext() as CanvasRenderingContext2D,r=seeded(seed);
  c.fillStyle='#000';c.fillRect(0,0,256,256);
  for(let i=0;i<16;i++){
    const x=(i%4)*64,y=Math.floor(i/4)*64;
    c.fillStyle=['#ffd08d','#fda256','#ccc9ac'][Math.floor(r()*3)];
    if(individual){
      c.fillRect(x+5,y+5,25,30);c.fillRect(x+33,y+5,26,30);
      c.fillRect(x+5,y+38,25,21);c.fillRect(x+33,y+38,26,21);
    }else{
      c.fillRect(x+17,y+17,15,13);c.fillRect(x+34,y+17,14,13);
      c.fillRect(x+17,y+32,15,14);c.fillRect(x+34,y+32,14,14);
    }
  }
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.coordinatesIndex=individual?1:0;
  t.update(false);t.level=0;m.emissiveTexture=t;
}

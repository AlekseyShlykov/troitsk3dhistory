import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import {Constants} from '@babylonjs/core/Engines/constants';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {UniformBuffer} from '@babylonjs/core/Materials/uniformBuffer';
import type {Scene} from '@babylonjs/core/scene';
import type {Engine} from '@babylonjs/core/Engines/engine';
import type {World} from '../world/world';
import {seeded} from '../world/math';
import type {Point} from '../world/types';
import {FIRST,RANKS,REPEATS,paneTile} from '../buildings/window-ranks';

export interface Lighting {night:number;wet:number;day:number;modern:number;windows:number}

const TEXELS=1024,HALF=TEXELS;
/** Two metres per texel. R is direct lamp falloff, G soft building contact. Shared by every
 * paved surface. The map covers two kilometres around the walker and is painted anew when
 * they have left its middle, long before its edge comes out of the haze. */
export function streetMap(scene:Scene){
  // Painted by the processor and sent over by strips: the browser would keep a canvas of its own on
  // the graphics card and stop everything for half a second to read it back.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=TEXELS;
  const c=canvas.getContext('2d',{willReadFrequently:true}) as CanvasRenderingContext2D;
  const layer=()=>{
    const t=new RawTexture(null,TEXELS,TEXELS,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
    t.name='street-illumination';t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;return t;
  };
  let spare:RawTexture|undefined,job:Generator<void,void>|undefined;
  /** What is shown, and the corner of it in metres. */
  const shown={map:layer(),corner:[Infinity,Infinity] as Point};
  const away=([x,z]:Point)=>Math.max(Math.abs(x-shown.corner[0]-HALF),Math.abs(z-shown.corner[1]-HALF))>HALF-724;
  function* painting(buildings:World['buildings'],lights:World['lightSources'],at:Point):Generator<void,void>{
    const x0=Math.round(at[0]/64)*64-HALF,z0=Math.round(at[1]/64)*64-HALF,inside=([x,z]:Point,pad:number)=>x>x0-pad&&x<x0+2*HALF+pad&&z>z0-pad&&z<z0+2*HALF+pad;
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';
    c.fillStyle='#000';c.fillRect(0,0,TEXELS,TEXELS);
    c.setTransform(.5,0,0,.5,-x0/2,-z0/2);c.lineJoin='round';let n=0;
    for(const b of buildings){
      if(!inside(b.footprint[0],200))continue;
      c.beginPath();for(const [x,z] of b.footprint)c.lineTo(x,z);c.closePath();
      for(const [w,g] of [[15,35],[8,85],[4,175]]){
        c.lineWidth=w;c.strokeStyle='rgb(0,'+g+',0)';c.stroke();
      }
      if(++n%16===0)yield;
    }
    c.globalCompositeOperation='lighten';
    for(const {x,z,radius} of lights){
      if(!inside([x,z],radius))continue;
      const gradient=c.createRadialGradient(x,z,0,x,z,radius);
      gradient.addColorStop(0,'#ff0000');gradient.addColorStop(.4,'#a40000');gradient.addColorStop(1,'#000');
      c.fillStyle=gradient;c.fillRect(x-radius,z-radius,radius*2,radius*2);
      if(++n%32===0)yield;
    }
    const next=spare??layer(),engine=scene.getEngine() as Engine,ROWS=64;
    for(let y=0;y<TEXELS;y+=ROWS){
      const {data}=c.getImageData(0,y,TEXELS,ROWS);yield;
      engine.updateTextureData(next.getInternalTexture()!,new Uint8Array(data.buffer),0,y,TEXELS,ROWS,0,0,y+ROWS===TEXELS);yield;
    }
    spare=shown.map;shown.map=next;shown.corner=[x0,z0];
  }
  /** All at once, behind a cover. */
  function paint(world:World,at:Point){job=undefined;for(const _ of painting(world.buildings,world.lightSources,at)){/* to the end */}}
  /** Keep the map around the walker: `budget` milliseconds of painting a frame when they have come far. */
  function follow(world:World,at:Point,budget:number){
    if(!job&&away(at))job=painting(world.buildings,world.lightSources,at);
    if(!job)return;
    for(const end=performance.now()+budget;performance.now()<end;)if(job.next().done){job=undefined;return;}
  }
  return {shown,paint,follow};
}

class SurfaceLighting extends MaterialPluginBase{
  constructor(m:StandardMaterial,private light:Lighting,private street:StreetMap,private sheen:number){
    super(m,'StreetLighting',200,{},true,true);
  }
  getClassName(){return 'StreetLighting';}
  getUniforms(){return {ubo:[{name:'streetState',size:4,type:'vec4'},{name:'streetCorner',size:2,type:'vec2'}],fragment:'#ifndef UNIFORMBUFFERS\nuniform vec4 streetState;uniform vec2 streetCorner;\n#endif'};}
  getSamplers(samplers:string[]){samplers.push('streetMap');}
  bindForSubMesh(u:UniformBuffer){
    u.updateFloat4('streetState',this.light.night,this.light.wet*this.sheen,this.light.day,this.light.modern);
    u.updateFloat2('streetCorner',this.street.shown.corner[0],this.street.shown.corner[1]);
    u.setTexture('streetMap',this.street.shown.map);
  }
  getCustomCode(stage:string):Record<string,string>|null{
    if(stage!=='fragment')return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:'uniform sampler2D streetMap;',
      CUSTOM_FRAGMENT_BEFORE_FOG:`
        vec2 coverage=texture2D(streetMap,(vPositionW.xz-streetCorner)/2048.).rg;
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

/** Windows of merged houses: each pane carries its number, see window-ranks.ts. */
class PaneLighting extends MaterialPluginBase{
  constructor(m:StandardMaterial,private light:Lighting){super(m,'PaneLighting',202,{},true,true);}
  getClassName(){return 'PaneLighting';}
  getUniforms(){return {ubo:[{name:'paneLight',size:2,type:'vec2'}],fragment:'#ifndef UNIFORMBUFFERS\nuniform vec2 paneLight;\n#endif'};}
  bindForSubMesh(u:UniformBuffer){u.updateFloat2('paneLight',this.light.windows,.87-.28*this.light.day);}
  getCustomCode(stage:string):Record<string,string>|null{
    if(stage!=='fragment')return null;
    return {CUSTOM_FRAGMENT_BEFORE_FOG:`
      if(paneLight.x>0.){
        float pane=floor(vDiffuseUV.x/${REPEATS}.)-${FIRST}.;
        if(pane>=0.){
          float rank=(mod(pane,${RANKS}.)+.5)/${RANKS}.;
          // A long pane belongs to many rooms, about three metres each.
          if(pane>=${RANKS}.)rank=fract(rank+.382*floor(mod(vDiffuseUV.x,${REPEATS}.)/1.5));
          float onFraction=smoothstep(rank-.012,rank+.012,paneLight.x),tone=mod(pane,3.);
          vec3 lamp=tone<1.?vec3(1.,.81,.55):tone<2.?vec3(.99,.65,.34):vec3(.80,.79,.67);
          color.rgb+=lamp*onFraction*paneLight.y*(.42+.6*baseColor.rgb);
        }
      }`};
  }
}

export type StreetMap=ReturnType<typeof streetMap>;
/** Lamp pools and rain on what is paved, lit rooms behind the glass. Before the material is first drawn. */
export function lightSurface(mat:StandardMaterial,light:Lighting,street:StreetMap){
  const n=mat.name;
  if(/^(ground-|plaza-|summer-grass|gravel-footpath|road-marking)/.test(n)){
    new SurfaceLighting(mat,light,street,/grass|gravel/.test(n)?.14:/curb|paving|slabs/.test(n)?.58:1);
  }
  if(n==='balcony-glass'||n.startsWith('panel-balcony-glazing-'))new RoomLighting(mat,light,false);
  else if(mat.emissiveTexture?.name.startsWith('lit-'))new RoomLighting(mat,light,true);
  else if(n==='cottage-lines'||n==='panel-window-pane'||paneTile(mat))new PaneLighting(mat,light);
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

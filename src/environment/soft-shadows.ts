import {ShaderStore} from '@babylonjs/core/Engines/shaderStore';
import {shadowsFragmentFunctions} from '@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions';
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';

/** The same soft edge as the hardware makes, a blend of the four nearest cells of the shadow map,
 * but read as an ordinary texture. Comparing inside a depth texture takes the integrated graphics
 * of Intel Macs nine milliseconds a frame; this takes a tenth of one. */
const softened=`float computeShadow(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);if (uv.x<0. || uv.x>1.0 || uv.y<0. || uv.y>1.0)
{return 1.0;}
else
{float own=clamp(depthMetric,0.,1.0);
#ifndef SHADOWFLOAT
#define STOREDDEPTH(c) unpack(c)
#else
#define STOREDDEPTH(c) (c).x
#endif
#if defined(WEBGL2)
ivec2 last=textureSize(shadowSampler,0)-1;vec2 place=uv*vec2(last+1)-0.5;ivec2 cell=ivec2(floor(place));vec2 part=fract(place);
vec4 lit=step(vec4(own),vec4(
STOREDDEPTH(texelFetch(shadowSampler,clamp(cell,ivec2(0),last),0)),STOREDDEPTH(texelFetch(shadowSampler,clamp(cell+ivec2(1,0),ivec2(0),last),0)),
STOREDDEPTH(texelFetch(shadowSampler,clamp(cell+ivec2(0,1),ivec2(0),last),0)),STOREDDEPTH(texelFetch(shadowSampler,clamp(cell+ivec2(1,1),ivec2(0),last),0))));
float shadow=mix(mix(lit.x,lit.y,part.x),mix(lit.z,lit.w,part.x),part.y);
#else
float shadow=step(own,STOREDDEPTH(TEXTUREFUNC(shadowSampler,uv,0.)));
#endif
return computeFallOff(mix(darkness,1.,shadow),clipSpace.xy,frustumEdgeFalloff);}}`;

/** The function of Babylon that a plain shadow map is read with, in our version. */
export function soften(source:string){
  const from=source.indexOf('float computeShadow(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float darkness,float frustumEdgeFalloff)'),to=source.indexOf('\n#define inline',from);
  if(from<0||to<0)throw Error('Babylon reads shadows in another way now');
  return source.slice(0,from)+softened+source.slice(to);
}
export function softShadows(size:number,sun:DirectionalLight){
  const store=ShaderStore.IncludesShadersStore,{name,shader}=shadowsFragmentFunctions;
  store[name]=soften(shader);
  // One number a cell is enough for a depth.
  const shadow=new ShadowGenerator(size,sun,false,null,true);
  shadow.filter=ShadowGenerator.FILTER_NONE;
  return shadow;
}

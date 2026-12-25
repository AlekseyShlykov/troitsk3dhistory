import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {InternalTexture,InternalTextureSource} from '@babylonjs/core/Materials/Textures/internalTexture';
import {Scene} from '@babylonjs/core/scene';

/** A scene without a screen, for asking the drawing code what is solid. Painted textures are neither
 * made nor needed there. Works in the build and in a worker, where there is no document either. */
export function blindScene(){
  const nothing:unknown=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:nothing,apply:()=>nothing,set:()=>true});
  (globalThis as {document?:unknown}).document??={addEventListener(){},removeEventListener(){},createElement:()=>({width:1,height:1,style:{},getContext:()=>nothing})};
  const engine=new NullEngine();
  engine.createDynamicTexture=(width,height)=>Object.assign(new InternalTexture(engine,InternalTextureSource.Dynamic),{width,height,baseWidth:width,baseHeight:height,isReady:true});
  engine.updateDynamicTexture=()=>{};
  return new Scene(engine);
}

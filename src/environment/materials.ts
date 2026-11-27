import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { seeded } from '../world/math';
import type { Year } from '../world/types';

export const color=(hex:string)=>Color3.FromHexString(hex);
export function material(scene:Scene,name:string,hex:string) {
  const m=new StandardMaterial(name,scene);m.diffuseColor=color(hex);m.specularColor.set(.035,.035,.035);return m;
}
export function noiseMaterial(scene:Scene,name:string,base:string,scale:number,seed=31) {
  const m=material(scene,name,'#ffffff'),texture=new DynamicTexture(name+'-grain',256,scene,true);
  const ctx=texture.getContext() as CanvasRenderingContext2D,random=seeded(seed);
  ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
  for(let i=0;i<10000;i++) {
    ctx.fillStyle=random()>.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.08)';
    ctx.fillRect(random()*256,random()*256,random()*3+1,random()*3+1);
  }
  texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE;
  texture.update(false);texture.uScale=texture.vScale=scale;texture.anisotropicFilteringLevel=4;
  m.diffuseTexture=texture;return m;
}
export function entranceBrick(scene:Scene) {
  const m=noiseMaterial(scene,'entry-red-brick','#ae7050',1),texture=m.diffuseTexture as DynamicTexture,ctx=texture.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle='rgba(192,172,143,.65)';
  for(let row=0;row<12;row++) {
    const y=row*256/12;ctx.fillRect(0,y,256,1.3);
    for(let col=-1;col<5;col++)ctx.fillRect(col*64+(row%2)*32,y,1.3,256/12);
  }
  texture.update(false);return m;
}
/** A four-bay, four-floor atlas with actual frames, reveals, curtains and panel joints. */
export function facadeMaterial(scene:Scene,year:Year,kind:string,variant:number,overrideColor?:string) {
  const m=material(scene,`facade-${year}-${kind}-${variant}`,'#ffffff');
  const texture=new DynamicTexture(m.name,512,scene,true);
  const ctx=texture.getContext() as CanvasRenderingContext2D,random=seeded(variant*412+year);
  const panel=overrideColor??(kind==='brick'?['#ad8e73','#bea68d','#a9947f'][variant%3]:['#c2bfb0','#ccc9bc','#b6b8b0'][variant%3]);
  ctx.fillStyle=panel;ctx.fillRect(0,0,512,512);
  for(let row=0;row<4;row++)for(let col=0;col<4;col++) {
    const x=col*128,y=row*128;
    ctx.fillStyle='rgba(52,48,40,.18)';ctx.fillRect(x,y,128,2);ctx.fillRect(x,y,2,128);
    ctx.fillStyle='rgba(255,255,255,.17)';ctx.fillRect(x+3,y+3,123,1);
    if(kind==='brick') {
      ctx.strokeStyle='rgba(67,54,42,.17)';ctx.lineWidth=1;
      for(let k=0;k<8;k++) {ctx.beginPath();ctx.moveTo(x,y+k*16);ctx.lineTo(x+128,y+k*16);ctx.stroke();}
    }
    ctx.fillStyle='#6b706b';ctx.fillRect(x+26,y+29,78,74);
    ctx.fillStyle=year===1985?'#ddd7bf':'#e4e4d7';ctx.fillRect(x+29,y+30,72,68);
    const panes=['#3e5357','#44585b','#5a6967','#6c7770','#394d51'];
    ctx.fillStyle=panes[Math.floor(random()*panes.length)];ctx.fillRect(x+33,y+34,64,59);
    ctx.fillStyle='rgba(183,199,194,.24)';ctx.fillRect(x+35,y+35,27,25);
    if(random()>.45) {ctx.fillStyle='rgba(226,216,187,.40)';ctx.fillRect(x+35,y+38,12+random()*9,53);}
    ctx.fillStyle=year===1985?'#ccc8ad':'#dedfd6';ctx.fillRect(x+64,y+33,4,61);ctx.fillRect(x+32,y+60,64,3);
    ctx.fillStyle='#dfddd0';ctx.fillRect(x+25,y+98,81,4);
    ctx.fillStyle='rgba(40,40,34,.20)';ctx.fillRect(x+28,y+103,77,4);
    // Very subtle vertical weathering beneath the sill.
    ctx.fillStyle='rgba(54,52,43,.035)';ctx.fillRect(x+29,y+108,6,20);ctx.fillRect(x+95,y+108,4,20);
  }
  for(let i=0;i<11000;i++) {
    ctx.fillStyle=random()>.5?'rgba(255,255,255,.035)':'rgba(0,0,0,.035)';ctx.fillRect(random()*512,random()*512,1.5,1.5);
  }
  texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;
  texture.update(false);m.diffuseTexture=texture;return m;
}

/** Original transparent leaf sprays soften canopy edges without a high polygon count. */
export function leafSpray(scene:Scene,variant:number) {
  const m=material(scene,'leaf-spray-'+variant,'#ffffff'),tex=new DynamicTexture('leaf-spray-'+variant,128,scene,true);
  const ctx=tex.getContext() as CanvasRenderingContext2D,random=seeded(variant+64);
  ctx.clearRect(0,0,128,128);
  const colors=['#6f8151','#7c8c57','#8d985f','#647a45','#9aa46b'];
  for(let i=0;i<160;i++) {
    const a=random()*Math.PI*2,r=Math.sqrt(random())*55,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;
    ctx.fillStyle=colors[Math.floor(random()*colors.length)];ctx.beginPath();ctx.ellipse(x,y,3+random()*4,1.7+random()*2,random()*Math.PI,0,Math.PI*2);ctx.fill();
  }
  tex.hasAlpha=true;tex.update(false);m.diffuseTexture=tex;m.useAlphaFromDiffuseTexture=true;m.transparencyMode=StandardMaterial.MATERIAL_ALPHATEST;m.alphaCutOff=.4;m.backFaceCulling=false;return m;
}

import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { seeded } from '../world/math';
import type { Year } from '../world/types';

let panelSurface:HTMLImageElement|undefined;
export async function loadSurfaceTextures() {
  const image=new Image();image.src=import.meta.env.BASE_URL+'assets/materials/weathered-panel-v1.png';
  await image.decode();panelSurface=image;
}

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
export function groundMaterial(scene:Scene,kind:'asphalt'|'paving'|'curb'|'cycleway') {
  const m=noiseMaterial(scene,'ground-'+kind,{asphalt:'#50595a',paving:'#b0ada0',curb:'#b9b9ab',cycleway:'#895e53'}[kind],1,57);
  const t=m.diffuseTexture as DynamicTexture,c=t.getContext() as CanvasRenderingContext2D,r=seeded(81);
  if(kind==='paving') {
    c.strokeStyle='rgba(59,62,56,.30)';c.lineWidth=1.1;
    for(let row=0;row<16;row++)for(let col=-1;col<9;col++) {
      const x=col*32+(row%2)*16,y=row*16;
      c.fillStyle=`rgba(255,255,240,${r()*.1})`;c.fillRect(x+1,y+1,30,14);c.strokeRect(x,y,32,16);
    }
  } else if(kind==='asphalt') {
    for(let i=0;i<18;i++) {
      let x=r()*256,y=r()*256;c.beginPath();c.moveTo(x,y);
      for(let j=0;j<5;j++){x+=(r()-.5)*24;y+=5+r()*8;c.lineTo(x,y);}
      c.strokeStyle='rgba(26,32,32,.24)';c.lineWidth=.6;c.stroke();
    }
  } else if(kind==='curb') {
    c.fillStyle='rgba(46,50,44,.40)';for(let i=0;i<4;i++)c.fillRect(i*64,0,1.4,256);
  }
  t.update(false);return m;
}
export function loggiaCladding(scene:Scene) {
  const m=noiseMaterial(scene,'ribbed-gray-loggia','#9caaa9',1,44),t=m.diffuseTexture as DynamicTexture,c=t.getContext() as CanvasRenderingContext2D;
  for(let x=0;x<256;x+=4){c.fillStyle='rgba(47,61,61,.19)';c.fillRect(x,0,1,256);c.fillStyle='rgba(230,235,228,.15)';c.fillRect(x+1,0,1,256);}
  t.uScale=3;t.update(false);return m;
}
/** A four-bay, four-floor atlas with actual frames, reveals, curtains and panel joints. */
export function facadeMaterial(scene:Scene,year:Year,kind:string,variant:number,overrideColor?:string) {
  const m=material(scene,`facade-${year}-${kind}-${variant}`,'#ffffff');
  const texture=new DynamicTexture(m.name,512,scene,true);
  const ctx=texture.getContext() as CanvasRenderingContext2D,random=seeded(variant*412+year);
  const panel=overrideColor??(kind==='brick'?['#ad8e73','#bea68d','#a9947f'][variant%3]:['#c2bfb0','#ccc9bc','#b6b8b0'][variant%3]);
  ctx.fillStyle=panel;ctx.fillRect(0,0,512,512);
  if(kind!=='brick'&&panelSurface) {
    ctx.globalAlpha=year===2025?.42:.20;ctx.drawImage(panelSurface,0,0,512,512);ctx.globalAlpha=1;
  }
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
    if(year===2025) {
      // Irregular mineral stains stay in wall pixels; openings and exact floor
      // counts remain authored. These are synthetic surface details, not survey.
      for(let k=0;k<6;k++) {
        const px=x+random()*128,py=y+108+random()*17;
        ctx.fillStyle=`rgba(76,79,71,${.015+random()*.035})`;ctx.fillRect(px,py,1+random()*3,5+random()*14);
      }
      if(random()>.45){ctx.fillStyle='rgba(215,217,205,.65)';ctx.fillRect(x+70,y+35,24,16+random()*28);}
    }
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

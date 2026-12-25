import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import {apartmentWindows} from './illumination';
import { seeded } from '../world/math';
import type { Year } from '../world/types';

let panelSurface:HTMLImageElement|undefined;
const groundSurfaces=new Map<string,HTMLImageElement>();
export async function loadSurfaceTextures() {
  await Promise.all(['weathered-panel','asphalt','curb','paving','grass'].map(async name=>{
    const image=new Image();image.src=import.meta.env.BASE_URL+'assets/materials/'+name+'-v1.webp';await image.decode();
    if(name==='weathered-panel')panelSurface=image;else groundSurfaces.set(name,image);
  }));
}

/** How a material was made: the name of its maker and what the maker was told. The build writes
 * houses down with these, and the game mixes the same paint again from them. */
export type Recipe=[maker:string,...told:unknown[]];
type Make=(scene:Scene,...told:never[])=>StandardMaterial;
const recipes=new WeakMap<object,Recipe>(),makers=new Map<string,Make>();
/** A maker that others may be built on: the outermost one signs the material. */
export function maker<T extends unknown[]>(name:string,make:(scene:Scene,...told:T)=>StandardMaterial){
  const signed=(scene:Scene,...told:T)=>{const m=make(scene,...told);recipes.set(m,[name,...told]);return m;};
  makers.set(name,signed as unknown as Make);return signed;
}
export const recipeOf=(m:object)=>recipes.get(m);
export function madeBy(scene:Scene,[name,...told]:Recipe){
  const make=makers.get(name);if(!make)throw Error('Unknown paint: '+name);
  return make(scene,...told as never[]);
}

const grains=new Map<string,HTMLCanvasElement>();
/** Fine grain is painted once and laid over every surface that has it: one picture costs
 * a hundredth of the thousands of specks in it. Each surface may lay it down shifted. */
export function grain(c:CanvasRenderingContext2D,size:number,key:string,draw:(c:CanvasRenderingContext2D,r:()=>number)=>void,seed=31,x=0,y=0){
  let layer=grains.get(key);
  if(!layer){
    layer=document.createElement('canvas');layer.width=layer.height=size;
    draw(layer.getContext('2d')!,seeded(seed));grains.set(key,layer);
  }
  const dx=Math.floor(x*size),dy=Math.floor(y*size);
  for(const i of dx?[dx-size,dx]:[0])for(const j of dy?[dy-size,dy]:[0])c.drawImage(layer,i,j);
}
/** Light and dark specks in equal number, `least` to `most` pixels wide. */
export const specks=(size:number,count:number,light:string,dark:string,least:number,most=least)=>(c:CanvasRenderingContext2D,r:()=>number)=>{
  for(let i=0;i<count;i++){c.fillStyle=r()>.5?light:dark;c.fillRect(r()*size,r()*size,least+r()*(most-least),least+r()*(most-least));}
};
export const color=(hex:string)=>Color3.FromHexString(hex);
export const material=maker('paint',(scene,name:string,hex:string)=>{
  const m=new StandardMaterial(name,scene);m.diffuseColor=color(hex);m.specularColor.set(.035,.035,.035);return m;
});
/** The material of this name, made on first use. The city is built sector by sector:
 * what looks the same everywhere must stay one material and one texture. */
export const named=(scene:Scene,name:string,make:()=>StandardMaterial)=>scene.getMaterialByName(name) as StandardMaterial|null??make();
export const paint=(scene:Scene,name:string,hex:string)=>named(scene,name,()=>material(scene,name,hex));
export const noiseMaterial=maker('noise',(scene,name:string,base:string,scale:number,seed:number=31)=>{
  const m=material(scene,name,'#ffffff'),texture=new DynamicTexture(name+'-grain',256,scene,true);
  const ctx=texture.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
  grain(ctx,256,'noise-'+seed,specks(256,10000,'rgba(255,255,255,.07)','rgba(0,0,0,.08)',1,4),seed);
  texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE;
  texture.update(false);texture.uScale=texture.vScale=scale;texture.anisotropicFilteringLevel=4;
  m.diffuseTexture=texture;return m;
});
export function entranceBrick(scene:Scene) {
  const m=noiseMaterial(scene,'entry-red-brick','#ae7050',1),texture=m.diffuseTexture as DynamicTexture,ctx=texture.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle='rgba(192,172,143,.65)';
  for(let row=0;row<12;row++) {
    const y=row*256/12;ctx.fillRect(0,y,256,1.3);
    for(let col=-1;col<5;col++)ctx.fillRect(col*64+(row%2)*32,y,1.3,256/12);
  }
  texture.update(false);return m;
}
export function grassMaterial(scene:Scene) {
  const m=material(scene,'summer-grass','#ffffff'),t=new DynamicTexture('grass-original-albedo',1024,scene,true),c=t.getContext() as CanvasRenderingContext2D;
  const source=groundSurfaces.get('grass');if(source)c.drawImage(source,0,0,1024,1024);else {c.fillStyle='#727c50';c.fillRect(0,0,1024,1024);}
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.update(false);m.diffuseTexture=t;return m;
}
export function groundMaterial(scene:Scene,kind:'asphalt'|'ruts'|'path'|'paving'|'curb'|'cycleway'|'sidewalk') {
  if(kind==='path'||kind==='ruts'){
    const m=noiseMaterial(scene,kind==='path'?'gravel-footpath':'dirt-wheel-tracks','#ad9875',1,522),t=m.diffuseTexture as DynamicTexture;
    const c=t.getContext() as CanvasRenderingContext2D,r=seeded(826);
    // A compacted tread fades to loose aggregate and earth at both shoulders.
    const band=c.createLinearGradient(0,0,0,256);
    for(const [at,color] of [[0,'#696038'],[.12,'#8e7754'],[.36,'#b59f7f'],[.66,'#bba785'],[.9,'#937f5f'],[1,'#696038']] as const)band.addColorStop(at,color);
    c.fillStyle=band;c.fillRect(0,0,256,256);
    if(kind==='ruts'){
      // Longitudinal wheel tracks in one repeating texture, no extra mesh.
      const earth=c.createLinearGradient(0,0,0,256);
      for(const [v,col] of [[0,'#68633f'],[.16,'#948059'],[.29,'#c1a17d'],[.33,'#b1916e'],[.48,'#897543'],[.5,'#827c48'],
        [.55,'#8e7647'],[.67,'#b89873'],[.71,'#c8a980'],[.83,'#92805d'],[1,'#68633f']] as const)earth.addColorStop(v,col);
      c.fillStyle=earth;c.fillRect(0,0,256,256);
      for(let j=0;j<320;j++){
        c.fillStyle=r()<.5?'rgba(75,64,43,.12)':'rgba(242,213,163,.16)';
        c.fillRect(r()*256,(r()<.5?63:169)+r()*23,5+25*r(),.5+r());
      }
    }
    for(let i=0;i<6800;i++){
      const v=r(),k=1+Math.abs(v-.5)*3;
      c.fillStyle=r()<.5?'rgba(75,63,38,.22)':'rgba(242,222,183,.22)';
      c.fillRect(r()*256,v*256,.4+r()*k,.4+r()*k);
    }
    t.update(false);return m;
  }
  const source=groundSurfaces.get(kind==='sidewalk'?'asphalt':kind);
  if(source){
    const m=material(scene,'ground-'+kind,'#ffffff'),t=new DynamicTexture('original-'+kind,1024,scene,true),c=t.getContext() as CanvasRenderingContext2D;
    c.drawImage(source,0,0,1024,1024);
    if(kind==='sidewalk'){
      const band=c.createLinearGradient(0,0,0,1024);
      for(const [at,color] of [[0,'#342b1e88'],[.03,'#90816566'],[.12,'#c4b49844'],[.5,'#cfc7ad55'],[.88,'#c4b49844'],[.97,'#90816566'],[1,'#342b1e88']] as const)band.addColorStop(at,color);
      c.fillStyle=band;c.fillRect(0,0,1024,1024);
      const r=seeded(553);
      for(let i=0;i<840;i++){
        c.fillStyle=r()<.6?'#392c1f55':'#b3965166';
        c.fillRect(r()*1024,(r()>.5?0:1024)+(r()-.5)*r()*220,1+r()*6,1+r()*8);
      }
    }
    if(kind==='curb'){
      const bevel=c.createLinearGradient(0,0,0,1024);
      bevel.addColorStop(0,'#443e3666');bevel.addColorStop(.09,'#fdfaf466');bevel.addColorStop(.18,'#807f7600');
      bevel.addColorStop(.82,'#807f7600');bevel.addColorStop(.92,'#ffffff55');bevel.addColorStop(1,'#44443466');
      c.fillStyle=bevel;c.fillRect(0,0,1024,1024);
      for(let x=0;x<1024;x+=256){
        c.fillStyle='rgba(42,40,33,.74)';c.fillRect(x,0,3,1024);
        c.fillStyle='rgba(255,244,227,.56)';c.fillRect(x+3,0,2,1024);
      }
    }
    t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.uScale=t.vScale=kind==='paving'?2:1;t.update(false);m.diffuseTexture=t;return m;
  }
  const m=noiseMaterial(scene,'ground-'+kind,{asphalt:'#50595a',sidewalk:'#777b74',paving:'#b0ada0',curb:'#b9b9ab',cycleway:'#895e53'}[kind],1,57);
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
/** Rows of a low crop with soil between them: ten metres a tile. */
export function fieldMaterial(scene:Scene){
  const m=material(scene,'field-rows','#ffffff'),S=512,t=new DynamicTexture('field-rows-albedo',S,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(1984),rows=32,h=S/rows;
  c.fillStyle='#83764f';c.fillRect(0,0,S,S);
  for(let i=0;i<rows;i++){
    const y=i*h;
    c.fillStyle='rgba(74,60,40,.34)';c.fillRect(0,y,S,h*.3);
    for(let k=0;k<170;k++){
      const v=r();c.fillStyle=v<.5?'rgba(112,124,66,.55)':v<.8?'rgba(146,140,86,.5)':'rgba(176,160,108,.45)';
      const x=r()*S,w=2+r()*7;for(const dx of [0,-S])c.fillRect(x+dx,y+h*(.32+r()*.5),w,1.2+r()*2.6);
    }
  }
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.uScale=t.vScale=.4;t.update(false);m.diffuseTexture=t;return m;
}
/** Trodden earth of yards, sites and playgrounds. Unlike the trail texture it has no
 * tread across the tile, so a wide polygon shows no furrows. Blobs wrap at the edges. */
export function bareGround(scene:Scene) {
  const m=material(scene,'bare-ground','#ffffff'),S=512,t=new DynamicTexture('bare-ground-albedo',S,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(1223);
  c.fillStyle='#a8946f';c.fillRect(0,0,S,S);
  const blob=(x:number,y:number,w:number,h:number)=>{for(const dx of [-S,0,S])for(const dy of [-S,0,S])if(x+dx+w>0&&x+dx-w<S&&y+dy+h>0&&y+dy-h<S){c.beginPath();c.ellipse(x+dx,y+dy,w,h,0,0,Math.PI*2);c.fill();}};
  for(let i=0;i<260;i++){
    const k=r();c.fillStyle=k<.4?'rgba(126,106,74,.10)':k<.72?'rgba(196,178,142,.11)':'rgba(112,116,66,.10)';
    blob(r()*S,r()*S,14+r()*46,10+r()*34);
  }
  for(let i=0;i<9000;i++){c.fillStyle=r()<.5?'rgba(70,58,38,.20)':'rgba(236,220,186,.20)';c.fillRect(r()*S,r()*S,.6+r()*1.8,.6+r()*1.8);}
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.uScale=t.vScale=.4;t.update(false);m.diffuseTexture=t;return m;
}
/** Four-metre tile: one-metre concrete slabs before the 2007 renewal. */
export function plazaMaterial(scene:Scene,style:'slabs'|'worn-slabs'|'red-paving'|'grey-pavers'|'bordered'){
  const m=noiseMaterial(scene,'plaza-'+style,style==='red-paving'?'#a58c76':style==='grey-pavers'?'#a4a39d':'#b0ada1',1,1985),t=m.diffuseTexture as DynamicTexture,c=t.getContext() as CanvasRenderingContext2D,r=seeded(2005);
  if(style==='bordered'){
    c.fillStyle='#76716a';c.fillRect(0,0,256,256);
    for(let row=0;row<20;row++)for(let col=-1;col<16;col++){
      const curb=row===0||row===19,red=row===1||row===18;
      const x=col*16+(row%2)*8,y=row*12.8;
      c.fillStyle=curb?'#cccac2':red?'#98534b':'#9e9c92';c.fillRect(x+.5,y+.5,15,11.8);
      c.fillStyle='rgba(255,255,255,'+r()*.12+')';c.fillRect(x+.5,y+.5,15,11.8);
    }
    t.anisotropicFilteringLevel=8;t.update(false);return m;
  }
  if(style==='grey-pavers'){
    // 2025 concrete pavers: 0.5 × 0.25 m stretcher bond in two greys.
    for(let row=0;row<16;row++)for(let col=-1;col<8;col++){const x=col*32+(row%2)*16,y=row*16;c.fillStyle=r()>.82?'#8f8e89':`rgba(${r()>.5?'235,234,228':'60,60,58'},${.05+r()*.1})`;c.fillRect(x+.6,y+.6,30.8,14.8);}
    c.strokeStyle='#7d7c77';c.lineWidth=.8;for(let row=0;row<16;row++){c.beginPath();c.moveTo(0,row*16);c.lineTo(256,row*16);c.stroke();for(let col=-1;col<9;col++){const x=col*32+(row%2)*16;c.beginPath();c.moveTo(x,row*16);c.lineTo(x,row*16+16);c.stroke();}}
    t.anisotropicFilteringLevel=8;t.update(false);return m;
  }
  const size=style==='red-paving'?16:64;
  c.lineWidth=style==='worn-slabs'?1.8:.7;c.strokeStyle=style==='red-paving'?'#775e4d':'#7c8070';
  for(let row=0;row<256/size;row++)for(let col=0;col<256/size;col++){
    const x=col*size,y=row*size;c.fillStyle=style==='red-paving'?(row%8===0||col%8===0?'#945748':`rgba(223,214,183,${.08+r()*.15})`):`rgba(235,231,212,${r()*.12})`;c.fillRect(x+1,y+1,size-2,size-2);c.strokeRect(x,y,size,size);
    if(style==='worn-slabs'&&r()>.45){c.beginPath();c.moveTo(x+size*.2,y);c.lineTo(x+size*.4,y+size*.45);c.lineTo(x+size,y+size*.75);c.stroke();}
  }
  t.anisotropicFilteringLevel=8;t.update(false);return m;
}
export const loggiaCladding=maker('loggia',(scene,base:string='#9caaa9')=>{
  const m=noiseMaterial(scene,'ribbed-gray-loggia'+(base==='#9caaa9'?'':'-'+base),base,1,44),t=m.diffuseTexture as DynamicTexture,c=t.getContext() as CanvasRenderingContext2D;
  for(let x=0;x<256;x+=4){c.fillStyle='rgba(47,61,61,.19)';c.fillRect(x,0,1,256);c.fillStyle='rgba(230,235,228,.15)';c.fillRect(x+1,0,1,256);}
  t.uScale=3;t.update(false);return m;
});

/** Original small painted-window textures for the II-57 module. No panorama
 * pixels are copied; the physical sill and concrete panels remain geometry. */
export const panelWindowMaterial=maker('panel-window',scene=>{
  const m=material(scene,'panel-window-pane','#ffffff'),t=new DynamicTexture('panel-window-authored',128,scene,true),c=t.getContext() as CanvasRenderingContext2D;
  c.fillStyle='#d4d9d2';c.fillRect(0,0,128,128);
  c.fillStyle='#8d9994';c.fillRect(6,5,116,119);
  const glass=c.createLinearGradient(0,7,128,120);glass.addColorStop(0,'#92aaae');glass.addColorStop(.55,'#6f8589');glass.addColorStop(1,'#5a7477');
  c.fillStyle=glass;c.fillRect(10,9,108,110);
  c.fillStyle='rgba(209,222,215,.26)';c.fillRect(13,11,32,26);c.fillRect(72,14,17,38);
  c.fillStyle='#e2e5dc';c.fillRect(61,6,5,115);c.fillRect(8,72,112,4);
  c.fillStyle='#c6ccc5';c.fillRect(4,119,120,7);c.fillRect(2,0,3,128);c.fillRect(123,0,3,128);
  // The number of a window is counted in repeats of its picture.
  t.wrapU=Texture.WRAP_ADDRESSMODE;t.update(false);m.diffuseTexture=t;m.specularColor.set(.08,.09,.09);m.backFaceCulling=false;return m;
});

export function panelBalconyGlazing(scene:Scene,warm=false) {
  const name=warm?'warm':'blue',m=material(scene,'panel-balcony-glazing-'+name,'#ffffff'),t=new DynamicTexture('panel-glazing-'+name,256,scene,true),c=t.getContext() as CanvasRenderingContext2D;
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,warm?'#98938b':'#9baeb0');g.addColorStop(1,warm?'#6e6962':'#647e84');c.fillStyle=g;c.fillRect(0,0,256,256);
  c.fillStyle='rgba(217,225,215,.14)';for(const x of [18,100,185])c.fillRect(x,10,21,84);
  c.fillStyle=warm?'#b6aea3':'#d0d7d1';for(const x of [0,85,170,252])c.fillRect(x,0,4,256);
  c.fillRect(0,0,256,7);c.fillRect(0,249,256,7);
  t.update(false);m.diffuseTexture=t;m.specularColor.set(.11,.12,.12);m.backFaceCulling=false;return m;
}
/** Only immutable painted pixels are reused. GPU textures, lighting state
 * and material identities still belong to the current scene. */
class PaintedTiles {
  private cache=new Map<string,HTMLCanvasElement>();
  constructor(private limit:number){}
  get(key:string){
    const tile=this.cache.get(key);
    if(tile){this.cache.delete(key);this.cache.set(key,tile);}
    return tile;
  }
  save(key:string,tile:HTMLCanvasElement){
    if(!tile?.getContext)return;
    this.cache.set(key,tile);
    if(this.cache.size>this.limit)this.cache.delete(this.cache.keys().next().value!);
  }
}
// 192 x 256² and 64 x 512² pixels, at most 112 MiB of RGBA data.
const wallTextures=new WeakMap<Scene,Map<string,DynamicTexture>>(),sharedWalls=new WeakMap<Scene,Map<string,StandardMaterial>>();
const wallPaint=new PaintedTiles(192),facadePaint=new PaintedTiles(64);

/** Original reference-informed surfaces, with metric UVs; no panorama pixels. */
export const wallMaterial=maker('wall',(scene,finish:string,base:string)=>{
  const name='wall-'+finish+'-'+base,key=name+Boolean(panelSurface);
  let textures=wallTextures.get(scene);if(!textures)wallTextures.set(scene,textures=new Map());
  // Houses of one colour keep their own material but look at one texture.
  const ready=textures.get(key);
  if(ready?.getInternalTexture()){const m=material(scene,name,'#ffffff');m.diffuseTexture=ready;return m;}
  const image=wallPaint.get(key);
  if(image){
    const m=material(scene,name,'#ffffff'),t=new DynamicTexture(name+'-grain',image,scene,true);
    t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=4;
    t.update(false);m.diffuseTexture=t;textures.set(key,t);return m;
  }
  const m=noiseMaterial(scene,'wall-'+finish+'-'+base,base,1,66),t=m.diffuseTexture as DynamicTexture,c=t.getContext() as CanvasRenderingContext2D,r=seeded(92);
  if(finish==='cladding'||finish==='stucco') {
    // Smooth civic finishes should not inherit the rough concrete grain.
    c.fillStyle=base;c.fillRect(0,0,256,256);
    grain(c,256,'smooth-wall',specks(256,7000,'rgba(255,255,255,.025)','rgba(0,0,0,.018)',1),92);
    if(finish==='cladding'){
      c.fillStyle='rgba(72,74,67,.15)';for(let y=0;y<256;y+=32)c.fillRect(0,y,256,1);
      for(let x=0;x<256;x+=128)c.fillRect(x,0,1,256);
    }
  }else if(finish==='aggregate') {
    grain(c,256,'aggregate',(c,r)=>{for(let i=0;i<19000;i++){
      c.fillStyle=['#b5bdc3','#626e7a','#d2d5d3','#8d9aa8'][Math.floor(r()*4)];c.globalAlpha=.3+r()*.3;
      c.fillRect(r()*256,r()*256,.8+r()*1.2,.8+r()*1.2);
    }},92);
    c.fillStyle='#8f8f80';c.fillRect(0,0,256,2);c.fillRect(0,0,2,256);
  }else if(finish==='brick'){
    c.fillStyle='rgba(213,189,157,.65)';
    for(let row=0;row<24;row++){const y=row*256/24;c.fillRect(0,y,256,1);for(let x=-32;x<256;x+=32)c.fillRect(x+(row%2)*16,y,1,256/24);}
  }else if(finish==='mosaic'){
    // Original authored small-tile ceramic mosaic: pale/blue speckle with
    // beige panel joints, interpreted from 2025 public views; no source pixels.
    const tones=['#eef1f2','#e2e8ec','#d3dbe2','#bfcad5','#9fb0c3','#7487a0','#4f6380','#334562','#f6f5ef'],weights=[.26,.2,.14,.1,.07,.06,.05,.03,.09];
    c.fillStyle='#d6dce0';c.fillRect(0,0,256,256);
    for(let y=0;y<256;y+=2.56)for(let x=0;x<256;x+=2.56){
      let pick=r(),k=0;while(k<weights.length-1&&pick>weights[k]){pick-=weights[k];k++;}
      c.fillStyle=tones[k];c.fillRect(x,y,2.1,2.1);
    }
    c.fillStyle='rgba(196,182,150,.9)';c.fillRect(0,0,256,3);c.fillRect(0,0,3,256);
    c.fillStyle='rgba(120,110,90,.35)';c.fillRect(0,3,256,1);c.fillRect(3,0,1,256);
  }else if(finish==='metal'){
    for(let x=0;x<256;x+=8){c.fillStyle='rgba(30,35,34,.18)';c.fillRect(x,0,1,256);c.fillStyle='rgba(255,255,255,.2)';c.fillRect(x+2,0,1,256);}
  }else if(finish==='panel-concrete'){
    if(panelSurface){c.globalAlpha=.24;c.drawImage(panelSurface,0,0,256,256);c.globalAlpha=1;}
    c.fillStyle='#48483855';c.fillRect(0,0,256,2);c.fillRect(0,0,2,256);
    c.fillStyle='#fffef355';c.fillRect(0,2,256,1);c.fillRect(2,0,1,256);
    for(let i=0;i<60;i++){
      c.fillStyle='rgba(69,60,46,.04)';c.fillRect(r()*256,2,1+r()*3,r()*48);
    }
  }else {
    c.strokeStyle='rgba(95,100,94,.2)';c.lineWidth=1.5;c.strokeRect(0,0,256,256);
  }
  t.update(false);wallPaint.save(key,c.canvas);textures.set(key,t);return m;
});
/** One material per finish for trim that nobody repaints, so that equal trim shares a batch. */
export function sharedWall(scene:Scene,finish:string,base:string){
  let shared=sharedWalls.get(scene);if(!shared)sharedWalls.set(scene,shared=new Map());
  const key=finish+base,ready=shared.get(key);if(ready)return ready;
  const m=wallMaterial(scene,finish,base);shared.set(key,m);
  m.onDisposeObservable.addOnce(()=>{shared.delete(key);});
  return m;
}
/** A four-bay, four-floor atlas with actual frames, reveals, curtains and panel joints. */
export const facadeMaterial=maker('facade',(scene,year:Year,kind:string,variant:number,overrideColor?:string)=>{
  const m=material(scene,`facade-${year}-${kind}-${variant}`,'#ffffff');
  const key=JSON.stringify([year,kind,variant,overrideColor,Boolean(panelSurface)]),image=facadePaint.get(key);
  const texture=new DynamicTexture(m.name,image??512,scene,true);
  if(!image){
  const ctx=texture.getContext() as CanvasRenderingContext2D,random=seeded(variant*412+year);
  const panel=overrideColor??(kind==='brick'?['#ad8e73','#bea68d','#a9947f'][variant%3]:['#c2bfb0','#ccc9bc','#b6b8b0'][variant%3]);
  ctx.fillStyle=panel;ctx.fillRect(0,0,512,512);
  if(kind!=='brick'&&kind!=='paint'&&panelSurface) {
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
    const reflection=ctx.createLinearGradient(0,y+34,0,y+93);
    reflection.addColorStop(0,'#8da6ae');reflection.addColorStop(.55,panes[Math.floor(random()*panes.length)]);reflection.addColorStop(1,'#354346');
    ctx.fillStyle=reflection;ctx.fillRect(x+33,y+34,64,59);
    ctx.fillStyle='rgba(22,28,30,.32)';ctx.fillRect(x+33,y+34,64,5);ctx.fillRect(x+33,y+39,4,54);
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
  grain(ctx,512,'facade',specks(512,11000,'rgba(255,255,255,.035)','rgba(0,0,0,.035)',1.5),412,random(),random());
  facadePaint.save(key,ctx.canvas);
  }
  texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE;texture.anisotropicFilteringLevel=4;
  texture.update(false);m.diffuseTexture=texture;apartmentWindows(m,year+variant*33);return m;
});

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

/** Teal shopfront glazing with white diagonal (diamond) mullions. One texture
 * tile is one 2.4 m bay; authored from 2025 public views, no source pixels. */
export const latticeGlazing=(scene:Scene)=>named(scene,'lattice-shopfront-glazing',()=>makeLattice(scene));
const makeLattice=maker('lattice',scene=>{
  const m=material(scene,'lattice-shopfront-glazing','#ffffff'),t=new DynamicTexture('lattice-shopfront',256,scene,true),c=t.getContext() as CanvasRenderingContext2D;
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#4f8f96');g.addColorStop(1,'#2f6c74');c.fillStyle=g;c.fillRect(0,0,256,256);
  c.fillStyle='rgba(222,236,232,.28)';c.beginPath();c.moveTo(128,20);c.lineTo(236,128);c.lineTo(128,236);c.lineTo(20,128);c.closePath();c.fill();
  c.strokeStyle='#e9ece6';c.lineWidth=7;c.beginPath();c.moveTo(0,0);c.lineTo(256,256);c.moveTo(256,0);c.lineTo(0,256);c.stroke();
  c.lineWidth=10;c.strokeRect(0,0,256,256);
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.update(false);m.diffuseTexture=t;m.specularColor.set(.25,.25,.25);return m;
});
/** Painted circles on a low annex plinth (original authored pattern). */
export const muralMaterial=(scene:Scene)=>named(scene,'painted-mural-plinth',()=>makeMural(scene));
const makeMural=maker('mural',scene=>{
  const m=material(scene,'painted-mural-plinth','#ffffff'),t=new DynamicTexture('painted-mural',256,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(404);
  c.fillStyle='#c98f63';c.fillRect(0,0,256,256);
  const colors=['#d9473e','#3a78b5','#e9c650','#5ba06b','#f0ede0','#8e4fa0','#e48a3a'];
  for(let i=0;i<46;i++){const x=r()*256,y=r()*256,rad=10+r()*26;for(let k=4;k>0;k--){c.fillStyle=colors[Math.floor(r()*colors.length)];c.beginPath();c.arc(x,y,rad*k/4,0,Math.PI*2);c.fill();}}
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.update(false);m.diffuseTexture=t;return m;
});
/** Original sign plate texture; generic wording only (no logos reproduced). */
export const signMaterial=(scene:Scene,name:string,text:string,background:string,foreground:string)=>named(scene,'sign-'+name,()=>makeSign(scene,name,text,background,foreground));
const makeSign=maker('sign',(scene,name:string,text:string,background:string,foreground:string)=>{
  const m=material(scene,'sign-'+name,'#ffffff'),t=new DynamicTexture('sign-text-'+name,{width:512,height:128},scene,true),c=t.getContext() as CanvasRenderingContext2D;
  c.fillStyle=background;c.fillRect(0,0,512,128);c.fillStyle=foreground;c.textAlign='center';c.textBaseline='middle';
  let size=64;c.font=`bold ${size}px sans-serif`;while(c.measureText(text).width>470&&size>20){size-=4;c.font=`bold ${size}px sans-serif`;}
  // Rotated sign planes sample this canvas upside down, so draw it inverted.
  c.save();c.translate(0,128);c.scale(1,-1);c.fillText(text,256,68);c.restore();t.update(false);m.diffuseTexture=t;m.emissiveColor=color('#3a3a3a');return m;
});
/** Address plate over an entrance, original lettering. */
export const addressPlate=(scene:Scene,plate:string,text:string,background:string)=>named(scene,plate,()=>makePlate(scene,plate,text,background));
const makePlate=maker('address-plate',(scene,plate:string,text:string,background:string)=>{
  const tex=new DynamicTexture(plate.replace('plate','text'),{width:512,height:96},scene,false),ctx=tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle=background;ctx.fillRect(0,0,512,96);ctx.fillStyle='#f0ede3';ctx.textAlign='center';
  ctx.font='26px sans-serif';ctx.fillText(text,256,59);tex.update();
  const mat=material(scene,plate,'#ffffff');mat.diffuseTexture=tex;mat.emissiveColor=color('#333333');return mat;
});

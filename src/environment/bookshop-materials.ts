import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Scene} from '@babylonjs/core/scene';
import {seeded} from '../world/math';
import {color,grain,material,named,noiseMaterial,signMaterial} from './materials';

type Paint=CanvasRenderingContext2D;
type Random=()=>number;
const grey='#aca599',brick='#ad7162',cream='#d3bd9e',charcoal='#726f6d';
function tile(ctx:Paint,r:Random,x:number,y:number,w:number,h:number,fill:string,gap=1){
  ctx.fillStyle=fill;ctx.fillRect(x+gap/2,y+gap/2,w-gap,h-gap);
  ctx.fillStyle=r()<.45?'rgba(255,244,218,.08)':'rgba(40,23,20,.066)';
  ctx.fillRect(x+gap/2,y+gap/2,w-gap,h-gap);
  ctx.fillStyle='rgba(255,248,225,.19)';ctx.fillRect(x+gap/2,y+gap/2,w-gap,.85);
  ctx.fillStyle='rgba(47,31,24,.23)';ctx.fillRect(x+gap/2,y+h-gap/2-.9,w-gap,.9);
}

/** The grid is a metre per panel. Missing chips follow a joint and the repair
 * patches stop at the edge of the damaged panel. No photographic sampling. */
function slabs(ctx:Paint,r:Random,aged:boolean){
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=i*128,y=j*128;
    const patch=aged&&r()<.095;
    tile(ctx,r,x,y,128,128,patch?'#928e83':aged?'#b4b09f':'#c3c0b5',aged?2.45:1.55);
    if(!aged)continue;
    ctx.fillStyle='rgba(74,70,55,.52)';
    for(let k=0;k<8;k++)ctx.fillRect(x+r()*124,y,1+r()*5,r()*4);
    if(patch||r()>.32)continue;
    ctx.beginPath();ctx.moveTo(x,y+30);
    let at=30;
    for(let k=1;k<=16;k++){at=Math.max(2,Math.min(126,at+r()*19-6));ctx.lineTo(x+k*8,y+at);}
    ctx.strokeStyle='#736d5e';ctx.lineWidth=.85+r();ctx.stroke();
    ctx.fillStyle='rgba(69,72,48,.46)';ctx.fillRect(x+127,y+r()*60,2,18+r()*40);
  }
}

// Eight metres per repeat. Separate the little inset fields of the promenade
// from the 2 m red carpet modules and the single, non-repeating diamond.
function pavers(ctx:Paint,r:Random,design:string){
  const n=design==='band'?10:80,step=ctx.canvas.width/n;
  for(let row=0;row<n;row++){
    for(let col=0;col<n;){
      const x=Math.abs(col%20-9.5),z=Math.abs(row%20-9.5);
      const k=Math.max(x,z);
      let fill=grey;
      if(design==='carpet')fill=k>=9?cream:k<1?charcoal:k<2?cream:brick;
      else if(design==='band')fill=col>=3&&col<=6?brick:cream;
      else if(design==='grey'&&k<2)fill=k<1?brick:cream;
      const width=design==='band'||k>=8||k<2||col%20===7||col===n-1?1:2;
      tile(ctx,r,col*step,row*step,width*step,step,fill,design==='band'?1.5:1.12);
      col+=width;
    }
  }
  if(design==='inlay'){
    // Two light digits on a dark field in the southern panorama. These
    // pavers rotate with the diamond, including their mortar joints.
    const digits=['1110111','1010001','1010010','1010100','1010100','1010100','1110100'];
    const unit=23;
    ctx.save();ctx.translate(512,512);ctx.rotate(Math.PI/4);
    ctx.fillStyle='#72685c';ctx.fillRect(-10.5*unit,-10.5*unit,21*unit,21*unit);
    for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
      const edge=Math.max(Math.abs(i),Math.abs(j));
      const colour=edge===10||edge===7?cream:edge>7?brick:digits[3-j]?.[i+3]==='1'?cream:charcoal;
      tile(ctx,r,(i-.5)*unit,(j-.5)*unit,unit,unit,colour,1.15);
    }
    ctx.restore();
  }
}

// Two parallel walks share one atlas. Each one has its own border, so the
// narrow walk keeps the same brick size as the five metre promenade.
function alley(ctx:Paint,r:Random){
  const step=ctx.canvas.width/80;
  for(const [start,count] of [[0,28],[30,50]])for(let row=0;row<count;row++){
    const edge=Math.min(row,count-row-1);
    for(let i=0;i<80;){
      const gap=Math.abs(i%20-9.5),across=Math.abs(row-(count-1)/2);
      const square=Math.max(gap,count===50?Math.abs(across-10):across);
      const colour=edge===1||edge===5?cream:edge>1&&edge<5?'#9e635b':
        square<1?brick:square<2?cream:'#a59a87';
      const w=edge<=5?1:i===79||i%20===7||i%20===11||i%20===0&&row%2===0?1:2;
      tile(ctx,r,i*step,(start+row)*step,w*step,step,colour,1.05);
      i+=w;
    }
  }
}

function lining(ctx:Paint,r:Random){
  ctx.fillStyle='#827b6b';ctx.fillRect(0,0,512,512);
  for(let j=0;j<13;j++)for(let i=-1;i<13;i++){
    const x=(i+j%2*.5+.5)*512/13,y=(j+.5)*512/13;
    ctx.beginPath();
    for(let k=0;k<8;k++){
      const radius=14+r()*7;
      ctx.lineTo(x+Math.cos(k*Math.PI/4)*radius,y+Math.sin(k*Math.PI/4)*radius);
    }
    ctx.closePath();ctx.fillStyle=['#a69b85','#746d62','#b2ac9e','#857f79','#928573'][Math.floor(r()*5)];
    ctx.fill();ctx.strokeStyle='#c8bda2';ctx.lineWidth=1.6;ctx.stroke();
  }
}

/** Every pixel a little lighter or darker, by up to a sixteenth. */
function mineral(ctx:Paint,r:Random){
  const pixels=ctx.createImageData(1024,1024),data=pixels.data;
  // White lifts a middling grey less than black sinks it: hence the two weights.
  for(let i=0;i<data.length;i+=4){const n=r()-.5;data[i]=data[i+1]=data[i+2]=n>0?255:0;data[i+3]=n>0?n*80:n*-56;}
  ctx.putImageData(pixels,0,0);
}

function surface(scene:Scene,id:string){
  const size=id==='band'?128:['rubble','redBrick','facing','boards'].includes(id)?512:1024;
  const mat=material(scene,'plaza-bookshop-'+id,'#ffffff');
  const t=new DynamicTexture('bookshop-'+id,size,scene,true),ctx=t.getContext() as Paint,r=seeded(415);
  ctx.fillStyle=id==='slabs'?'#928e83':'#70645b';ctx.fillRect(0,0,size,size);
  if(id==='slabs'||id==='aged')slabs(ctx,r,id==='aged');
  else if(id==='alley')alley(ctx,r);
  else if(id==='boards'){
    for(let j=0;j<16;j++){
      tile(ctx,r,0,j*32,512,32,r()>.5?'#b28860':'#a7815c',2);
      ctx.fillStyle='rgba(83,48,21,.14)';
      for(let k=0;k<90;k++)ctx.fillRect(r()*512,j*32+2+r()*27,15+r()*84,.7);
    }
  }else if(id==='rubble')lining(ctx,r);
  else if(id==='redBrick'||id==='facing'){
    ctx.fillStyle=id==='redBrick'?'#b09986':'#6d605b';ctx.fillRect(0,0,size,size);
    for(let j=0;j<24;j++)for(let i=-1;i<8;i++)
      tile(ctx,r,(i+(j%2)/2)*64,j*512/24,64,512/24,id==='redBrick'?'#a15942':'#a39689',2.2);
  }else pavers(ctx,r,id);
  // One inexpensive pass of fine aggregate, mipmapped with the actual pattern.
  ctx.globalAlpha=id==='aged'?1:.6;grain(ctx,1024,'aggregate-pixels',mineral,415);ctx.globalAlpha=1;
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel=['redBrick','facing','rubble','boards'].includes(id)?2:4;t.update(false);
  mat.diffuseTexture=t;
  return mat;
}

/** Created lazily, so the two older eras never allocate modern mosaic maps. */
export function bookshopMaterials(scene:Scene,shared:Record<string,StandardMaterial>,year:number){
  const paints:Record<string,string>={stone:'#aba090',cap:'#844e44',slat:'#613a32',steel:'#27635a',
    blue:'#284c68',paper:'#d0d4c7',shadow:'#433e3e',petal:'#eee8d8',poppy:'#b23c31',lilac:'#875484',
    darkLeaf:'#41572c',gold:'#bf954f',silver:'#b7bcbe',slate:'#52616c',dial:'#e1d7bc',
    railPaint:year===1985?'#d5d4bd':'#53796a',spray:'#bce3e4',soffit:'#684639',pool:'#3f8f93',leaf0:'#697741',greenCoping:'#4f7a4a',soil:'#4a3a2e'};
  const tint=(key:string)=>paints[key]?color(paints[key]):
    ['metal','plinth','trim','oxide'].includes(key)?shared[key].diffuseColor:undefined;
  const get=(key:string):StandardMaterial=>shared[key]??(key==='bookSign'?signMaterial(scene,'dom-knigi','ДОМ КНИГИ','#434639','#dbd385'):
    named(scene,'plaza-bookshop-'+key,()=>key==='paint'?noiseMaterial(scene,'plaza-bookshop-paint','#ffffff',1):
      paints[key]?noiseMaterial(scene,'plaza-bookshop-'+key,paints[key],1):surface(scene,key)));
  return {get,tint};
}

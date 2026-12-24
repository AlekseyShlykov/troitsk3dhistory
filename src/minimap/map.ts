import { inPolygon } from '../world/math';
import { confidenceColors } from '../world/confidence';
import type { Building, Elevation, Point, Road, WorldData, Year } from '../world/types';
import { DEFAULT_YEAR } from '../world/types';
import { roadsAt, landAt } from '../timeline/environment';
import {courtsAt} from '../timeline/environment';
import {parkingAt} from '../timeline/environment';
import {isPedestrian,isUnpaved} from '../environment/surfaces';
import {sportsAt,fencesAt,spacesAt} from '../timeline/environment';

// Canvas2D only; no map tiles, runtime API key, or backend required.
export class MapView {
  selected:string|null=null;research=false;expanded=false;
  year:Year=DEFAULT_YEAR;
  private relief?:HTMLCanvasElement;
  private scale=1;private cx=0;private cz=0;private w=0;private h=0;
  constructor(readonly canvas:HTMLCanvasElement,readonly data:WorldData,readonly dem?:Elevation) {
    if(dem) {
      this.relief=document.createElement('canvas');this.relief.width=dem.columns;this.relief.height=dem.rows;
      const c=this.relief.getContext('2d')!,im=c.createImageData(dem.columns,dem.rows);
      for(let j=0;j<dem.rows;j++)for(let i=0;i<dem.columns;i++) {
        const at=(x:number,z:number)=>dem.heights[Math.max(0,Math.min(dem.rows-1,z))*dem.columns+Math.max(0,Math.min(dem.columns-1,x))];
        const h=at(i,j),shade=Math.max(.45,Math.min(1.3,1+(at(i-1,j)-at(i+1,j))*.12+(at(i,j+1)-at(i,j-1))*.08));
        const contour=Math.floor(h/5)!==Math.floor(at(i+1,j)/5)||Math.floor(h/5)!==Math.floor(at(i,j+1)/5);
        const p=((dem.rows-1-j)*dem.columns+i)*4,t=(h-dem.min)/(dem.max-dem.min);
        im.data[p]=(contour?45:45+t*42)*shade;im.data[p+1]=(contour?64:62+t*36)*shade;im.data[p+2]=(contour?43:47+t*18)*shade;im.data[p+3]=255;
      }
      c.putImageData(im,0,0);
    }
  }
  draw(buildings:Building[],player:Point|null=null,yaw=0,full=false) {
    const rect=this.canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,1.5);
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    const ctx=this.canvas.getContext('2d')!;this.w=w;this.h=h;
    const b=this.data.meta.bounds;
    this.scale=full||!player?Math.min(w/(b[2]-b[0]+30),h/(b[3]-b[1]+30)):Math.min(w,h)/230;
    this.cx=full||!player?(b[0]+b[2])/2:player[0];this.cz=full||!player?(b[1]+b[3])/2:player[1];
    const at=(p:Point)=>this.project(p);
    const key=[w,h,ratio,this.year,this.selected,this.research].join('/');
    if(w>0&&h>0&&(full||!player)){
      // The whole city keeps still beneath the arrow.
      let whole=this.whole;
      if(!whole||whole.key!==key||whole.buildings!==buildings||whole.roads!==this.data.roads){
        const layer=whole?.layer??document.createElement('canvas');layer.width=w;layer.height=h;
        this.base(layer.getContext('2d')!,buildings,ratio,full,at);
        whole=this.whole={key,layer,buildings,roads:this.data.roads};
      }
      ctx.drawImage(whole.layer,0,0);
    }else if(player&&w>0&&h>0){
      // A local overscan tile moves beneath the arrow. Repaint roads, woods
      // and buildings only on crossing its margin or changing the snapshot.
      let tile=this.tile;
      if(!tile||tile.key!==key||tile.buildings!==buildings||tile.roads!==this.data.roads||
          Math.abs(tile.x-this.cx)*this.scale>w/2||Math.abs(tile.z-this.cz)*this.scale>h/2){
        const layer=tile?.layer??document.createElement('canvas');
        layer.width=2*w;layer.height=2*h;
        this.base(layer.getContext('2d')!,buildings,ratio,false,p=>{
          const [x,y]=at(p);return [x+w/2,y+h/2];
        });
        tile=this.tile={key,x:this.cx,z:this.cz,layer,buildings,roads:this.data.roads};
      }
      const left=w/2+(this.cx-tile.x)*this.scale,top=h/2-(this.cz-tile.z)*this.scale;
      ctx.drawImage(tile.layer,Math.round(left),Math.round(top),w,h,0,0,w,h);
    }
    if(player) {
      const p=at(player);ctx.save();ctx.translate(...p);ctx.rotate(yaw);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,30*ratio,-Math.PI/2-.4,-Math.PI/2+.4);ctx.closePath();ctx.fillStyle='rgba(240,204,142,.13)';ctx.fill();
      ctx.beginPath();ctx.moveTo(0,-8*ratio);ctx.lineTo(-5*ratio,5*ratio);ctx.lineTo(0,2*ratio);ctx.lineTo(5*ratio,5*ratio);ctx.closePath();ctx.fillStyle='#efca8d';ctx.fill();ctx.restore();
    }
    ctx.fillStyle='#bdc8b8';ctx.font=`${12*ratio}px "PT Sans"`;ctx.textAlign='center';ctx.fillText('С',w-20*ratio,22*ratio);
    if(full) {
      ctx.font=`${10*ratio}px "PT Sans"`;ctx.fillStyle='#f2e3c3';ctx.textAlign='center';
      for(const [title,p] of [['Октябрьский проспект',[115,580]],['Центральная улица',[650,220]],['Сиреневый · пешеходный',[300,420]],['Площадь у Книжника',[305,5]]] as [string,Point][]){const q=at(p);ctx.fillText(title,...q);}
      ctx.fillStyle='rgba(18,31,28,.88)';ctx.fillRect(10*ratio,8*ratio,178*ratio,70*ratio);
      [['#7f8d96','Автомобильный проезд'],['#e1cfaa','Пешеходная дорожка'],['#c4a46e','Грунтовая тропинка']].forEach(([color,label],i)=>{
        ctx.strokeStyle=color;ctx.lineWidth=3*ratio;ctx.setLineDash(i===2?[3*ratio,2*ratio]:[]);ctx.beginPath();ctx.moveTo(18*ratio,(23+i*20)*ratio);ctx.lineTo(40*ratio,(23+i*20)*ratio);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle='#e2e4d6';ctx.textAlign='left';ctx.font=`${10*ratio}px "PT Sans"`;ctx.fillText(label,48*ratio,(26+i*20)*ratio);
      });
    }
    const metres=full?100:25,pixels=metres*this.scale;
    ctx.strokeStyle='#b5c1b0';ctx.lineWidth=ratio;ctx.beginPath();ctx.moveTo(14*ratio,h-18*ratio);ctx.lineTo(14*ratio+pixels,h-18*ratio);ctx.stroke();
    ctx.textAlign='left';ctx.font=`${10*ratio}px "PT Sans"`;ctx.fillText(metres+' м',14*ratio,h-24*ratio);
  }
  private tile?:{layer:HTMLCanvasElement;x:number;z:number;key:string;buildings:Building[];roads:Road[]};
  private whole?:{layer:HTMLCanvasElement;key:string;buildings:Building[];roads:Road[]};
  private drawn?:{year:Year;roads:Road[];list:Road[]};
  /** Roads of the year. The list is gathered again only when the year or the map changes. */
  private get roads(){
    const {data:{roads},year}=this;
    if(this.drawn?.roads!==roads||this.drawn.year!==year)this.drawn={year,roads,list:roadsAt(this.data,year)};
    return this.drawn.list;
  }
  private base(ctx:CanvasRenderingContext2D,buildings:Building[],ratio:number,full:boolean,at:(p:Point)=>Point){
    const {width,height}=ctx.canvas;
    /** Whether an outline can touch the picture. */
    const seen=(points:Point[],margin=4*ratio)=>{
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const p of points){const [x,y]=at(p);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
      return x1>=-margin&&y1>=-margin&&x0<=width+margin&&y0<=height+margin;
    };
    ctx.fillStyle='#1c302b';ctx.fillRect(0,0,width,height);
    if(this.relief&&this.dem) {
      const d=this.dem,p=at([d.x0,d.z0+(d.rows-1)*d.step]);
      ctx.imageSmoothingEnabled=true;ctx.drawImage(this.relief,...p,(d.columns-1)*d.step*this.scale,(d.rows-1)*d.step*this.scale);
    }
    for(const l of landAt(this.data,this.year)) {
      if(!['forest','wood','grass','playground'].includes(l.kind)||!seen(l.points))continue;
      ctx.beginPath();for(const ring of [l.points,...(l.holes??[])]){ring.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();}ctx.fillStyle=l.kind==='playground'?'#42534a':'#2d4437';ctx.fill('evenodd');
    }
    for(const r of this.roads) {
      if(!seen(r.points,r.width*this.scale+4*ratio))continue;
      ctx.beginPath();r.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});
      ctx.strokeStyle=isUnpaved(r)?'#c4a46e':r.kind==='cycleway'?'#ba7d70':isPedestrian(r)?'#e1cfaa':'#7f8d96';ctx.lineWidth=Math.max(1,r.width*this.scale);ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(isUnpaved(r)?[3*ratio,2*ratio]:[]);ctx.stroke();ctx.setLineDash([]);
    }
    for(const p of parkingAt(this.data,this.year)){
      ctx.beginPath();p.points.forEach((v,i)=>{const q=at(v);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle='#74818a';ctx.fill();if(full){const c=at(p.points.reduce((a,v)=>[a[0]+v[0]/p.points.length,a[1]+v[1]/p.points.length],[0,0] as Point));ctx.fillStyle='#f0e6cf';ctx.font=`${10*ratio}px "PT Sans"`;ctx.textAlign='center';ctx.fillText('P',...c);}
    }
    for(const s of spacesAt(this.data,this.year)){
      ctx.beginPath();s.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=this.year===2025?'#b49a7b':'#aaa89b';ctx.fill();
    }
    for(const court of courtsAt(this.data,this.year)){ctx.beginPath();court.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle='#657c80';ctx.fill();ctx.strokeStyle='#86b8d4';ctx.lineWidth=1.5*ratio;ctx.stroke();if(full){const c=at(court.points.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0] as Point));ctx.fillStyle='#f0e6cf';ctx.textAlign='center';ctx.font=`${10*ratio}px "PT Sans"`;ctx.fillText('Хоккей',c[0],c[1]);}}
    for(const s of sportsAt(this.data,this.year)){ctx.beginPath();s.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=s.kind==='football'?'#4e8958':'#7e9291';ctx.fill();ctx.strokeStyle='#d9dcc9';ctx.lineWidth=ratio;ctx.stroke();}
    for(const f of fencesAt(this.data,this.year)){if(!seen(f.points))continue;ctx.beginPath();f.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.strokeStyle='#a0b995';ctx.lineWidth=ratio;ctx.stroke();}
    for(const building of buildings) {
      if(!seen(building.footprint))continue;
      ctx.beginPath();building.footprint.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();
      ctx.fillStyle=this.selected===building.id?'#f2c475':this.research?confidenceColors[building.completed.confidence]:'#b6baab';ctx.fill();
      if(this.selected===building.id){ctx.strokeStyle='#ffdf9d';ctx.lineWidth=2;ctx.stroke();}
    }
  }
  project(p:Point):Point{return [this.w/2+(p[0]-this.cx)*this.scale,this.h/2-(p[1]-this.cz)*this.scale];}
  hit(clientX:number,clientY:number,buildings:Building[]) {
    const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*this.w,z=(clientY-rect.top)/rect.height*this.h;
    const p:Point=[this.cx+(x-this.w/2)/this.scale,this.cz-(z-this.h/2)/this.scale];
    return buildings.find(b=>inPolygon(p,b.footprint));
  }
}

import { inPolygon } from '../world/math';
import { confidenceColors } from '../world/confidence';
import type { Building, Elevation, Point, Road, WorldData, Year } from '../world/types';
import { DEFAULT_YEAR } from '../world/types';
import { roadsAt, landAt } from '../timeline/environment';
import {courtsAt} from '../timeline/environment';
import {parkingAt} from '../timeline/environment';
import {isPedestrian,isUnpaved} from '../environment/surfaces';
import {rectOf,type Rect} from '../environment/sector';
import {sportsAt,fencesAt,spacesAt} from '../timeline/environment';

type Lists={land:ReturnType<typeof landAt>;roads:Road[];parking:ReturnType<typeof parkingAt>;spaces:ReturnType<typeof spacesAt>;courts:ReturnType<typeof courtsAt>;sports:ReturnType<typeof sportsAt>;fences:ReturnType<typeof fencesAt>};
interface Tile {layer:HTMLCanvasElement;x:number;z:number;key:string;buildings:Building[];roads:Road[]}

// Canvas2D only; no map tiles, runtime API key, or backend required.
export class MapView {
  selected:string|null=null;research=false;expanded=false;
  year:Year=DEFAULT_YEAR;
  private relief?:HTMLCanvasElement;
  private scale=1;private cx=0;private cz=0;private w=0;private h=0;
  /** `fixed`: size and scale of a map that is not on the page, such as the one inside a headset. */
  constructor(readonly canvas:HTMLCanvasElement,readonly data:WorldData,readonly dem?:Elevation,private fixed?:{width:number;height:number;ratio:number}) {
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
    const {fixed}=this,rect=fixed?undefined:this.canvas.getBoundingClientRect(),ratio=fixed?.ratio??Math.min(devicePixelRatio,1.5);
    const w=fixed?.width??Math.round(rect!.width*ratio),h=fixed?.height??Math.round(rect!.height*ratio);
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
        for(const _ of this.base(layer.getContext('2d')!,buildings,ratio,full,at)){/* at once */}
        whole=this.whole={key,layer,buildings,roads:this.data.roads};
      }
      ctx.drawImage(whole.layer,0,0);
    }else if(player&&w>0&&h>0){
      // A local overscan tile moves beneath the arrow. Roads, woods and buildings are painted again
      // a little every frame, well before the walker comes to its margin; `work` goes on with it.
      const fits=(t?:Tile):t is Tile=>!!t&&t.key===key&&t.buildings===buildings&&t.roads===this.data.roads;
      const off=(t:Tile)=>Math.max(Math.abs(t.x-this.cx)*this.scale/w,Math.abs(t.z-this.cz)*this.scale/h);
      if(this.next&&(!fits(this.next)||off(this.next)>.45))this.next=undefined;
      if(!this.next&&(!fits(this.tile)||off(this.tile)>.22)){
        const layer=this.spare??document.createElement('canvas');this.spare=undefined;
        if(layer.width!==2*w||layer.height!==2*h){layer.width=2*w;layer.height=2*h;}
        const {cx,cz,scale}=this;
        this.next={key,x:cx,z:cz,layer,buildings,roads:this.data.roads,
          steps:this.base(layer.getContext('2d')!,buildings,ratio,false,([x,z])=>[w+(x-cx)*scale,h-(z-cz)*scale])};
      }
      // Without a picture for this place there is nothing to show meanwhile.
      if(this.next&&(!fits(this.tile)||off(this.tile)>.5))this.work(Infinity);
      const tile=this.tile!;
      const left=w/2+(this.cx-tile.x)*this.scale,top=h/2-(this.cz-tile.z)*this.scale;
      ctx.drawImage(tile.layer,Math.round(left),Math.round(top),w,h,0,0,w,h);
    }
    if(player) {
      const p=at(player);ctx.save();ctx.translate(...p);ctx.rotate(yaw);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,30*ratio,-Math.PI/2-.4,-Math.PI/2+.4);ctx.closePath();ctx.fillStyle='rgba(240,204,142,.13)';ctx.fill();
      ctx.beginPath();ctx.moveTo(0,-8*ratio);ctx.lineTo(-5*ratio,5*ratio);ctx.lineTo(0,2*ratio);ctx.lineTo(5*ratio,5*ratio);ctx.closePath();ctx.fillStyle='#efca8d';ctx.fill();ctx.restore();
    }
    ctx.fillStyle='#bdc8b8';ctx.font=`${12*ratio}px "PT Sans"`;ctx.textAlign='center';ctx.fillText('С',w-20*ratio,22*ratio);
    // In a headset the whole city is as large as a sheet of paper: words would cover it.
    if(full&&!this.fixed) {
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
  /** Go on painting the surroundings for about `budget` milliseconds. Call every frame. */
  work(budget:number){
    const {next}=this;if(!next)return;
    for(const end=performance.now()+budget;!next.steps.next().done;)if(performance.now()>=end)return;
    this.spare=this.tile?.layer;this.tile=next;this.next=undefined;
  }
  private tile?:Tile;private next?:Tile&{steps:Generator<void,void>};private spare?:HTMLCanvasElement;
  private whole?:{layer:HTMLCanvasElement;key:string;buildings:Building[];roads:Road[]};
  private drawn?:{year:Year;roads:Road[];lists:Lists};
  /** What is on the map in the year. It is gathered again only when the year or the map changes. */
  private get lists(){
    const {data,data:{roads},year}=this;
    if(this.drawn?.roads!==roads||this.drawn.year!==year)this.drawn={year,roads,lists:{
      land:landAt(data,year).filter(l=>['forest','wood','grass','playground'].includes(l.kind)),roads:roadsAt(data,year),
      parking:parkingAt(data,year),spaces:spacesAt(data,year),courts:courtsAt(data,year),sports:sportsAt(data,year),fences:fencesAt(data,year)}};
    return this.drawn.lists;
  }
  private boxes=new WeakMap<Point[],Rect>();
  /** One step for every few outlines. The caller's place must not change on the way. */
  private *base(ctx:CanvasRenderingContext2D,buildings:Building[],ratio:number,full:boolean,at:(p:Point)=>Point):Generator<void,void>{
    const {width,height}=ctx.canvas,{lists,scale,year}=this;let n=0;
    /** Whether an outline can touch the picture. */
    const seen=(points:Point[],margin=4*ratio)=>{
      let box=this.boxes.get(points);if(!box)this.boxes.set(points,box=rectOf(points));
      const [x0,y1]=at([box[0],box[1]]),[x1,y0]=at([box[2],box[3]]);
      return x1>=-margin&&y1>=-margin&&x0<=width+margin&&y0<=height+margin;
    };
    ctx.setLineDash([]);
    ctx.fillStyle='#1c302b';ctx.fillRect(0,0,width,height);
    if(this.relief&&this.dem) {
      const d=this.dem,p=at([d.x0,d.z0+(d.rows-1)*d.step]);
      ctx.imageSmoothingEnabled=true;ctx.drawImage(this.relief,...p,(d.columns-1)*d.step*scale,(d.rows-1)*d.step*scale);yield;
    }
    for(const l of lists.land) {
      if(!seen(l.points))continue;
      ctx.beginPath();for(const ring of [l.points,...(l.holes??[])]){ring.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();}ctx.fillStyle=l.kind==='playground'?'#42534a':'#2d4437';ctx.fill('evenodd');
      if(++n%12===0)yield;
    }
    for(const r of lists.roads) {
      if(!seen(r.points,r.width*scale+4*ratio))continue;
      ctx.beginPath();r.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});
      ctx.strokeStyle=isUnpaved(r)?'#c4a46e':r.kind==='cycleway'?'#ba7d70':isPedestrian(r)?'#e1cfaa':'#7f8d96';ctx.lineWidth=Math.max(1,r.width*scale);ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(isUnpaved(r)?[3*ratio,2*ratio]:[]);ctx.stroke();ctx.setLineDash([]);
      if(++n%12===0)yield;
    }
    yield;
    for(const p of lists.parking){
      if(!seen(p.points))continue;
      ctx.beginPath();p.points.forEach((v,i)=>{const q=at(v);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle='#74818a';ctx.fill();if(full){const c=at(p.points.reduce((a,v)=>[a[0]+v[0]/p.points.length,a[1]+v[1]/p.points.length],[0,0] as Point));ctx.fillStyle='#f0e6cf';ctx.font=`${10*ratio}px "PT Sans"`;ctx.textAlign='center';ctx.fillText('P',...c);}
    }
    for(const s of lists.spaces){
      if(!seen(s.points))continue;
      ctx.beginPath();s.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=year===2025?'#b49a7b':'#aaa89b';ctx.fill();
    }
    yield;
    for(const court of lists.courts){if(!seen(court.points))continue;ctx.beginPath();court.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle='#657c80';ctx.fill();ctx.strokeStyle='#86b8d4';ctx.lineWidth=1.5*ratio;ctx.stroke();if(full){const c=at(court.points.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0] as Point));ctx.fillStyle='#f0e6cf';ctx.textAlign='center';ctx.font=`${10*ratio}px "PT Sans"`;ctx.fillText('Хоккей',c[0],c[1]);}}
    for(const s of lists.sports){if(!seen(s.points))continue;ctx.beginPath();s.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=s.kind==='football'?'#4e8958':'#7e9291';ctx.fill();ctx.strokeStyle='#d9dcc9';ctx.lineWidth=ratio;ctx.stroke();}
    for(const f of lists.fences){if(!seen(f.points))continue;if(++n%25===0)yield;ctx.beginPath();f.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.strokeStyle='#a0b995';ctx.lineWidth=ratio;ctx.stroke();}
    yield;
    for(const building of buildings) {
      if(!seen(building.footprint))continue;
      if(++n%12===0)yield;
      ctx.beginPath();building.footprint.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();
      ctx.fillStyle=this.selected===building.id?'#f2c475':this.research?confidenceColors[building.completed.confidence]:'#b6baab';ctx.fill();
      if(this.selected===building.id){ctx.strokeStyle='#ffdf9d';ctx.lineWidth=2;ctx.stroke();}
    }
  }
  project(p:Point):Point{return [this.w/2+(p[0]-this.cx)*this.scale,this.h/2-(p[1]-this.cz)*this.scale];}
  /** The place in the city under a point of the picture. */
  placeAt(x:number,y:number):Point{return [this.cx+(x-this.w/2)/this.scale,this.cz-(y-this.h/2)/this.scale];}
  hit(clientX:number,clientY:number,buildings:Building[]) {
    const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*this.w,z=(clientY-rect.top)/rect.height*this.h;
    const p=this.placeAt(x,z);
    return buildings.find(b=>inPolygon(p,b.footprint));
  }
}

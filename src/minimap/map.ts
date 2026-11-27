import { inPolygon } from '../world/math';
import { confidenceColors } from '../world/confidence';
import type { Building, Point, WorldData } from '../world/types';

// Canvas2D only; no map tiles, runtime API key, or backend required.
export class MapView {
  selected:string|null=null;research=false;expanded=false;
  private scale=1;private cx=0;private cz=0;private w=0;private h=0;
  constructor(readonly canvas:HTMLCanvasElement,readonly data:WorldData) {}
  draw(buildings:Building[],player:Point|null=null,yaw=0,full=false) {
    const rect=this.canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,1.5);
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    const ctx=this.canvas.getContext('2d')!;this.w=w;this.h=h;
    const b=this.data.meta.bounds;
    this.scale=full||!player?Math.min(w/(b[2]-b[0]+30),h/(b[3]-b[1]+30)):Math.min(w,h)/230;
    this.cx=full||!player?(b[0]+b[2])/2:player[0];this.cz=full||!player?(b[1]+b[3])/2:player[1];
    const at=(p:Point)=>this.project(p);
    ctx.fillStyle='#1c302b';ctx.fillRect(0,0,w,h);
    for(const l of this.data.land) {
      if(!['forest','wood','grass','playground'].includes(l.kind))continue;
      ctx.beginPath();l.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle=l.kind==='playground'?'#42534a':'#2d4437';ctx.fill();
    }
    for(const r of this.data.roads) {
      ctx.beginPath();r.points.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});
      ctx.strokeStyle=r.kind==='footway'||r.kind==='path'?'#5e6c5a':'#829084';ctx.lineWidth=Math.max(.7,r.width*this.scale);ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
    }
    for(const building of buildings) {
      ctx.beginPath();building.footprint.forEach((p,i)=>{const q=at(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();
      ctx.fillStyle=this.selected===building.id?'#f2c475':this.research?confidenceColors[building.completed.confidence]:'#b6baab';ctx.fill();
      if(this.selected===building.id){ctx.strokeStyle='#ffdf9d';ctx.lineWidth=2;ctx.stroke();}
    }
    if(player) {
      const p=at(player);ctx.save();ctx.translate(...p);ctx.rotate(yaw);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,30*ratio,-Math.PI/2-.4,-Math.PI/2+.4);ctx.closePath();ctx.fillStyle='rgba(240,204,142,.13)';ctx.fill();
      ctx.beginPath();ctx.moveTo(0,-8*ratio);ctx.lineTo(-5*ratio,5*ratio);ctx.lineTo(0,2*ratio);ctx.lineTo(5*ratio,5*ratio);ctx.closePath();ctx.fillStyle='#efca8d';ctx.fill();ctx.restore();
    }
    ctx.fillStyle='#bdc8b8';ctx.font=`${12*ratio}px sans-serif`;ctx.textAlign='center';ctx.fillText('N',w-20*ratio,22*ratio);
    const metres=full?100:25,pixels=metres*this.scale;
    ctx.strokeStyle='#b5c1b0';ctx.lineWidth=ratio;ctx.beginPath();ctx.moveTo(14*ratio,h-18*ratio);ctx.lineTo(14*ratio+pixels,h-18*ratio);ctx.stroke();
    ctx.textAlign='left';ctx.font=`${10*ratio}px sans-serif`;ctx.fillText(metres+' m',14*ratio,h-24*ratio);
  }
  project(p:Point):Point{return [this.w/2+(p[0]-this.cx)*this.scale,this.h/2-(p[1]-this.cz)*this.scale];}
  hit(clientX:number,clientY:number,buildings:Building[]) {
    const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*this.w,z=(clientY-rect.top)/rect.height*this.h;
    const p:Point=[this.cx+(x-this.w/2)/this.scale,this.cz-(z-this.h/2)/this.scale];
    return buildings.find(b=>inPolygon(p,b.footprint));
  }
}

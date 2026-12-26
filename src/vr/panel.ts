import {Color3} from '@babylonjs/core/Maths/math.color';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Scene} from '@babylonjs/core/scene';
import {clockText,type Climate,type Weather} from '../environment/climate';
import type {Year} from '../world/types';
import {Board,own,plain} from './board';
import type {Vec} from './room';

/** What a press on the panel asks for. */
export type Wish=
  |{do:'year';year:Year}|{do:'hour';hour:number}|{do:'weather';weather:Weather}
  |{do:'sound'|'rich'|'calm'|'near'|'close'|'leave'}|{do:'map';x:number;y:number};
export interface Button {x:number;y:number;w:number;h:number;text:string;on:boolean;wish:Wish}
export interface PanelState {year:Year;city:string;street:string;climate:Climate;sound:boolean;rich:boolean;calm:boolean;near:boolean;fps:number;seen:number;hint:string[];leave:string}

export const PANEL={width:1260,height:860};
export const MAP={x:754,y:40,w:466,h:640};
const HOURS:[string,number][]=[['Утро',6],['День',12],['Вечер',19.5],['Ночь',23]];
const WEATHER:[string,Weather][]=[['Солнечно','sunny'],['Облачно','cloudy'],['Дождь','rain']];
const LEFT=40,WIDE=674,GAP=14;
/** The hour that is chosen, when it is one of those on the panel. */
const nearHour=(hour:number,to:number)=>Math.abs(hour-to)<.02;

/** All buttons of the panel. Kept apart from the painting, so that both agree on what is where. */
export function buttonsOf(s:PanelState):Button[]{
  const row=(y:number,h:number,items:[string,boolean,Wish][],x=LEFT,width=WIDE)=>items.map(([text,on,wish],i)=>{
    const w=(width-GAP*(items.length-1))/items.length;return {x:x+i*(w+GAP),y,w,h,text,on,wish};
  });
  return [
    ...row(158,104,([1985,2005,2025] as Year[]).map(y=>[String(y),s.year===y,{do:'year',year:y}])),
    ...row(322,76,HOURS.map(([t,h])=>[t,nearHour(s.climate.hour,h),{do:'hour',hour:h}])),
    ...row(412,76,WEATHER.map(([t,w])=>[t,s.climate.weather===w,{do:'weather',weather:w}])),
    ...row(548,76,[['Звуки улицы',s.sound,{do:'sound'}],['Дальше и с тенями',s.rich,{do:'rich'}]]),
    ...row(638,76,[['Тёмные края на ходу',s.calm,{do:'calm'}],[s.near?'Карта: рядом':'Карта: весь город',s.near,{do:'near'}]]),
    ...row(754,76,[['Закрыть меню',false,{do:'close'}],[s.leave,false,{do:'leave'}]],MAP.x-60,MAP.w+60)
  ];
}
export function wishAt(buttons:Button[],x:number,y:number):Button|undefined{
  const hit=buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);if(hit)return hit;
  if(x>=MAP.x&&x<=MAP.x+MAP.w&&y>=MAP.y&&y<=MAP.y+MAP.h)return {...MAP,text:'',on:false,wish:{do:'map',x:x-MAP.x,y:y-MAP.y}};
}

const FONT='"PT Sans",sans-serif',GOLD='#efca8d',PALE='#f2e9d3';
function rounded(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){c.beginPath();c.roundRect(x,y,w,h,r);}
/** Write smaller rather than over the edge. */
function fit(c:CanvasRenderingContext2D,text:string,size:number,weight:string,width:number){
  for(;size>18;size-=2){c.font=`${weight} ${size}px ${FONT}`;if(c.measureText(text).width<=width)break;}
}

/** The menu of the headset: buttons of the page cannot be seen there. */
export class Panel{
  readonly board:Board;private light:Mesh;private last='';buttons:Button[]=[];
  constructor(scene:Scene){
    this.board=new Board(scene,'vr-menu',PANEL.width,PANEL.height,20);
    // What the ray is on is marked by a mesh of its own: the picture need not be sent again.
    this.light=own(MeshBuilder.CreatePlane('vr-menu-light',{size:1},scene),undefined,21);
    const m=plain('vr-menu-light',scene);m.emissiveColor=new Color3(1,.86,.6);m.alpha=.2;this.light.material=m;this.light.parent=this.board.mesh;this.light.setEnabled(false);
  }
  get open(){return this.board.shown;}
  hang(at:Vec,yaw:number){this.board.hang(at,yaw,1.45,.16);}
  hide(){this.board.hide();}
  /** Paint again when anything on it has changed. `map` is a picture of the size of its place. */
  paint(s:PanelState,map:HTMLCanvasElement,mark:string){
    const key=JSON.stringify(s)+mark;if(key===this.last)return;this.last=key;
    const buttons=this.buttons=buttonsOf(s);
    this.board.paint(c=>{
      rounded(c,0,0,PANEL.width,PANEL.height,36);c.fillStyle='#172923';c.fill();c.lineWidth=3;c.strokeStyle='#4c6156';rounded(c,2,2,PANEL.width-4,PANEL.height-4,34);c.stroke();
      c.textBaseline='alphabetic';c.fillStyle='#aebcab';c.font=`26px ${FONT}`;c.fillText(s.city,LEFT,66);
      c.fillStyle=PALE;fit(c,s.street,46,'bold',WIDE);c.fillText(s.street,LEFT,122);
      c.fillStyle='#aebcab';c.font=`26px ${FONT}`;c.fillText('Время и погода',LEFT,304);c.fillText('Настройки',LEFT,530);
      c.textAlign='right';c.fillStyle=GOLD;c.fillText(clockText(s.climate.hour),LEFT+WIDE,304);
      c.fillStyle='#8fa093';if(s.fps)c.fillText(`видно ${s.seen} м · ${s.fps} кадров/с`,LEFT+WIDE,530);
      c.textAlign='left';c.fillStyle='#c5cfbf';c.font=`24px ${FONT}`;s.hint.forEach((line,i)=>c.fillText(line,LEFT,768+i*31));
      c.save();rounded(c,MAP.x,MAP.y,MAP.w,MAP.h,18);c.clip();c.drawImage(map,MAP.x,MAP.y,MAP.w,MAP.h);c.restore();
      c.fillStyle='#c5cfbf';c.fillText('Укажите место на карте, чтобы перейти туда',MAP.x,MAP.y+MAP.h+36,MAP.w);
      c.textAlign='center';c.textBaseline='middle';
      for(const b of buttons){
        rounded(c,b.x,b.y,b.w,b.h,14);c.fillStyle=b.on?GOLD:'#2b4239';c.fill();
        c.fillStyle=b.on?'#1c2d27':PALE;fit(c,b.text,b.wish.do==='year'?48:30,b.on||b.wish.do==='year'?'bold':'normal',b.w-24);c.fillText(b.text,b.x+b.w/2,b.y+b.h/2+2);
      }
    });
  }
  /** Mark what is under a ray. */
  point(b?:Button){
    this.light.setEnabled(!!b&&b.wish.do!=='map');if(!b)return;
    this.light.position.set((b.x+b.w/2-PANEL.width/2)/1000,(PANEL.height/2-b.y-b.h/2)/1000,-.004);this.light.scaling.set(b.w/1000,b.h/1000,1);
  }
}

/** Words that hang before the visitor for a while: what is loading, or what went wrong. */
export class Sign{
  readonly board:Board;private last='';
  constructor(scene:Scene,order=30){this.board=new Board(scene,'vr-sign',900,250,order);}
  say(title:string,line:string,share?:number){
    const key=title+line+(share===undefined?'':Math.round(share*50));if(key===this.last)return;this.last=key;
    this.board.paint(c=>{
      rounded(c,0,0,900,250,30);c.fillStyle='#172923ee';c.fill();c.textAlign='center';
      c.fillStyle=PALE;fit(c,title,50,'bold',820);c.fillText(title,450,92);
      c.fillStyle='#c5cfbf';fit(c,line,32,'normal',820);c.fillText(line,450,150);
      if(share===undefined)return;
      rounded(c,70,188,760,14,7);c.fillStyle='#3b5047';c.fill();rounded(c,70,188,Math.max(14,760*Math.min(1,share)),14,7);c.fillStyle=GOLD;c.fill();
    });
  }
}

/** A small plate below the eyes that opens the menu, for hands and glances: they have no buttons. */
export class Puck{
  readonly board:Board;private at:Vec=[Infinity,0,0];private yaw=0;
  constructor(scene:Scene){
    this.board=new Board(scene,'vr-puck',230,86,19);
    this.board.paint(c=>{rounded(c,2,2,226,82,40);c.fillStyle='#172923e6';c.fill();c.lineWidth=3;c.strokeStyle=GOLD;c.stroke();c.fillStyle=PALE;c.font=`bold 38px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText('Меню',115,45);});
  }
  /** Follows without haste: a thing that hangs on the eyes is hard to look at. */
  follow([x,y,z]:Vec,yaw:number){
    const turned=Math.abs(Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw)))>.75,moved=Math.hypot(x-this.at[0],z-this.at[2])>.35||Math.abs(y-this.at[1])>.3;
    if(turned)this.yaw=yaw;
    if(turned||moved||!this.board.shown){this.at=[x,y,z];if(!this.board.shown)this.yaw=yaw;this.board.hang(this.at,this.yaw,.85,.5);}
  }
}

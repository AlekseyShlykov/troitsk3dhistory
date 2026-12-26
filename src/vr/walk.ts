import type {Engine} from '@babylonjs/core/Engines/engine';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {City} from '../app/city-files';
import type {createStage} from '../app/stage';
import {Ambience} from '../audio/ambience';
import {saveClimate} from '../environment/climate';
import {Outdated,type EraGround,type GroundLoader} from '../environment/ground-loader';
import {LocalShadows} from '../environment/local-shadows';
import {YearsAhead} from '../environment/years-ahead';
import {MapView} from '../minimap/map';
import {cityAt,streetAt} from '../ui/location';
import {defaults} from '../ui/settings';
import {Sight} from '../world/sight';
import type {Point,Settings,Year} from '../world/types';
import {MARGIN,NEAR,type Progress} from '../world/world';
import {aim,type Aim} from './arc';
import {Ease} from './ease';
import {OVER} from './board';
import {Curtain,Markers} from './markers';
import {MAP,Panel,Puck,Sign,wishAt,type Button,type PanelState,type Wish} from './panel';
import type {Vec} from './room';
import type {Eyes,Pointer,View} from './view';
import {PACE,Walker} from './walker';

/** What the visitor has chosen in the menu. The hour and the weather are shared with the ordinary walk. */
interface Choice {rich:boolean;calm:boolean;sound:boolean}
const KEEP='troitsk-vr-v1',INK=2;
function choices():Choice{
  try{const c=JSON.parse(localStorage.getItem(KEEP)??'{}');return {rich:c.rich===true,calm:c.calm!==false,sound:c.sound===true};}catch{return {rich:false,calm:true,sound:false};}
}
/** A headset draws two pictures 72 times a second: by default the city is shown as far as it is the
 * ordinary walk begins with, without shadows and with fewer trees in the woods. */
export const cityFor=(rich:boolean):Settings=>({...defaults,renderDistance:rich?420:NEAR,vegetation:rich?.6:.4,shadows:rich});
/** What each pointer was doing a frame ago. */
interface Doing {pressed:boolean;menu:boolean;turned:boolean;used:boolean;aim?:Aim}
const SPOT=new Vector3(),wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const apart=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

/** The walk through the city in the first person. The city itself, its files, light and weather are
 * those of the ordinary walk; here is only what a headset needs instead of the page and the figure. */
export class Walk{
  year:Year;view!:View;switching=false;choice=choices();settings=cityFor(this.choice.rich);leave=()=>{};
  readonly walker:Walker;readonly panel:Panel;private puck:Puck;private sign:Sign;private marks:Markers;private curtain:Curtain;
  private sight:Sight;private ambience=new Ambience();private ahead:YearsAhead;private shadows:LocalShadows;
  private map:MapView;private ease=new Ease(this.settings.renderDistance);private doing=new Map<string,Doing>();private quit=new AbortController();
  private standing=false;private greeting=false;private opening=0;private hush=0;private before=performance.now();private painted=0;private counted=0;private rate=0;private signYaw=0;
  where:{at:Point;heading:number};private own:{data:AbstractMesh[];length:number}={data:[],length:0};
  /** The head inside the visitor's own room, and all pointers of the last frame. */
  private head:Vec=[0,1.6,0];private hands:Pointer[]=[];
  /** The map shows the surroundings instead of the whole city. */
  private mapNear=false;
  /** Shown to the checks. */
  frames=0;aimed?:Aim;
  constructor(private engine:Engine,private stage:ReturnType<typeof createStage>,private grounds:GroundLoader,private city:City,year:Year,at:Point,heading:number){
    const {scene,world,shadow,sun}=stage;this.year=year;this.where={at,heading};
    this.walker=new Walker(world.collision,(x,z,y)=>world.heightAt(x,z,y));
    this.panel=new Panel(scene);this.puck=new Puck(scene);this.sign=new Sign(scene);this.marks=new Markers(scene);this.curtain=new Curtain(scene);
    this.sight=new Sight(NEAR,this.settings.renderDistance);this.ahead=new YearsAhead(grounds,this.near);this.shadows=new LocalShadows(shadow,sun,world,[]);
    this.map=new MapView(document.createElement('canvas'),city.data,city.dem,{width:MAP.w*INK,height:MAP.h*INK,ratio:INK*1.5});
    // While the city is being exchanged nothing of it is looked at: only what belongs to the visitor is drawn.
    const all=scene.getActiveMeshCandidates;
    scene.getActiveMeshCandidates=()=>{
      if(!this.switching||!this.curtain.closed)return all.call(scene);
      const {own}=this;own.data=scene.meshes.filter(m=>m.renderingGroupId===OVER);own.length=own.data.length;return own;
    };
    world.onTrouble=()=>this.say('Нет связи с сайтом','Дальняя часть города появится, когда связь вернётся.');
  }
  private get near(){return Math.min(NEAR,this.settings.renderDistance)+MARGIN;}
  /** Build the city around the beginning of the walk. */
  async begin(progress:Progress){
    const {world,scene}=this.stage;scene.shadowsEnabled=this.settings.shadows;
    await world.open(this.year,this.settings,this.where.at,this.grounds.get(this.year),progress,this.quit.signal);
    this.where.at=world.collision.safePosition(this.where.at);
    this.settled();void this.edits();
  }
  /** After the city of a year has been built. */
  private settled(){
    const {world,atmosphere}=this.stage;atmosphere.configure(world,this.sight.range,this.where.at);this.map.year=this.year;this.map.draw(world.buildings,this.where.at,0,!this.mapNear);
  }
  /** Go on in the headset, or back on the screen, from the same place. `veiled`: until the city can be drawn there. */
  through(view:View,veiled:boolean){
    this.view=view;this.standing=false;this.greeting=view.inside;this.opening=veiled?performance.now():0;this.doing.clear();this.panel.hide();this.puck.board.hide();
    Object.assign(this.walker.room,{x:0,y:0,z:0,yaw:0});if(!view.inside)view.place(this.walker.room);
  }
  frame(){
    const {stage:{scene,world,atmosphere,climate},walker,walker:{room},view}=this,now=performance.now(),real=(now-this.before)/1000,dt=Math.min(real,.1);this.before=now;this.frames++;
    const eyes=view?.eyes();
    if(eyes){
      // Steps and turns move the room around the head.
      const head=this.head=room.into(eyes.at),turned=eyes.yaw-room.yaw,at=()=>room.out(head);
      if(!this.standing){
        this.standing=true;const h=at();room.turn(this.where.heading-eyes.yaw,[h[0],h[2]]);walker.jump(at(),this.where.at);
      }
      this.hands=view.pointers();this.act(this.switching||this.opening?[]:this.hands,eyes,at,dt);
      walker.settle(at(),dt);const place=at();this.where={at:[place[0],place[2]],heading:room.yaw+turned};
      view.place(room);view.reach(this.sight.range+40);
      this.dress(eyes,place,dt);
    }
    if(!this.switching){
      const p=this.where.at,due=world.pending?world.urgency(p)/this.settings.renderDistance:1;
      // A frame of a headset is short: what is far ahead has time.
      world.stream(p,this.settings.renderDistance,!view?.inside?5:due<.6?6:due<.85?4:2);
      this.ease.frame(real,this.opening?undefined:view?.rate());
      if(this.sight.update(dt,world.pending?world.urgency(p):Infinity,this.ease.range))atmosphere.refresh(this.sight.range);
      const angle=atmosphere.tick(dt,this.sight.range,real);atmosphere.follow(world,p,1);
      if(this.settings.shadows)this.shadows.update(SPOT.set(p[0],room.y,p[1]),angle);
      if(this.choice.sound)this.ambience.update(dt,walker.speed,this.year,climate.weather==='rain',atmosphere.light.day);
      this.ahead.consider(this.year,p,walker.speed>.2||world.pending>0||!!this.opening||document.hidden,now);
    }
    scene.render();
    if(this.opening&&now-this.opening>400&&(this.drawable()||now-this.opening>9000))this.opening=0;
  }
  /** Resolves when the view can be shown as a whole. */
  async drawn(limit:number){for(const end=performance.now()+limit;performance.now()<end;){await wait(60);if(this.frames>2&&this.drawable())return;}}
  /** Begin on the screen of the page with the menu open: it says how to walk. */
  greet(){const eyes=this.view.eyes();if(eyes)this.menu(eyes);}
  /** Whether everything in view has its programs on the graphics card. */
  private drawable(){
    const seen=this.stage.scene.getActiveMeshes();if(!seen.length)return false;
    for(let i=0;i<seen.length;i++)if(!seen.data[i].isReady(true))return false;
    return true;
  }
  private act(pointers:Pointer[],eyes:Eyes,at:()=>Vec,dt:number){
    const {world}=this.stage,{walker,walker:{room},panel}=this,reach=new Map<string,number>(),sticks=pointers.filter(p=>!p.bare||p.key==='mouse');
    const step:Point=[0,0];let fast=false,over:Button|undefined,aimed:Aim|undefined;
    const go=(a?:Aim)=>{if(a?.free)walker.jump(at(),[a.end[0],a.end[2]],a.end[1]+.05);};
    for(const p of pointers){
      const d=this.doing.get(p.key)??{pressed:false,menu:false,turned:false,used:false};this.doing.set(p.key,d);
      const hit=panel.board.meet(p.from,p.along),button=hit&&wishAt(panel.buttons,hit.x,hit.y),plate=this.puck.board.meet(p.from,p.along);
      over??=button;reach.set(p.key,hit?.distance??plate?.distance??(panel.open?1.4:0));
      if(p.pressed&&!d.pressed){
        d.used=!!hit||!!plate;
        if(plate&&!hit)this.menu(eyes);else if(button){p.buzz?.();this.grant(button.wish);}
      }
      if(p.menu&&!d.menu){if(panel.open)panel.hide();else this.menu(eyes);}
      // The left stick walks, the right one turns and throws; a single controller does both with one stick.
      const alone=sticks.length<2,walks=alone||p.hand==='left',turns=p.key!=='mouse'&&(alone||p.hand!=='left'),throws=turns&&!alone&&p.stick[1]>.7&&Math.abs(p.stick[0])<.6;
      if(walks){if(!turns||Math.abs(p.stick[1])>.2)step[1]=p.stick[1];if(!turns)step[0]=p.stick[0];fast||=p.fast;}
      if(turns){
        const side=Math.abs(p.stick[0]);
        if(side>.7&&!d.turned&&!d.aim){const h=at();room.turn(Math.sign(p.stick[0])*PACE.turn,[h[0],h[2]]);d.turned=true;}else if(side<.35)d.turned=false;
      }
      if(p.pressed&&!d.used||throws)aimed=d.aim=aim(p.from,p.along,p.straight,world.collision,(x,z,y)=>world.heightAt(x,z,y));
      else if(d.aim){go(d.aim);d.aim=undefined;}
      d.pressed=p.pressed;d.menu=p.menu;
    }
    // Fingers that have opened are gone together with their pointer.
    for(const [key,d] of this.doing)if(!pointers.some(p=>p.key===key)){go(d.aim);this.doing.delete(key);}
    if(Math.hypot(...step)<.15)step[0]=step[1]=0;
    walker.walk(dt,at(),eyes.yaw,step,fast);
    panel.point(over);this.marks.hold(pointers,p=>this.doing.get(p.key)?.aim?0:reach.get(p.key)??0);this.marks.jump(this.aimed=aimed);
  }
  /** Everything that hangs around the visitor. */
  private dress(eyes:Eyes,at:Vec,dt:number){
    const {panel,sign,puck,stage:{scene}}=this,now=performance.now(),busy=this.switching||!!this.opening;
    this.curtain.draw(busy,at,scene.fogColor,this.opening&&!this.curtain.closed?1:dt);
    this.marks.shade({...eyes,at},this.choice.calm&&this.view.inside&&this.walker.speed>.4,dt);
    if(sign.board.shown){
      if(!busy&&now>this.hush)sign.board.hide();
      else if(apart(eyes.yaw,this.signYaw)>.8||Math.hypot(at[0]-sign.board.place[0],at[2]-sign.board.place[2])>3.2)this.hangSign(at,eyes.yaw);
    }else if(busy||now<this.hush)this.hangSign(at,eyes.yaw);
    if(this.opening)sign.say('Троицк, '+this.year,'Открываем город…');
    // The first thing to see is the menu: it says how to walk.
    else if(this.greeting&&!busy){this.greeting=false;this.menu({...eyes,at});}
    if(panel.open){
      const [x,,z]=panel.board.place;if(Math.hypot(at[0]-x,at[2]-z)>3||busy)panel.hide();
      else if(now-this.painted>260){this.painted=now;this.paint();}
    }
    // Controllers have a button for the menu; for hands and glances it hangs below the eyes.
    const bare=this.view.inside&&!busy&&!panel.open&&!this.buttons;
    if(bare)puck.follow(at,eyes.yaw);else puck.board.hide();
  }
  private hangSign(at:Vec,yaw:number){this.signYaw=yaw;this.sign.board.hang(at,yaw,2,.12);}
  /** Whether the visitor holds something with buttons. */
  private get buttons(){return this.hands.some(p=>!p.bare);}
  private menu(eyes:Eyes){this.panel.hang(eyes.at,eyes.yaw);this.painted=performance.now();this.paint();}
  private paint(){
    const {stage:{world,climate},where:{at,heading},view}=this,yaw=Math.round(heading*8)/8,inside=view.inside,controllers=inside&&this.buttons;
    // Every new figure sends the whole picture to the graphics card again.
    if(performance.now()-this.counted>1500){this.counted=performance.now();this.rate=Math.round(this.engine.getFps());}
    this.map.draw(world.buildings,at,yaw,!this.mapNear);this.map.work(2);
    const state:PanelState={year:this.year,city:cityAt(this.year),street:streetAt(this.city.data,at,this.year),climate:{...climate},sound:this.choice.sound,rich:this.choice.rich,calm:this.choice.calm,near:this.mapNear,
      fps:inside?this.rate:0,seen:Math.round(this.sight.range/10)*10,leave:inside?'Выйти из VR':'Закончить',
      hint:controllers?['Левый стик — идти, правый — поворот.','Курок — прыжок туда, куда светит луч.','Кнопки A, B, X, Y — это меню.']:
        inside?['Сведите пальцы, глядя на землю:','окажетесь там, где их отпустите.','Меню висит чуть ниже взгляда.']:['W A S D — идти, мышь — осмотреться.','Щелчок по земле — прыжок туда.','M — это меню.']};
    this.panel.paint(state,this.map.canvas,[Math.round(at[0]/4),Math.round(at[1]/4),yaw].join());
  }
  /** Say something for a few seconds. */
  say(title:string,line:string,seconds=5){this.sign.say(title,line);this.hush=performance.now()+seconds*1000;}
  private grant(w:Wish){
    const {stage:{climate,atmosphere,castShadows},choice}=this;
    if(w.do==='year'){void this.change(w.year);return;}
    if(w.do==='close'){this.panel.hide();return;}
    // Not in the middle of a frame: the rest of it would still use the room of the headset.
    if(w.do==='leave'){setTimeout(()=>this.leave());return;}
    if(w.do==='map'){const p=this.map.placeAt(w.x*INK,w.y*INK);void this.travel(p);return;}
    if(w.do==='hour'||w.do==='weather'){if(w.do==='hour'){climate.hour=w.hour;climate.cycle=false;}else climate.weather=w.weather;atmosphere.refresh(this.sight.range);saveClimate(climate);}
    else if(w.do==='near')this.mapNear=!this.mapNear;
    else{
      choice[w.do]=!choice[w.do];try{localStorage.setItem(KEEP,JSON.stringify(choice));}catch{/* An optional preference. */}
      if(w.do==='sound')void this.ambience.toggle(defaults.volume);
      if(w.do==='rich'){this.settings=cityFor(choice.rich);this.ease=new Ease(this.settings.renderDistance);castShadows(choice.rich);void this.change(this.year,true);return;}
    }
    this.paint();
  }
  /** Work on the city behind the curtain. The headset goes on drawing: a picture that stands still would follow the head. */
  private async behind(title:string,line:string,work:(progress:Progress)=>Promise<void>){
    if(this.switching)return;
    this.switching=true;this.hush=0;this.sign.say(title,line,0);
    try{for(let i=0;i<12&&!this.curtain.closed;i++)await wait(40);await work(async(share,message)=>{this.sign.say(title,message,share);});}
    finally{this.switching=false;this.before=performance.now();if(this.view.inside)this.opening=performance.now();}
  }
  async change(year:Year,again=false){
    if(this.switching||year===this.year&&!again)return;
    const {world}=this.stage;let trouble:unknown;
    await this.behind(year+' год','Загружаем карту…',async progress=>{
      this.sight.restart(this.settings.renderDistance);this.grounds.around(year,this.where.at,this.near);
      // The city on display is only given up when the other one is at hand.
      const ground:EraGround|undefined=await this.grounds.get(year).catch(error=>{trouble=error;return undefined;});if(!ground)return;
      if(!await world.open(year,this.settings,this.where.at,Promise.resolve(ground),progress,this.quit.signal))return;
      this.year=year;this.stand(this.where.at);this.settled();
    });
    if(trouble){console.warn('Year '+year,trouble);this.say(trouble instanceof Outdated?'Вышла новая версия города':`Не удалось загрузить ${year} год`,trouble instanceof Outdated?'Снимите очки и обновите страницу.':'Проверьте связь и попробуйте ещё раз.');}
    else void this.edits();
  }
  /** Go to another place, once the city is there. */
  async travel(to:Point){
    const {world}=this.stage,near=Math.min(NEAR,this.settings.renderDistance);let place:Point;
    try{place=world.collision.safePosition(to);}catch{this.say('Туда не попасть','Это место за краем карты.');return;}
    if(world.away(place,near)){
      await this.behind('Идём на новое место','Строим дома…',async progress=>{this.sight.restart(this.settings.renderDistance);this.stage.atmosphere.refresh(this.sight.range);await world.arrive(place,near,progress,this.quit.signal);this.stand(place);});
    }else this.stand(place);
    this.panel.hide();
  }
  /** Set the visitor down. The head may be anywhere in the real room. */
  private stand(to:Point){
    const {walker}=this;walker.jump(walker.room.out(this.head),to);this.where.at=to;this.view.place(walker.room);
  }
  /** Edits of the map kept in this browser appear in their place, as in the ordinary walk. */
  private async edits(){
    const year=this.year;
    try{const era=await this.grounds.complete(year);if(this.switching||year!==this.year||!era.edited||era.edited.same)return;await this.stage.world.amend(era,this.settings.vegetation);}
    catch(error){console.warn('The edits of the map are not shown',year,error);}
  }
  dispose(){this.quit.abort();this.ahead.stop();this.ambience.dispose();}
}

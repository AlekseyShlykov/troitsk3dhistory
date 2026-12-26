import '../ui/style.css';
import './style.css';
import {Engine} from '@babylonjs/core/Engines/engine';
import {loadCity} from '../app/city-files';
import {renewed} from '../app/renew';
import {createStage} from '../app/stage';
import {loadFenceAsset} from '../environment/fences';
import {GroundLoader} from '../environment/ground-loader';
import {loadSurfaceTextures} from '../environment/materials';
import {loadVehicles} from '../environment/vehicles';
import {LoadingScreen} from '../ui/loading';
import {DEFAULT_YEAR,type Point,type Year} from '../world/types';
import {MARGIN,NEAR} from '../world/world';
import {Headset,headsetPresent} from './headset';
import {linkTo,placeOf,within} from '../app/link';
import {Screen} from './screen';
import {Walk} from './walk';

const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
/** What the page shows: `absent` no headset, `loading`, `ready` to enter, `walking` in the headset or on the screen. */
const show=(state:'absent'|'loading'|'ready'|'walking')=>{document.body.dataset.state=state;};
const complain=(text:string)=>{$('#vr-trouble').textContent=text;$('#vr-trouble').hidden=!text;};
let walk:Walk|undefined;

/** The same city, files and light as on the ordinary page; only the visitor is another one. */
async function load(){
  show('loading');$('#loading').hidden=false;const loading=new LoadingScreen();
  try{
    await loading.stage(2,'Загружаем карту города…');
    if(!Engine.isSupported())throw Error('Браузер не поддерживает WebGL. Включите аппаратное ускорение и обновите страницу.');
    let arrived=0;const asset=async<T>(task:Promise<T>)=>{const result=await task;loading.update(3+17*++arrived/8,'Загружаем модели и текстуры…');return result;};
    const assets=Promise.all([asset(loadVehicles()),asset(loadSurfaceTextures()),asset(document.fonts.load('16px "PT Sans"')),asset(document.fonts.load('bold 16px "PT Sans"')),asset(loadFenceAsset())]);
    const {city}=loadCity(asset),grounds=new GroundLoader(city),link=placeOf(location.hash),year:Year=link?.year??DEFAULT_YEAR,spawn:Point=JSON.parse(import.meta.env.VITE_SPAWN);
    grounds.begin(year,link?.at??spawn,NEAR+MARGIN);
    const [files,[vehicles]]=await Promise.all([city,assets]);
    await loading.stage(21,'Готовим город…');
    const canvas=$<HTMLCanvasElement>('#game'),engine=new Engine(canvas,true,{stencil:false,powerPreference:'high-performance',xrCompatible:!!navigator.xr},false);
    const stage=createStage(engine,files.data,vehicles),screen=new Screen(stage.scene,canvas),from=link&&within(link.at,files.data)?link:{at:spawn,heading:files.data.meta.heading};
    walk=new Walk(engine,stage,grounds,files,year,from.at,from.heading);
    await walk.begin(async(share,message)=>loading.update(23+share*66,message));
    walk.through(screen,false);screen.look(0);
    engine.runRenderLoop(()=>walk!.frame());addEventListener('resize',()=>engine.resize());
    addEventListener('pagehide',()=>{walk?.dispose();});
    await loading.stage(92,'Подготавливаем изображение…');await walk.drawn(8000);await loading.complete();
    setTimeout(()=>{$('#loading').hidden=true;},600);
    const back=()=>{screen.active=false;walk!.through(screen,false);screen.look(0);show('ready');void offer();};
    $('#vr-enter').onclick=async()=>{
      complain('');
      try{
        const asked=new URLSearchParams(location.search),headset=await Headset.enter(stage.scene,back,asked.has('one')||!asked.has('two')&&undefined);
        walk!.leave=()=>{void headset.leave();};walk!.through(headset,true);show('walking');
      }catch(error){console.error(error);show('ready');complain('Не удалось войти в VR. Проверьте, что очки включены, и попробуйте ещё раз.');}
    };
    $('#vr-screen').onclick=()=>{screen.active=true;walk!.leave=back;walk!.greet();show('walking');canvas.focus();};
    $<HTMLAnchorElement>('#vr-back').onclick=e=>{(e.currentTarget as HTMLAnchorElement).hash=linkTo({year:walk!.year,...walk!.where});};
    show('ready');
    (window as unknown as {__SOLNECHNAYA_VR__:unknown}).__SOLNECHNAYA_VR__={walk,stage,engine,screen};
  }catch(error){console.error(error);if(!renewed(error))loading.fail(error);}
}
/** The button only makes sense where a headset is at hand. */
async function offer(){const there=await headsetPresent();$('#vr-enter').hidden=!there;$('#vr-none').hidden=there;return there;}
$('#vr-look').onclick=()=>{void load();};
void offer().then(there=>{if(there)void load();else show('absent');});
// A headset that is plugged in later is offered as well.
navigator.xr?.addEventListener('devicechange',()=>{void offer().then(there=>{if(there&&!walk&&document.body.dataset.state==='absent')void load();});});

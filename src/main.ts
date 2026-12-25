import {GroundLoader,Outdated,type EraGround,digest,groundStamp} from './environment/ground-loader';
import {YearsAhead} from './environment/years-ahead';
import {LocalShadows} from './environment/local-shadows';
import {softShadows} from './environment/soft-shadows';
import {VisibleMeshes} from './world/visible-meshes';
import {MultiPick,CreatePickingRay} from '@babylonjs/core/Culling/ray.core';
import {Matrix} from '@babylonjs/core/Maths/math.vector';
import {BUILDING_MODEL_YEAR} from './buildings/presentation';
import './ui/style.css';
import './photos/style.css';
import {PhotoPanel} from './photos/panel';
import {ModelProposalPanel} from './models/panel';
import {Onboarding} from './ui/onboarding';
import {LoadingScreen,TransitionCover} from './ui/loading';
import {firstViewReady} from './ui/first-view';
import {cityAt,streetAt} from './ui/location';
import {photosRequest,type Capture} from './photos/client';
// Rendering side effects are registered explicitly below; importing the entire
// Babylon barrel would also load unrelated editors, audio and render pipelines.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/edgesRenderer';
import '@babylonjs/core/Rendering/outlineRenderer';
import { MARGIN, NEAR, World, type Progress } from './world/world';
import {Sight} from './world/sight';
import {Resolution} from './environment/resolution';
import { Player, movementConfig } from './player/controller';
import { Input } from './player/input';
import { OrbitCamera } from './camera/orbit';
import { MapView } from './minimap/map';
import { Ambience } from './audio/ambience';
import { Radio } from './audio/radio';
import { MapEditor } from './editor/map-editor';
import { loadFenceAsset } from './environment/fences';
import { applyMapEdits, loadMapEdits, pristineOf } from './editor/map-edits';
import { localToGeo, terrainHeight } from './world/math';
import { installElevation, absoluteHeight } from './world/elevation';
import { loadSettings, saveSettings } from './ui/settings';
import { CommentsPanel } from './comments/panel';
import { commentPlace, type CommentPlace } from './comments/place';
import { buildingHTML } from './historical-inspector/inspector';
import { HouseSources } from './historical-inspector/sources';
import {createAtmosphere} from './environment/atmosphere';
import {readClimate,saveClimate} from './environment/climate';
import {climateControls} from './ui/climate-controls';
import {loadReferences} from './research-references';
import {loadSurfaceTextures} from './environment/materials';
import type { Building, Elevation, Point, WorldData, Year } from './world/types';
import { DEFAULT_YEAR } from './world/types';
import {loadImportedPanels} from './buildings/imported-panel';
import {loadLowPanel} from './buildings/imported-low-panel';
import {indexCount} from './world/upload';
import {loadVehicles} from './environment/vehicles';

const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
let toastTimer:ReturnType<typeof setTimeout>;
const loading=new LoadingScreen(),cover=new TransitionCover();
function toast(message:string){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4000);}

async function start() {
  const canvas=$<HTMLCanvasElement>('#game');
  await loading.stage(2,'Загружаем карту города…');
  if(!Engine.isSupported())throw new Error('Браузер не поддерживает WebGL. Включите аппаратное ускорение и обновите страницу.');
  const search=new URLSearchParams(location.search),viewId=search.get('view'),referenceId=search.get('reference');
  // The build publishes the city without its notes, with the checksum of the whole.
  const lean=import.meta.env.VITE_CITY_PREFIX as string;
  const fetched=async(path:string,message:string)=>{
    // What has no version in its name is checked against the site: an old copy would not fit the finished files.
    const response=await fetch(import.meta.env.BASE_URL+path+'.json',{cache:lean&&path.startsWith(lean)?'default':'no-cache'}).catch(()=>undefined);
    if(!response?.ok)throw Error(message);
    return response;
  };
  const read=async(name:string,message:string)=>{
    // Counting the checksum of forty megabytes goes on beside the parsing.
    const bytes=await (await fetched('data/'+name,message)).arrayBuffer(),hash=digest(bytes);
    return {value:JSON.parse(new TextDecoder().decode(bytes)),hash:await hash};
  };
  const noCity='Не удалось загрузить карту города. Обновите страницу.';
  let notesApart=Boolean(lean);
  const readCity=async():Promise<{value:WorldData;hash:string}>=>{
    if(lean)try{const {digest:hash,world:value}=await (await fetched(lean+'city',noCity)).json();return {value,hash};}
    catch(error){console.warn('Loading the whole city data',error);notesApart=false;}
    return read('world',noCity);
  };
  let referenceError:unknown;
  const referenceRequest:Promise<Capture|undefined>=referenceId&&/^[a-f0-9-]{36}$/.test(referenceId)
    ?photosRequest('/'+referenceId).then(r=>r.reference.capture).catch(error=>{referenceError=error;})
    :Promise.resolve(undefined);
  // Percent of the usual time from here on: about a fifth goes to fetching, most of the rest to the houses.
  let arrived=0;
  const asset=async<T>(task:Promise<T>)=>{const result=await task;loading.update(3+17*++arrived/7,'Загружаем модели и текстуры…');return result;};
  const assets=Promise.all([asset(loadVehicles()),asset(loadSurfaceTextures()),asset(document.fonts.load('16px "PT Sans"')),asset(loadFenceAsset())]);
  const city=Promise.all([
    asset(readCity()),
    asset(read('elevation','Не удалось загрузить рельеф города. Обновите страницу.')),
    asset(loadMapEdits(import.meta.env.BASE_URL))
  ]).then(([world,elevation,{edits:mapEdits,built:builtEdits}])=>{
    const data:WorldData=world.value,dem:Elevation=elevation.value,pristine=pristineOf(data);
    const stamp=groundStamp(world.hash,elevation.hash,JSON.stringify(builtEdits));
    applyMapEdits(data,pristine,mapEdits);installElevation(dem);
    return {data,dem,pristine,mapEdits,builtEdits,stamp,datasetHash:world.hash};
  });
  // Ask for the ground of the usual year at once; it is checked against the map when both are here.
  const grounds=new GroundLoader(city);
  const near=Math.min(NEAR,loadSettings().renderDistance)+MARGIN;
  if(!viewId&&!referenceId)grounds.begin(DEFAULT_YEAR,JSON.parse(import.meta.env.VITE_SPAWN),near);
  const [{data,dem,pristine,mapEdits,datasetHash},view,capture]=await Promise.all([city,
    viewId?loadReferences().then(c=>c.views.find(v=>v.id===viewId)):undefined,referenceRequest]);
  const settings=loadSettings(),initialYear=capture?.gameYear??view?.year??DEFAULT_YEAR;
  grounds.prefetch(initialYear);
  const [vehicleAssets]=await assets;
  await loading.stage(21,'Готовим город…');
  const engine=new Engine(canvas,true,{stencil:true,preserveDrawingBuffer:false,powerPreference:'high-performance'},false);
  engine.renderEvenInBackground=false;
  const scene=new Scene(engine);scene.doNotHandleCursors=true;scene.clearColor=new Color4(.77,.83,.81,1);
  // Reject static batches outside the camera before Babylon checks materials,
  // LOD and transforms. The engine still tests the box of each survivor.
  // Moving objects and the independent shadow render list keep their own rules.
  const visible=new VisibleMeshes(scene);
  scene.getActiveMeshCandidates=()=>visible.collect();
  const instrumentation=new SceneInstrumentation(scene);instrumentation.captureFrameTime=true;instrumentation.captureRenderTime=true;instrumentation.captureActiveMeshesEvaluationTime=true;

  scene.fogMode=Scene.FOGMODE_LINEAR;scene.fogColor=new Color3(.77,.83,.79);scene.fogStart=100;scene.fogEnd=480;
  scene.ambientColor=new Color3(.26,.29,.24);scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;
  scene.imageProcessingConfiguration.contrast=1.07;scene.imageProcessingConfiguration.exposure=1.05;
  const ambient=new HemisphericLight('summer-sky',new Vector3(0,1,0),scene);ambient.intensity=.82;ambient.diffuse=new Color3(.88,.93,1);ambient.groundColor=new Color3(.36,.37,.26);
  const sun=new DirectionalLight('afternoon-sun',new Vector3(-.55,-1,.35),scene);sun.intensity=1.4;sun.diffuse=new Color3(1,.91,.72);
  sun.shadowMinZ=1;sun.shadowMaxZ=220;sun.orthoLeft=-80;sun.orthoRight=80;sun.orthoTop=80;sun.orthoBottom=-80;sun.autoUpdateExtends=false;
  const shadow=softShadows(1024,sun);shadow.bias=.0015;shadow.normalBias=.12;shadow.forceBackFacesOnly=true;shadow.setDarkness(.24);
  const climate=readClimate(),atmosphere=createAtmosphere(scene,sun,ambient,shadow,climate);
  // Houses come finished. Their models are only needed where the browser has to build some itself.
  const world=new World(scene,data,async()=>{const [panels,lowPanel]=await Promise.all([loadImportedPanels(),loadLowPanel()]);return {panels,lowPanel};},vehicleAssets);atmosphere.adopt(world);
  world.onTrouble=()=>toast('Нет связи с сайтом. Дальняя часть города появится, когда связь вернётся.');
  // Install teardown before any long generation/import await, including a reload
  // while the progress screen is still visible.
  let engineDisposed=false;const startupAbort=new AbortController();
  window.addEventListener('pagehide',()=>{if(!engineDisposed){engineDisposed=true;startupAbort.abort();world.dispose();scene.dispose();engine.dispose();}},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted&&engineDisposed)location.reload();});
  const player=new Player(scene,world.collision,(x,z,y)=>world.heightAt(x,z,y));
  const character=player.load();
  // The walk starts where the link points; only that part of the city is built.
  const startAt:Point=capture?[capture.position[0],capture.position[2]]:view?.position??data.meta.spawn;
  // The shaders are made while the houses are still being built: they depend on the camera and on shadows.
  const orbit=new OrbitCamera(scene,world.collision);scene.shadowsEnabled=settings.shadows;
  await world.open(initialYear,settings,startAt,grounds.get(initialYear),async(progress,message)=>loading.update(23+progress*63,message),startupAbort.signal);
  if(startupAbort.signal.aborted)return;
  const playerMeshes=await character;
  if(startupAbort.signal.aborted)return;
  await loading.stage(87,'Готовим персонажа…');
  player.teleport(startAt);player.heading=data.meta.heading;player.root.rotation.y=player.heading;
  orbit.yaw=data.meta.heading;orbit.desiredDistance=settings.distance;
  const input=new Input(canvas,shortcut),map=new MapView($<HTMLCanvasElement>('#minimap'),data,dem),ambience=new Ambience(),radio=new Radio(import.meta.env.BASE_URL+'audio/radio/',text=>toast(text));
  const comments=new CommentsPanel($('#place-comments'));
  const photos=new PhotoPanel($<HTMLDialogElement>('#photo-dialog'));
  const modelProposals=new ModelProposalPanel($<HTMLDialogElement>('#model-dialog'),data);
  // Soft contact shadow anchors the character even when hardware shadow quality is low.
  const contact=MeshBuilder.CreateGround('character-contact-shadow',{width:1.3,height:1.3},scene);
  const contactMat=new StandardMaterial('contact-shadow-material',scene),contactTexture=new DynamicTexture('contact-shadow',64,scene,false);
  const ctx=contactTexture.getContext() as CanvasRenderingContext2D,gradient=ctx.createRadialGradient(32,32,2,32,32,30);
  gradient.addColorStop(0,'rgba(20,27,17,.3)');gradient.addColorStop(1,'rgba(20,27,17,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);contactTexture.update();contactTexture.hasAlpha=true;
  contactMat.diffuseTexture=contactTexture;contactMat.useAlphaFromDiffuseTexture=true;contactMat.disableLighting=true;contactMat.emissiveColor=Color3.White();contact.material=contactMat;contact.isPickable=false;
  const intro=new Onboarding($('.timeline'),()=>canvas.focus());
  const dialogs=Array.from(document.querySelectorAll<HTMLDialogElement>('dialog'));
  let year:Year=initialYear,switching=false,mapExpanded=false,inspected:Building|undefined,selectedPlace:CommentPlace|undefined,lastMapUpdate=0,lastUIUpdate=0,disposed=false,starting=true;
  let elapsed=0,frames=0,switches=0,lastSwitch=0;
  let localShadows:LocalShadows,lastShadowQuality='',lastPicture='',seenVersion=-1;
  const yearsAhead=new YearsAhead(grounds,near);
  const sight=new Sight(NEAR,settings.renderDistance),resolution=new Resolution(1);
  function configure() {
    const picture=settings.quality+settings.adaptive;
    if(picture!==lastPicture){
      lastPicture=picture;resolution.reset(settings.quality==='low'?1.8:settings.quality==='high'?1:1.3);
      engine.setHardwareScalingLevel(resolution.scale);
    }
    if(lastShadowQuality!==settings.quality){localShadows=new LocalShadows(shadow,sun,world,playerMeshes,settings.quality==='high');lastShadowQuality=settings.quality;}
    sun.setEnabled(true);
    if(scene.shadowsEnabled!==settings.shadows){
      // The old PCF program expects a depth-comparison sampler. Reusing it
      // after the shadow map is unbound triggers INVALID_OPERATION on ANGLE.
      for(const mat of scene.materials)mat.allowShaderHotSwapping=false;
      scene.shadowsEnabled=settings.shadows;world.thaw();
    }
    atmosphere.configure(world,sight.range,player.position);
    ambience.volume(settings.volume);radio.volume(settings.volume);
  }
  configure();
  const climateUI=climateControls(climate,()=>atmosphere.refresh(sight.range),()=>input.release());
  function setResearch() {
    world.setResearch(!world.research);map.research=world.research;
    $('#research-legend').hidden=!world.research;$('#research-toggle').setAttribute('aria-pressed',String(world.research));
  }
  function toggleMap() {
    mapExpanded=!mapExpanded;$('#map-panel').classList.toggle('expanded',mapExpanded);
    $('#map-toggle').setAttribute('aria-label',mapExpanded?'Collapse map':'Expand map');input.release();canvas.focus();
  }
  const sources=new HouseSources(data,notesApart?async()=>(await fetched(lean+'about','No sources')).json():undefined);
  function inspect(building?:Building,place?:CommentPlace) {
    inspected=building;selectedPlace=place??commentPlace(player.position,data.meta.origin,building);
    $('#inspector').hidden=false;$('#building-title').textContent=selectedPlace.title;
    const [lon,lat]=selectedPlace.coordinates;$('#place-coordinates').textContent=`${lat.toFixed(5)}° N · ${lon.toFixed(5)}° E`;
    const info=$('#building-info');info.innerHTML=building?buildingHTML(building,data.evidence,year):'<p>Точка на карте. Комментарии объединены в пределах участка 10 × 10 м.</p>';
    if(building)void sources.of(building,year).then(({house,evidence})=>{if(inspected===building)info.innerHTML=buildingHTML(house,evidence,year);},
      ()=>{if(inspected===building)info.insertAdjacentHTML('beforeend','<p class="note">Источники не загрузились. Откройте дом ещё раз, когда появится связь.</p>');});
    comments.open(selectedPlace,year);map.selected=building?.id??null;input.release();
  }
  function closeInspector(){comments.close();inspected=undefined;selectedPlace=undefined;$('#inspector').hidden=true;map.selected=null;canvas.focus();}
  $('#inspector').addEventListener('focusin',()=>input.clear());
  $('#inspector').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeInspector();}});
  $('#comment-this-point').onclick=()=>inspect();
  function syncTimeline(){
    map.year=year;
    for(const button of document.querySelectorAll<HTMLButtonElement>('[data-year]')) {
      const active=Number(button.dataset.year)===year;
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    }
  }
  syncTimeline();
  /** Show how far the building has come over the last picture, then go on from the same place. */
  async function underCover(kind:'year'|'travel',title:string,first:string,work:(progress:Progress)=>Promise<void>){
    switching=true;input.clear();cover.open(kind,title,first);
    let done=false;
    try{
      await new Promise(resolve=>setTimeout(resolve,100));
      await work(async(progress,message)=>cover.update(progress,message));done=true;
    }finally{cover.close(done);switching=false;previous=performance.now();}
  }
  /** Step aside when a wall of this year stands where the walker is. */
  function standFree(){
    const flying=player.flight.active,y=player.root.position.y;
    if(world.collision.isFree(player.position,flying ? .32 : movementConfig.radius,flying?y:-Infinity,flying?y+1.75:Infinity))return true;
    player.teleport(world.collision.safePosition(player.position));return false;
  }
  /** Build the city anew where the walker stands: another year, or the same one after a change. */
  async function rebuild(next:Year){
    const start=performance.now();
    // The city on display is only given up when the other one is at hand.
    let ground:EraGround,trouble:unknown;
    const work=underCover('year',next+' год','Загружаем карту…',async progress=>{
      sight.restart(settings.renderDistance);grounds.around(next,player.position,near);
      ground=await grounds.get(next).catch(error=>{trouble=error;throw error;});
      const opened=await world.open(next,settings,player.position,Promise.resolve(ground),progress,startupAbort.signal);
      if(disposed||!opened)return;
      year=next;
      if(!standFree())toast('Это место изменилось. Вы на ближайшем свободном участке.');
      else if(!player.flight.active)player.root.position.y=world.heightAt(...player.position,player.root.position.y);
      configure();switches++;lastSwitch=performance.now()-start;
      syncTimeline();
      if(selectedPlace){const b=world.buildings.find(b=>b.id===selectedPlace!.buildingId);inspect(b||undefined,selectedPlace);}
      updateCoverage();map.draw(world.buildings,player.position,orbit.yaw,mapExpanded);
    });
    await work.catch(error=>{if(!trouble)throw error;});
    if(trouble){console.warn('Year '+next,trouble);toast(trouble instanceof Outdated?trouble.message:`Не удалось загрузить ${next} год. Проверьте связь и попробуйте ещё раз.`);}
    else void showEdits();
  }
  /** Edits of the map kept in this browser appear in their place while the walk goes on. */
  async function showEdits(applied=false){
    const shown=year;
    try{
      const era=await grounds.complete(shown);
      if(disposed||switching||shown!==year||!applied&&(!era.edited||era.edited.same))return;
      const changed=await world.amend(era,settings.vegetation);
      if(!changed||disposed)return;
      updateCoverage();map.draw(world.buildings,player.position,orbit.yaw,mapExpanded);
      toast(applied?'Правки карты применены.':'Ваши правки карты показаны.');
    }catch(error){console.warn('The edits of the map are not shown',shown,error);if(applied)toast('Не удалось показать правки. Попробуйте ещё раз.');}
  }
  async function changeYear(next:Year) {
    if(next===year||switching||starting)return;
    await rebuild(next);
  }
  /** Set the walker down somewhere else, once that part of the city is there. */
  async function travel(p:Point){
    const place=()=>{player.teleport(p);orbit.update(1,player.root.position,[0,0,0],settings,true);},near=Math.min(NEAR,settings.renderDistance);
    place();
    if(switching||!world.away(p,near))return;
    await underCover('travel','Идём на новое место','Строим дома…',progress=>{sight.restart(settings.renderDistance);atmosphere.refresh(sight.range);return world.arrive(p,near,progress,startupAbort.signal);});
    if(!disposed)place();
  }
  // Finished meshes live on the graphics card only: build them again when it was reset.
  engine.onContextRestoredObservable.add(()=>{if(starting||switching||disposed)return;void rebuild(year);});
  const editor=new MapEditor(data,pristine,mapEdits,()=>{
    grounds.invalidate();applyMapEdits(data,pristine,mapEdits);editor.toggle(false);canvas.focus();
    toast('Считаем правки. Они появятся на карте через несколько секунд.');void showEdits(true);
  },(buildingId,modelYear)=>{input.clear();input.release();modelProposals.open(buildingId,modelYear);});
  document.body.append(editor.root);
  function shortcut(code:string) {
    if(switching||starting)return;
    if(intro.handleKey(code))return;
    if(code==='Escape'){
      if(dialogs.some(d=>d.open))return;
      if(selectedPlace)closeInspector();else if(mapExpanded)toggleMap();input.release();return;
    }
    if(dialogs.some(d=>d.open))return;
    if(code==='Digit1')void changeYear(1985);if(code==='Digit2')void changeYear(2005);if(code==='Digit3')void changeYear(2025);
    if(code==='KeyM'){editor.player=[player.position[0],player.position[1]];editor.toggle(true,year);input.release();}if(code==='KeyT')setResearch();if(code==='KeyR')void radio.toggle(settings.volume);if(code==='KeyE')inspect(world.nearestBuilding(player.position,70));
    if(code==='KeyN')climateUI.toggleNight();
    if(code==='KeyP')toast(climateUI.nextWeather());
    if(code==='KeyX')toggleBike();
    if(code==='KeyZ')toggleFlight();
    if(code==='KeyF')openPhoto();
    if(code==='Slash'){input.release();$<HTMLDialogElement>('#help-dialog').showModal();}
  }
  const focusCanvas=(fn:()=>void)=>()=>{fn();canvas.focus();};
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-year]')){
    const next=Number(button.dataset.year) as Year;
    button.onclick=focusCanvas(()=>{void changeYear(next);});
    let hover:number|undefined;
    button.onpointerenter=event=>{
      if(event.pointerType==='mouse')hover=window.setTimeout(()=>{
        if(next!==year&&!starting&&!switching)grounds.prefetch(next);
      },300);
    };
    button.onpointerleave=()=>clearTimeout(hover);
  }
  $('#research-toggle').onclick=focusCanvas(setResearch);$('#map-toggle').onclick=toggleMap;
  function toggleBike(){if(!player.toggleBike()){toast('Сначала приземлитесь · Z');return;}$('#bike-toggle').setAttribute('aria-pressed',String(player.riding));$('#bike-toggle').textContent=player.riding?'Пешком · X':'Велосипед · X';toast(player.riding?`Велосипед · ${(movementConfig.bikeSpeed*3.6).toLocaleString('ru-RU',{maximumFractionDigits:1})} км/ч · W/S — ехать, A/D — поворот`:'Пешком · 4,5 м/с');}
  $('#bike-toggle').onclick=focusCanvas(toggleBike);
  function toggleFlight(){
    player.toggleFlight();input.clear();input.flightControls=player.flight.active;
    $('#bike-toggle').setAttribute('aria-pressed',String(player.riding));$('#bike-toggle').textContent=player.riding?'Пешком · X':'Велосипед · X';
    if(player.flight.mode==='takeoff'){
      canvas.focus();try{const request=canvas.requestPointerLock?.();if(request)void request.catch(()=>{});}catch{/* Drag/free mouse movement remains available. */}
    }
    // Walking uses the visible cursor: release the flight's mouse capture as soon as landing starts.
    else if(document.pointerLockElement===canvas)document.exitPointerLock?.();
    toast(player.flight.mode==='landing'?'Приземляемся…':'Полёт · WASD и мышь · Shift — ускорение · Z — приземлиться');
  }

  function openPhoto(){
    if(switching||dialogs.some(d=>d.open))return;input.clear();input.release();
    // Draw and copy synchronously before opening the modal: preserveDrawingBuffer
    // stays disabled, and later file selection cannot change this captured view.
    scene.render();const camera=orbit.camera,target=camera.getTarget(),copy=document.createElement('canvas');
    const factor=Math.min(1,1600/canvas.width,1200/canvas.height);copy.width=Math.round(canvas.width*factor);copy.height=Math.round(canvas.height*factor);copy.getContext('2d')!.drawImage(canvas,0,0,copy.width,copy.height);
    const capture:Capture={schemaVersion:1,capturedAt:new Date().toISOString(),gameYear:year,position:player.root.position.asArray(),heading:player.heading,riding:player.riding,flying:player.flight.active,research:world.research,datasetHash,camera:{position:camera.position.asArray(),target:target.asArray(),viewMatrix:Array.from(camera.getViewMatrix().asArray()),projectionMatrix:Array.from(camera.getProjectionMatrix().asArray()),yaw:orbit.yaw,pitch:orbit.pitch,desiredDistance:orbit.desiredDistance,actualDistance:orbit.actualDistance,fov:camera.fov,minZ:camera.minZ,maxZ:camera.maxZ},viewport:{width:copy.width,height:copy.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight,hardwareScale:engine.getHardwareScalingLevel(),pixelRatio:devicePixelRatio},settings:{...settings}};
    photos.open(capture,copy.toDataURL('image/jpeg',.87));
  }
  $('#photo-toggle').onclick=openPhoto;
  function updateRun(){const on=input.movement.running;$('#run-toggle').setAttribute('aria-pressed',String(on));$('#run-toggle').textContent=on?'Бег · 7 м/с':'Бег · Shift';}
  $('#run-toggle').onclick=focusCanvas(()=>{input.runToggled=!input.runToggled;updateRun();});
  function updatePlaceLabel(){$('#city-label').textContent=cityAt(year);$('#current-street').textContent=streetAt(data,player.position,year);}
  function updateCoverage(){updatePlaceLabel();}
  updateCoverage();
  $('#inspect-nearby').onclick=()=>inspect(world.nearestBuilding(player.position,70));$('#inspector-close').onclick=closeInspector;
  $('#minimap').addEventListener('click',e=>{if(mapExpanded)inspect(map.hit(e.clientX,e.clientY,world.buildings));});
  for(const name of ['settings','help'])$('#'+name+'-toggle').onclick=()=>{
    input.release();$<HTMLDialogElement>('#'+name+'-dialog').showModal();
    if(name==='settings'){settings.distance=orbit.desiredDistance;syncForm();}
  };
  for(const dialog of dialogs) {
    dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{if(editor.open)editor.root.focus();else canvas.focus();});
  }
  $('#restart-tour').onclick=()=>{$<HTMLDialogElement>('#help-dialog').close();input.clear();input.release();intro.restart();};
  $('#audio-toggle').onclick=focusCanvas(()=>{void ambience.toggle(settings.volume).then(on=>{
    const button=$('#audio-toggle');button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',on?'Mute ambience':'Enable ambience');button.title=on?'Mute ambience':'Enable ambience';
    button.innerHTML=on?'<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 3c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/></svg>':'<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 4 6 6m0-6-6 6"/></svg>';
  });});
  const form=$<HTMLFormElement>('#settings-form');
  function syncForm(){
    for(const [key,value] of Object.entries(settings)) {
      const el=form.elements.namedItem(key) as HTMLInputElement|HTMLSelectElement;
      if(el instanceof HTMLInputElement&&el.type==='checkbox')el.checked=Boolean(value);else el.value=String(value);
      const output=document.getElementById(key+'-value');if(output)output.textContent=key==='distance'?Number(value).toFixed(1)+' m':key==='renderDistance'?value+' m':key==='volume'||key==='vegetation'?Math.round(Number(value)*100)+'%':Number(value).toFixed(1)+'×';
    }
  }
  form.addEventListener('input',e=>{
    const el=e.target as HTMLInputElement,key=el.name as keyof typeof settings;
    if(!key)return;
    if(key==='shadows'||key==='adaptive')settings[key]=el.checked;else if(key==='quality')settings.quality=el.value as typeof settings.quality;
    else settings[key]=Number(el.value);
    if(key==='distance')orbit.desiredDistance=settings.distance;
    syncForm();saveSettings(settings);
    if(key!=='vegetation')configure();
  });
  form.addEventListener('change',e=>{if((e.target as HTMLInputElement).name==='vegetation')void rebuild(year);});
  $('#reset-position').onclick=()=>{void travel(data.meta.spawn);toast('Back on Solnechnaya Street.');$<HTMLDialogElement>('#settings-dialog').close();};
  syncForm();orbit.update(1,player.root.position,[0,0,0],settings,true);map.draw(world.buildings,player.position,orbit.yaw);
  let previous=performance.now(),accumulator=0;
  document.addEventListener('visibilitychange',()=>{previous=performance.now();});
  engine.runRenderLoop(()=>{
    // Keep the last complete frame under the transition, including while
    // Babylon is replacing geometry, materials and the collision index.
    if(disposed||switching)return;
    const now=performance.now(),realDt=(now-previous)/1000,dt=Math.min(realDt,.2);previous=now;elapsed+=dt;frames++;
    const modal=starting||intro.active||editor.open||dialogs.some(d=>d.open)||!$('#inspector').hidden,look=input.consumeLook();
    if(!modal&&!switching&&!mapExpanded&&input.movement.turn)orbit.yaw+=input.movement.turn*movementConfig.turnSpeed*dt;
    const canLook=!modal&&!mapExpanded;
    canvas.classList.toggle('mouse-look',canLook&&(input.dragging||player.flight.active));
    orbit.applyLook(canLook?look:[0,0,0],settings,player.flight.active);
    accumulator=Math.min(.2,accumulator+dt);
    while(accumulator>=1/60){player.update(1/60,input,orbit.yaw,!modal&&!switching&&!mapExpanded,orbit.pitch);accumulator-=1/60;}
    input.flightControls=player.flight.active;
    orbit.update(dt,player.root.position,[0,0,0],settings,false,player.flight.active);
    if(sight.update(dt,world.pending?world.urgency(player.position):Infinity,settings.renderDistance))atmosphere.refresh(sight.range);
    orbit.camera.maxZ=sight.range;
    if(look[2]){settings.distance=orbit.desiredDistance;saveSettings(settings);}
    const contactGround=world.heightAt(...player.position,player.root.position.y);
    contact.position.set(player.root.position.x,contactGround+.008,player.root.position.z);contact.visibility=Math.max(0,1-Math.max(0,player.root.position.y-contactGround)/12);
    const sunAngle=atmosphere.tick(dt,sight.range,starting||document.hidden?0:realDt);
    if(climate.cycle)climateUI.syncClock();
    localShadows.update(player.root.position,sunAngle);
    // Streets ahead are built a little every frame, faster when one is already due. Even on a bicycle
    // three milliseconds are enough to keep ahead of the haze.
    const due=world.pending?world.urgency(player.position)/settings.renderDistance:1;
    world.stream(player.position,settings.renderDistance,starting||intro.active?16:due<.6?11:due<.85?6:3);
    if(world.version!==seenVersion){seenVersion=world.version;if(!starting)standFree();}
    ambience.update(dt,player.speed,year,climate.weather==='rain',atmosphere.light.day);
    if(now-lastMapUpdate>200){map.draw(world.buildings,player.position,orbit.yaw,mapExpanded);lastMapUpdate=now;}
    map.work(1);atmosphere.follow(world,player.position,1);
    if(now-lastUIUpdate>600){
      const [lon,lat]=localToGeo(...player.position,data.meta.origin);$('#coordinates').textContent=lat.toFixed(4)+'° N · '+lon.toFixed(4)+'° E';
      updatePlaceLabel();updateRun();
      yearsAhead.consider(year,player.position,starting||modal||player.speed>.3||world.pending>0||sight.range<settings.renderDistance*.97||document.hidden,now);
      const nearby=world.nearestBuilding(player.position,70);$('#inspect-nearby').title=(nearby?.name??nearby?.address??'Точка на карте')+' · E';lastUIUpdate=now;
    }
    if(settings.adaptive&&resolution.update(realDt*1000,starting||world.pending>0||document.hidden,player.speed<.1&&!player.flight.active))engine.setHardwareScalingLevel(resolution.scale);
    scene.render();
  });
  window.addEventListener('resize',()=>engine.resize());
  window.addEventListener('pagehide',()=>{saveClimate(climate);disposed=true;yearsAhead.stop();comments.close();ambience.dispose();radio.dispose();});
  const state=()=>({ready:!starting&&!switching,settled:!starting&&!switching&&!world.pending,sectors:world.sectors,year,position:player.position,y:player.root.position.y,heading:player.heading,speed:player.speed,grounded:player.grounded,
    flying:player.flight.active,flight:{mode:player.flight.mode,blend:player.flight.blend},animation:player.animation.debug,riding:player.riding,bike:player.bikeDebug,coverage:world.coverage,elevation:absoluteHeight(...player.position),runToggled:input.runToggled,camera:{yaw:orbit.yaw,pitch:orbit.pitch,desired:orbit.desiredDistance,actual:orbit.actualDistance,obstruction:orbit.obstruction},
    radio:{on:radio.on,tracks:radio.tracks.length,current:radio.current},pointerLocked:document.pointerLockElement===canvas,
    buildingModelYear:BUILDING_MODEL_YEAR,buildingGeometryCache:world.buildingGeometry.stats(),fleet:world.fleetStats,shadows:{...localShadows.stats},collision:{...world.collision.metrics},trees:world.treeCounts,buildingIds:world.buildings.map(b=>b.id),buildings:world.buildings.length,buildingModels:world.importedBuildings,towerModels:world.authoredTowers,meshes:scene.meshes.length,materials:scene.materials.length,textures:scene.textures.length,
    activeMeshes:scene.getActiveMeshes().length,triangles:scene.meshes.reduce((sum,m)=>sum+indexCount(m)/3*Math.max(1,(m as MeshBuilderMesh).thinInstanceCount??1),0),
    drawCalls:instrumentation.drawCallsCounter.current,fps:engine.getFps(),frames,elapsed,switches,switchMs:lastSwitch,generationMs:world.switchMs,
    character:{skeletons:scene.skeletons.length,bones:scene.skeletons.reduce((n,s)=>n+s.bones.length,0),skinnedMeshes:playerMeshes.filter(m=>m.skeleton).length},
    atmosphere:{...climate,...atmosphere.light,lamps:world.lampCount,sources:world.lightSources.length},
    settings:{...settings},sight:sight.range,resolution:resolution.scale,free:world.collision.isFree(player.position,movementConfig.radius,player.flight.active?player.root.position.y:-Infinity,player.flight.active?player.root.position.y+movementConfig.height:Infinity),mapExpanded,research:world.research});
  // Explicit test API for reproducible browser interaction and regression evidence.
  (window as unknown as {__SOLNECHNAYA__:unknown}).__SOLNECHNAYA__={state,setYear:changeYear,editor,dismissIntro:()=>intro.skip(),teleport:travel,
    setCamera:(yaw:number,pitch:number,distance=orbit.desiredDistance)=>{orbit.yaw=yaw;orbit.pitch=pitch;orbit.desiredDistance=distance;orbit.update(1,player.root.position,[0,0,0],settings,true);},
    streetLamps:()=>world.lamps,
    /** QA: what the camera sees at a canvas pixel (mesh, material, point). */
    scene,ray:(x:number,y:number)=>{const r=CreatePickingRay(scene,x,y,Matrix.Identity(),scene.activeCamera);return {origin:r.origin.asArray(),direction:r.direction.asArray()};},
    pick:(x:number,y:number)=>{const r=MultiPick(scene,x,y,m=>m.isVisible)??[];return r.map(h=>({mesh:h.pickedMesh?.name,material:h.pickedMesh?.material?.name,point:h.pickedPoint?.asArray(),normal:h.getNormal(true)?.asArray()}));},
    inspect:(id:string)=>inspect(world.buildings.find(b=>b.id===id)),data,colliders:()=>world.collision.all(),buildingPresentation:(id:string)=>world.buildingDiagnostics(id),vehicles:()=>world.fleetPlacements,groundAt:(x:number,z:number)=>world.groundAt(x,z),
    diagnostics:()=>({renderer:engine.getGlInfo(),frameMs:instrumentation.frameTimeCounter.current,renderMs:instrumentation.renderTimeCounter.current,activeMeshMs:instrumentation.activeMeshesEvaluationTimeCounter.current,memory:(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??null})};
  await loading.stage(90,'Открываем прогулку…');
  if(view&&!capture){
    player.teleport(world.collision.safePosition(view.position));player.heading=view.yaw;player.root.rotation.y=view.yaw;orbit.yaw=view.yaw;orbit.pitch=view.pitch;orbit.desiredDistance=view.distance;orbit.update(1,player.root.position,[0,0,0],settings,true);toast('Ракурс для сравнения · '+view.title);
  }
  if(referenceError)toast(referenceError instanceof Error?referenceError.message:'Не удалось открыть сохранённый ракурс.');
  if(capture){
    try{
      const c=capture,position:Point=[c.position[0],c.position[2]],safe=world.collision.safePosition(position);player.teleport(safe);player.heading=c.heading;player.root.rotation.y=c.heading;
      if(c.flying){player.toggleFlight();player.flight.mode='flying';player.flight.blend=1;player.root.position.set(c.position[0],c.position[1],c.position[2]);input.flightControls=true;}else if(player.riding!==c.riding)toggleBike();if(world.research!==c.research)setResearch();
      orbit.yaw=c.camera.yaw;orbit.pitch=c.camera.pitch;orbit.desiredDistance=c.camera.desiredDistance;orbit.camera.fov=c.camera.fov;orbit.update(1,player.root.position,[0,0,0],settings,true);
      toast(c.datasetHash===datasetHash?'Сохранённый ракурс открыт.':'Ракурс открыт на обновлённой карте; прежний вид сохранён в галерее.');
    }catch(error){toast(error instanceof Error?error.message:'Не удалось открыть сохранённый ракурс.');}
  }
  await loading.stage(92,'Подготавливаем изображение…');
  await firstViewReady(scene,(ready,total,paused)=>loading.update(92+7*(total&&ready/total),paused?'Ожидаем возвращения в игру…':'Подготавливаем изображение…'));
  await loading.complete();
  setTimeout(()=>{$('#loading')?.remove();starting=false;intro.start();void showEdits();},600);canvas.focus();
}
type MeshBuilderMesh={thinInstanceCount?:number};
/** The browser may keep the page of the last version for some minutes after a new one is out: ask
 * the site for the new one, once. */
function renew(){
  try{
    const last=Number(sessionStorage.getItem('troitsk-renewed'));if(Date.now()-last<120000)return false;
    sessionStorage.setItem('troitsk-renewed',String(Date.now()));
  }catch{return false;}
  location.reload();return true;
}
void start().catch(error=>{
  console.error(error);if(!(error instanceof Outdated&&renew()))loading.fail(error);
});

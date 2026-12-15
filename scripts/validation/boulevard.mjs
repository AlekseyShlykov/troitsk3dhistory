/** Browser checks against a production preview, including real clock and keyboard input. */
import {chromium} from '@playwright/test';
import {lightingFrame,renderMap} from './lamp-map.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216/',remote=!!process.env.QA_URL;
const benchmark=process.env.QA_BASE||process.env.QA_AFTER;
const dir='.local/boulevard/'+(process.env.QA_BASE?'before':benchmark?'after':remote?'public':'qa'),frames={},viewport={width:1440,height:900};
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const report={viewport,cpu:os.cpus()[0].model,ramGiB:os.totalmem()/1024**3,chrome:browser.version(),samples:[],hours:[],errors:[]};
const error=m=>{if(report.errors.length<10){report.errors.push(m.slice(0,320));console.error(m.slice(0,320));}};
try{
 const page=await browser.newPage({viewport});
 page.on('pageerror',e=>error(e.message));
 page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text()))error(m.text());});
 await page.goto(benchmark||url+'?view=sirenevy2025',{timeout:120000});
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:240000});
 const wait=ms=>page.waitForTimeout(ms);
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const view=(p,yaw,pitch=.12,distance=4.8)=>page.evaluate(([p,yaw,pitch,d])=>{
   const a=window.__SOLNECHNAYA__;a.teleport(p);a.setCamera(yaw,pitch,d);
 },[p,yaw,pitch,distance]);
 const screen=async name=>{
   await wait(480);
   await page.screenshot({path:dir+'/'+name+'.jpg',quality:92,style:'#toast{visibility:hidden!important}'});
 };
 async function rider(name,angle,distance){
   const observer=await page.evaluateHandle(([angle,distance])=>{
     const {scene}=window.__SOLNECHNAYA__,player=scene.getTransformNodeByName('civilian-player'),cam=scene.activeCamera;
     return scene.onBeforeRenderObservable.add(()=>{
       const a=player.rotation.y+angle,{x,y,z}=player.position;
       cam.position.set(x+Math.sin(a)*distance,y+1.14,z+Math.cos(a)*distance);
       cam.setTarget(cam.position.clone().set(x,y+.9,z));
     });
   },[angle,distance]);
   await screen(name);await observer.evaluate(o=>o.remove());await observer.dispose();
 }
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await wait(2200);
 const start=await state();
 console.log('load',start.year,start.position,start.atmosphere);
 if(!benchmark)assert.ok(Math.hypot(start.position[0]-292.3,start.position[1]-143)<.25);
 report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 report.settings=start.settings;
 const click=id=>page.locator('#'+id).click({timeout:15000});
 const slider=hour=>page.evaluate(h=>{
    const v=document.querySelector('#hour');v.value=String(h*60);v.dispatchEvent(new Event('input'));
 },hour);
 if(!benchmark){
   await screen('arrival');
   await click('clock-run');await wait(250);
   const sample=()=>page.evaluate(()=>[performance.now(),window.__SOLNECHNAYA__.state().atmosphere.hour]);
   const a=await sample();await wait(3200);const b=await sample();
   await click('clock-run');const c=await sample();await wait(600);const d=await sample();
   report.clock={minutesPerSecond:60000*(b[1]-a[1])/(b[0]-a[0]),pausedChange:d[1]-c[1]};
   console.log('clock',report.clock);
   assert.ok(Math.abs(report.clock.minutesPerSecond-10)<.85&&c[1]===d[1]);
   await click('climate-toggle');await click('auto-time');await wait(320);
   await slider(23);assert.ok(!(await state()).atmosphere.cycle);
   await screen('controls');await page.keyboard.press('Escape');
   await view([43,-98],4.538,-.15);
   for(const hour of [22,0,3,5.5,6,6.5,7.25,10]){
     await slider(hour);await screen('windows-'+hour);
     const {windows,night}= (await state()).atmosphere;report.hours.push({hour,windows,night});
   }
   assert.ok(report.hours[0].windows>report.hours[1].windows&&report.hours[1].windows>report.hours[2].windows&&report.hours[3].windows<report.hours[4].windows&&report.hours[4].windows<report.hours[5].windows);
   await view([286.32,170],-.195,.13,4);
   await page.locator('#game').focus();await page.keyboard.press('x');await page.keyboard.down('w');
   await wait(800);
   const fast=await state();
   await rider('cycling',1.42,2.38);
   await page.keyboard.down('d');await wait(170);
   const turn=await page.evaluate(()=>window.__SOLNECHNAYA__.scene.getTransformNodeByName('civilian-balance').rotation.z);
   await page.keyboard.up('d');await page.keyboard.up('w');
   report.cycling={speed:fast.speed,bank:turn,skin:fast.character,phase:fast.bike.phase};
   console.log('cycling',report.cycling);
   assert.ok(fast.riding&&Math.abs(fast.speed-21)<.5&&Math.abs(turn)>.02);
   await page.keyboard.press('x');await wait(300);assert.ok(!(await state()).riding);
   // Approach the aperture on the normal to the brickwork. Use a standard
   // takeoff and adjust pitch from actual feet altitude before flying forward.
   const path=v=>[310-Math.sin(.2)*v,20+Math.cos(.2)*v];
   await view(path(-9),-.2,0);
   await wait(500);await page.locator('#game').focus();await page.keyboard.press('z');
   await wait(2000);
   const target=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().find(c=>c.id==='bookshop-circle-stair-wall').opening.y-.875);
   const launch=await state(),pitch=Math.atan((launch.y-target)/9);
   await page.evaluate(p=>window.__SOLNECHNAYA__.setCamera(-.2,p,4),pitch);
   await screen('takeoff');
   await page.keyboard.down('w');
   await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().position[1]>22,null,{timeout:2300}).catch(()=>{});
   await page.keyboard.up('w');
   const finish=await state();
   report.flight={start:launch.position,pitch,target,finish:finish.position,y:finish.y,free:finish.free,mode:finish.flight.mode};
   console.log('flight',report.flight);
   await screen('crossing');
   await rider('flight',1.31,2.54);
   if(!(finish.flying&&finish.free&&finish.position[1]>22))error('flight blocked');
 }
 for(const year of benchmark?[2025]:[2025,2005,1985]){
   if(year!==2025){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);await wait(1000);}
   console.log('loaded',year);
   await view([292.3,143],.19,.115,6);await wait(1400);await screen('slide-'+year);
   const timings=[];
   for(let i=0;i<3;i++){
     const old=await state(),t=performance.now();await wait(4000);
     const last=await state();timings.push((last.frames-old.frames)*1000/(performance.now()-t));
   }
   const {position,drawCalls,triangles,free,atmosphere}=await state();
   report.samples.push({year,position,drawCalls,triangles,free,lamps:atmosphere.lamps,timings,median:[...timings].sort((a,b)=>a-b)[1]});
   console.log('fps',timings,drawCalls);
   if(!process.env.QA_BASE){
     // Replay one frame with the default candidate list. No visible static
     // mesh may disappear when the early sphere test is enabled.
     const check=await page.evaluate(async()=>{
       const s=window.__SOLNECHNAYA__.scene, filter=s.getActiveMeshCandidates;
       const ids=()=>{const a=s.getActiveMeshes();return a.data.slice(0,a.length).filter(m=>m.isWorldMatrixFrozen).map(m=>m.uniqueId).sort((a,b)=>a-b);};
       const frame=()=>new Promise(resolve=>s.onAfterRenderObservable.addOnce(()=>resolve()));
       const candidates=filter().length;
       let all;
       try{
         s.getActiveMeshCandidates=()=>({data:s.meshes,length:s.meshes.length});
         await frame();all=ids();
       }finally{s.getActiveMeshCandidates=filter;}
       await frame();
       const active=s.getActiveMeshes();
       let near=0,distant=0;
       for(const mesh of active.data.slice(0,active.length)){
         if(!mesh.name.startsWith('fence-po2-model-'))continue;
         const level=mesh.getLOD(s.activeCamera);
         if(!level||level.thinInstanceCount!==mesh.thinInstanceCount)throw Error('Missing fence panels');
         if(level===mesh)near+=level.thinInstanceCount;else distant+=level.thinInstanceCount;
       }
       return {total:s.meshes.length,candidates,visibleStatic:all.length,same:JSON.stringify(all)===JSON.stringify(ids()),fencePanels:{near,distant}};
     });
     console.log('visibility',check);
     report.samples.at(-1).visibility=check;
     assert.ok(check.same);
   }
   if((remote||benchmark)&&year===2025){
     await click('map-toggle');await screen('expanded');
     assert.ok((await state()).mapExpanded);
     await click('map-toggle');await screen('collapsed');
     assert.ok(!(await state()).mapExpanded);
     if(benchmark)break;
   }
   if(remote)continue;
   frames[year]=await lightingFrame(page,year);
   for(const [name,p,yaw,pitch,d] of [
     ['dial',[296.6,87.6],-1.11,.26,6],['north',[208.7,613],-.15,.156,6],
     ['walk',[269.1,256],-.195,.13,5],['fort',[283,254],1.12,.13,5],
     ['woods',[227,486],-.14,.13,4.8],['garden',[295,57],3,.48,9]]){
     await view(p,yaw,pitch,d);await screen(name+'-'+year);
     if(!(await state()).free)error(name+' blocked '+year);
   }
 }
 if(!benchmark){
   await page.setViewportSize({width:390,height:844});await wait(400);await click('climate-toggle');
   await click('auto-time');await wait(440);await screen('mobile');await click('auto-time');
   report.mobile=await page.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,
      inside:document.querySelector('#auto-time').getBoundingClientRect().right<=innerWidth}));
   assert.ok(report.mobile.inside&&report.mobile.width>=report.mobile.content);
   if(!remote){await fs.writeFile(dir+'/lamp-map.json',JSON.stringify(frames));await renderMap(browser,dir);}
 }
 assert.deepEqual(report.errors,[]);
 console.log('OK');
}finally{
 await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();
}

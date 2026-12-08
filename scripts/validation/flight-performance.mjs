import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';

const browser=await chromium.launch({channel:'chrome',headless:true}),viewport={width:1440,height:900};
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},method:'Sequential production builds in fresh contexts, same viewport/default quality and camera; no simultaneous build/unit tests. Timings are local samples, not a hardware-wide FPS guarantee.',checks:[],samples:[],errors:[],warnings:[],success:false};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
let page,context,requests=0,phase='startup';
async function open(url){
 requests=0;context=await browser.newContext({viewport});page=await context.newPage();
 page.on('request',()=>requests++);page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());if(m.type()==='warning')report.warnings.push(phase+': '+m.text().slice(0,250));});
 const time=performance.now();await page.goto(url);await page.bringToFront();
 // Native headless focus can change when a different desktop app is active.
 // Dispatch focus after geometry exists; actual renderer, physics and gates run.
 await page.waitForFunction(()=>window.__SOLNECHNAYA__,null,{timeout:240000});await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().ready,null,{timeout:90000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 return Math.round(performance.now()-time);
}
const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
async function sample(build,view){
 await page.waitForTimeout(1500);
 const beforeRequests=requests;const result=await page.evaluate(async()=>{
  const api=window.__SOLNECHNAYA__,start=api.state(),at=performance.now(),deltas=[];let previous=at,done=false;
  const tick=time=>{if(done)return;deltas.push(time-previous);previous=time;requestAnimationFrame(tick);};requestAnimationFrame(tick);
  await new Promise(r=>setTimeout(r,4000));done=true;const end=api.state(),ms=performance.now()-at;deltas.sort((a,b)=>a-b);
  return {wallFps:(end.frames-start.frames)/(ms/1000),p50FrameMs:deltas[Math.floor(deltas.length*.5)],p95FrameMs:deltas[Math.floor(deltas.length*.95)],maxFrameMs:deltas.at(-1),drawCalls:end.drawCalls,activeMeshes:end.activeMeshes,resources:[end.meshes,end.materials,end.textures],triangles:end.triangles,generationMs:end.generationMs,settings:end.settings,shadows:end.shadows,diagnostics:api.diagnostics()};
 });
 report.samples.push({build,view,requestsDuringSample:requests-beforeRequests,...result});console.log(build+' '+view+': '+result.wallFps.toFixed(1)+' FPS, '+result.drawCalls+' draws');
}
try{
 await mkdir('reports/screenshots/flight',{recursive:true});
 for(const [build,url] of [['baseline',process.env.QA_BASELINE??'http://127.0.0.1:4188'],['optimized',process.env.QA_URL??'http://127.0.0.1:4173']]){
  phase=build;const readyMs=await open(url);const s=await state();report[build]={url,readyMs,buildings:s.buildings,trees:s.trees,fleet:s.fleet,roads:s.coverage.roads,treeGeometryHash:await page.evaluate(async()=>{const text=JSON.stringify(window.__SOLNECHNAYA__.colliders().filter(c=>c.id.startsWith('tree-')));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');})};
  check(build+': starts in2025 with dated content',s.year===2025&&s.buildings===152&&s.coverage.roads===402&&s.trees.forest===9237&&s.trees.observed===131&&s.fleet.vehicles===118);
  await sample(build,'spawn');
  await page.evaluate(()=>{const api=window.__SOLNECHNAYA__;api.teleport([-230,570]);api.setCamera(.6,.12,6);});await sample(build,'woodland');
  await page.screenshot({path:`reports/screenshots/flight/${build}-woodland.png`,timeout:60000});
  if(build==='baseline'){await context.close();continue;}
  await page.evaluate(()=>{const api=window.__SOLNECHNAYA__;api.teleport(api.data.meta.spawn);api.setCamera(api.data.meta.heading,.18,4.8);});
  await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>4.35,null,{timeout:10000});await page.keyboard.up('w');check('Walking still works after optimization',(await state()).grounded);
  const camera=(await state()).camera.yaw;await page.keyboard.down('d');await page.waitForTimeout(450);await page.keyboard.up('d');check('A/D still turns the walking camera',(await state()).camera.yaw>camera+.2);
  await page.keyboard.press('x');check('Bicycle still toggles',(await state()).riding);await page.keyboard.press('x');
  await page.evaluate(()=>{const api=window.__SOLNECHNAYA__;api.teleport(api.data.meta.spawn);api.setCamera(api.data.meta.heading,-.9,6);});
  const ground=(await state()).y;await page.keyboard.press('z');
  await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight?.mode==='flying',null,{timeout:10000});let air=await state();
  check('Z jumps and then changes to the flying pose',air.flying&&air.y>ground+1&&air.flight.blend===1&&!air.riding&&!air.grounded);
  await page.keyboard.down('w');await page.waitForTimeout(2300);await page.keyboard.up('w');air=await state();
  check('Looking upward and W gains height',air.y>ground+15&&air.speed>20);
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(-.28,.05,6));await page.keyboard.down('w');await sample(build,'flight-city-traversal');await page.keyboard.up('w');
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(-.28,.55,6));
  await page.screenshot({path:'reports/screenshots/flight/flying.png',timeout:60000});
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(.4,0,6));await page.keyboard.down('w');await page.keyboard.down('Shift');await page.waitForTimeout(1000);let boosted=await state();await page.keyboard.up('w');await page.keyboard.up('Shift');
  check('Shift boosts flight',boosted.speed>38);
  const oldCamera=(await state()).camera;await page.mouse.move(700,300);await page.mouse.move(750,230);await page.waitForTimeout(300);const aimed=(await state()).camera;
  check('Mouse changes flight yaw/pitch',Math.abs(aimed.yaw-oldCamera.yaw)>.01||Math.abs(aimed.pitch-oldCamera.pitch)>.01);
  await page.keyboard.press('Escape');await page.keyboard.press('f');await page.waitForSelector('#photo-dialog[open]');const paused=await state();await page.waitForTimeout(500);check('Photo form pauses flight',Math.abs((await state()).y-paused.y)<.01);await page.keyboard.press('Escape');
  const altitude=(await state()).y;await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2005));air=await state();check('Time travel preserves a safe airborne location',air.year===2005&&air.flying&&Math.abs(air.y-altitude)<2&&air.buildings===45);
  await page.keyboard.press('z');await page.waitForFunction(()=>!window.__SOLNECHNAYA__.state().flying,null,{timeout:35000});const landed=await state();
  check('Second Z lands safely on free ground',landed.grounded&&landed.free&&!landed.riding);
  await page.keyboard.press('x');check('Bicycle is available after landing',(await state()).riding);await page.keyboard.press('x');
  await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(1985));await page.keyboard.press('z');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight.mode==='flying',null,{timeout:10000});check('Flight works in1985',(await state()).buildings===33);
  await page.evaluate(()=>{const api=window.__SOLNECHNAYA__;api.teleport(api.data.meta.spawn);});check('Resetting position cancels flight',!(await state()).flying&&(await state()).grounded);
  await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));const back=await state();check('Era regeneration preserves geometry and instance totals',back.triangles===s.triangles&&JSON.stringify(back.trees)===JSON.stringify(s.trees)&&back.meshes===s.meshes&&back.materials===s.materials&&back.textures===s.textures);
  await page.screenshot({path:'reports/screenshots/flight/landed.png',timeout:60000});
 }
 check('Optimization preserves every forest trunk and its ground height',report.baseline.treeGeometryHash===report.optimized.treeGeometryHash);
 check('Walking views do not continually request city assets',report.samples.filter(s=>s.build==='optimized').every(s=>s.requestsDuringSample===0));
 check('No runtime or shader errors',report.errors.length===0);check('No empty-buffer or WebGL errors',!report.warnings.some(w=>/empty array|GL_INVALID_OPERATION|too many errors/.test(w)));report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;try{report.failureState=await state();}catch{}}
finally{
 await writeFile('reports/flight-performance-browser.json',JSON.stringify(report,null,2)+'\n');
 const timer=setTimeout(()=>process.exit(process.exitCode??0),10000);timer.unref();await browser.close();clearTimeout(timer);
}

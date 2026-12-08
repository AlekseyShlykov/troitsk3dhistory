import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';

const url=process.env.QA_URL??'http://127.0.0.1:5173',viewport={width:1440,height:900};
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},method:'Cold load and ordinary reload in the same Chrome context with HTTP cache enabled; CDP records disk/memory-cache responses. No request interception.',checks:[],runs:[],errors:[],failedRequests:[],badResponses:[],emptyGeometryWarnings:[],optimizedUrls:[],cachedResponses:0,success:false};
let page;
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 page=await browser.newPage({viewport});const cdp=await page.context().newCDPSession(page);
 await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
 cdp.on('Network.requestServedFromCache',()=>report.cachedResponses++);
 cdp.on('Network.responseReceived',e=>{if(e.response.fromDiskCache)report.cachedResponses++;});
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());if(m.text().includes('empty array'))report.emptyGeometryWarnings.push(m.text());});
 page.on('requestfailed',r=>report.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
 page.on('response',r=>{if(r.status()>=400)report.badResponses.push({url:r.url(),status:r.status()});if(r.url().includes('/deps/'))report.optimizedUrls.push(r.url());});
 let baseline;
 await mkdir('reports/screenshots/dev-cache',{recursive:true});
 for(const name of ['cold','cached-reload']){
  console.log('Starting '+name);
  const started=performance.now();if(name==='cold')await page.goto(url);else await page.reload();
  await page.bringToFront();
  await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready&&!document.querySelector('#loading'),null,{timeout:180000});
  const readyMs=Math.round(performance.now()-started);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
  const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),s=await state();
  baseline??=[s.meshes,s.materials,s.textures];
  check(name+': startup finishes in2025 with unchanged scene resources',s.year===2025&&s.buildings===152&&s.coverage.roads===402&&s.fleet.vehicles===118&&JSON.stringify([s.meshes,s.materials,s.textures])===JSON.stringify(baseline));
  check(name+': spawn is free and grounded',s.free&&s.grounded);
  await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>4.35,null,{timeout:10000});await page.keyboard.up('w');
  check(name+': walking works',(await state()).grounded);
  const before=await state(),time=performance.now();await page.waitForTimeout(3000);const after=await state();
  report.runs.push({name,readyMs,generationMs:Math.round(s.generationMs),triangles:s.triangles,resources:[s.meshes,s.materials,s.textures],wallFps:+((after.frames-before.frames)/((performance.now()-time)/1000)).toFixed(1),settings:s.settings,renderer:await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer)});
  await page.screenshot({path:`reports/screenshots/dev-cache/${name}.png`,timeout:60000});
  if(name==='cold'){
   await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(-.28,0,6));await page.keyboard.press('z');
   await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight.mode==='flying',null,{timeout:10000});await page.waitForTimeout(300);
   report.sidePose=await page.evaluate(async()=>{
    const api=window.__SOLNECHNAYA__,s=api.state(),url=performance.getEntriesByType('resource').map(e=>e.name).find(u=>u.includes('/deps/@babylonjs_core_Engines_engine.js?'));
    const {Engine}=await import(url),scene=Engine.LastCreatedScene,engine=scene.getEngine();engine.stopRenderLoop();
    const root=scene.getTransformNodeByName('civilian-player'),saved=root.position.clone(),solid=api.colliders().find(c=>c.id==='osm-way-44104622');
    const cx=solid.polygon.reduce((v,p)=>v+p[0]/solid.polygon.length,0),cz=solid.polygon.reduce((v,p)=>v+p[1]/solid.polygon.length,0);
    root.position.set(cx,solid.top+.4,cz);api.setCamera(-.28,-1.05,6);
    window.__ROOF_CAMERA_QA__={top:solid.top,cameraY:scene.activeCamera.position.y,distance:api.state().camera.actual};
    root.position.copyFrom(saved);api.setCamera(-.28,0,6);
    const camera=scene.activeCamera;camera.position.set(s.position[0]+3,s.y+1.1,s.position[1]);camera.setTarget(camera.position.clone().set(s.position[0],s.y+.9,s.position[1]));scene.render();
    return {mode:s.flight.mode,joints:s.bike.joints,method:'Pause only the QA render loop and manually render the same pose from the side; game physics and source remain unchanged.'};
   });
   report.roofCamera=await page.evaluate(()=>window.__ROOF_CAMERA_QA__);check('Aerial look-up retracts the camera above a real tower roof',report.roofCamera.cameraY>=report.roofCamera.top+.24&&report.roofCamera.distance<5.9);
   check('The real avatar stretches both hands forward in flight',['L','R'].every(side=>report.sidePose.joints[side].Palm[2]>.6));
   await page.screenshot({path:'reports/screenshots/dev-cache/flight-side.png',timeout:60000});await page.keyboard.press('Escape');
  }

 }
 const prefixes=new Set(report.optimizedUrls.map(u=>new URL(u).pathname.split('/deps/')[0]));
 check('Both loads use one project-local versioned optimizer namespace',prefixes.size===1&&[...prefixes][0].match(/^\/\.local\/vite-[a-f0-9]{12}(?:-force-[a-z0-9]+)?$/));
 check('Needed lazy material/shadow shaders load from the same namespace',report.optimizedUrls.some(u=>/\/(?:default|shadowMap)\.(?:vertex|fragment)-/.test(u)));
 check('Reload exercises the actual browser cache',report.cachedResponses>0);
 check('No stale optimizer504, failed imports or runtime exceptions',!report.errors.length&&!report.badResponses.length&&!report.failedRequests.length);
 check('No empty-position-buffer warnings',report.emptyGeometryWarnings.length===0);
 report.optimizedUrls=[...new Set(report.optimizedUrls)];report.success=true;
}catch(error){
 report.failure=String(error);console.error(error);process.exitCode=1;
 try{report.failureState=await Promise.race([page.evaluate(()=>({focus:document.hasFocus(),visibility:document.visibilityState,progress:document.querySelector('#loading-progress')?.value,message:document.querySelector('#loading-message')?.textContent,state:window.__SOLNECHNAYA__?.state()})),new Promise(resolve=>{const t=setTimeout(()=>resolve('Browser unresponsive'),3000);t.unref();})]);}catch{}
}
finally{
 report.optimizedUrls=[...new Set(report.optimizedUrls)];
 await writeFile('reports/dev-cache-browser.json',JSON.stringify(report,null,2)+'\n');
 const timer=setTimeout(()=>process.exit(process.exitCode??0),10000);timer.unref();
 await browser.close();clearTimeout(timer);
}

import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';

const url=process.env.QA_URL??'http://127.0.0.1:4173',pauseMs=Number(process.env.QA_PAUSE_MS??47000),viewport={width:1440,height:900};
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url,pauseMs,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},method:'Synthetic window focus/blur and document.hasFocus shim; real Babylon pause, actual rendering and unmodified timers/readiness.',checks:[],errors:[],success:false};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,500));});
 await page.addInitScript(()=>{
  let focused=true,blurred=false;document.hasFocus=()=>focused;
  window.__SET_TEST_FOCUS__=value=>{focused=value;window.dispatchEvent(new Event(value?'focus':'blur'));};
  new MutationObserver(()=>{
   if(!blurred&&document.querySelector('#loading-progress')?.value>=96){blurred=true;window.__SET_TEST_FOCUS__(false);}
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['value']});
 });
 const started=performance.now();await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#loading-message')?.textContent.includes('возвращения'),null,{timeout:180000});
 const pausedAt=performance.now();report.pausedState=await page.evaluate(()=>({progress:document.querySelector('#loading-progress').value,frames:window.__SOLNECHNAYA__.state().frames,ready:window.__SOLNECHNAYA__.state().ready}));
 check('Unfocused startup explains that it waits for the player',report.pausedState.progress===98&&!report.pausedState.ready);
 await page.waitForTimeout(pauseMs);
 report.afterPause=await page.evaluate(()=>({status:document.querySelector('#loading')?.dataset.status,progress:document.querySelector('#loading-progress')?.value,frames:window.__SOLNECHNAYA__.state().frames,ready:window.__SOLNECHNAYA__.state().ready}));
 report.actualPauseMs=Math.round(performance.now()-pausedAt);
 check('Background time does not cause a loading failure or a false100%',report.afterPause.status!=='error'&&report.afterPause.progress===98&&!report.afterPause.ready);
 check('Babylon really paused frames while the window was blurred',report.afterPause.frames===report.pausedState.frames);
 await mkdir('reports/screenshots/loading-focus',{recursive:true});await page.screenshot({path:'reports/screenshots/loading-focus/paused.png'});
 const focusedAt=performance.now();await page.evaluate(()=>window.__SET_TEST_FOCUS__(true));
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready&&!document.querySelector('#loading'),null,{timeout:60000});
 report.resumeMs=Math.round(performance.now()-focusedAt);report.totalMs=Math.round(performance.now()-started);
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
 check('Returning to the window completes startup without reloading',s.ready&&s.year===2025&&s.free&&s.grounded);
 check('Scene content and resources stay intact',s.buildings===152&&s.coverage.roads===402&&s.trees.forest===9237&&s.fleet.vehicles===118&&JSON.stringify([s.meshes,s.materials,s.textures])==='[1506,392,281]');
 await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>4.35,null,{timeout:10000});await page.keyboard.up('w');
 check('Walking works after focus recovery',(await page.evaluate(()=>window.__SOLNECHNAYA__.state())).grounded);
 await page.screenshot({path:'reports/screenshots/loading-focus/resumed.png'});
 report.generationMs=Math.round(s.generationMs);report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state().frames),time=performance.now();await page.waitForTimeout(3000);const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state().frames);report.wallFps=+((after-before)/((performance.now()-time)/1000)).toFixed(1);
 check('No runtime or shader errors',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{
 const path=process.env.QA_REPORT??'reports/loading-focus-browser.json';
 await writeFile(path,JSON.stringify(report,null,2)+'\n');
 // Preserve completed results if the automation transport stalls in teardown.
 const timer=setTimeout(()=>{process.exit(process.exitCode??0);},10000);timer.unref();
 await browser.close();clearTimeout(timer);
}

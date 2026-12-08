import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';

const url=process.env.QA_URL??'http://127.0.0.1:4173',viewport={width:1440,height:900};
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},checks:[],errors:[],success:false};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(()=>{
  window.__LOADING_TRACE__=[];
  const record=()=>requestAnimationFrame(()=>{const p=document.querySelector('#loading-progress');if(!p)return;
   const entry={value:p.value,message:document.querySelector('#loading-progress')?.getAttribute('aria-valuetext')??'',caption:document.querySelector('#loading-message')?.textContent,at:performance.now(),ready:!!window.__SOLNECHNAYA__};
   const last=window.__LOADING_TRACE__.at(-1);if(last?.value!==entry.value||last?.message!==entry.message)window.__LOADING_TRACE__.push(entry);
  });
  new MutationObserver(record).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['value']});
 });
 const started=performance.now();await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#loading-progress')?.value>=32,null,{timeout:180000});
 await mkdir('reports/screenshots/loading',{recursive:true});
 await page.screenshot({path:'reports/screenshots/loading/in-progress.png',timeout:120000});
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30&&!document.querySelector('#loading'),null,{timeout:180000});
 report.readyMs=Math.round(performance.now()-started);report.trace=await page.evaluate(()=>window.__LOADING_TRACE__);
 check('Native progress bar advances monotonically from startup to100%',report.trace.length>=12&&report.trace[0].value<10&&report.trace.at(-1).value===100&&report.trace.every((p,i)=>!i||p.value>=report.trace[i-1].value));
 check('Browser paints intermediate progress during road, terrain, building and tree preparation',['дороги','рельеф','дома','деревья'].every(text=>report.trace.some(p=>p.value>25&&p.value<92&&p.message.includes(text))));
 check('100% appears only after the application is initialized',report.trace.filter(p=>p.value===100).every(p=>p.ready));
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),s=await state();
 const baseline=JSON.parse(await readFile('reports/street-ground-browser.json','utf8')).repeatedResources.find(r=>r.year===2025).expected;
 check('Async startup preserves2025 geometry and resource counts',s.year===2025&&s.buildings===152&&s.coverage.roads===402&&s.fleet.vehicles===118&&JSON.stringify([s.meshes,s.materials,s.textures])===JSON.stringify(baseline));
 check('Spawn stays free and grounded',s.free&&s.grounded);
 await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>4.35,null,{timeout:10000});await page.keyboard.up('w');check('Walking works after loading',(await state()).grounded);
 const before=await state(),time=performance.now();await page.waitForTimeout(3000);const after=await state();report.performance={generationMs:Math.round(s.generationMs),triangles:s.triangles,drawCalls:after.drawCalls,wallFps:+((after.frames-before.frames)/((performance.now()-time)/1000)).toFixed(1),settings:s.settings,renderer:await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer)};
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2005));const old=await state();check('Synchronous era switching still preserves the dated scene',old.year===2005&&old.buildings===45&&old.fleet.vehicles===38&&old.free&&old.grounded);
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));const back=await state();check('Returning to2025 preserves the initial resource counts',JSON.stringify([back.meshes,back.materials,back.textures])===JSON.stringify(baseline));
 await page.close();
 const failed=await browser.newPage({viewport:{width:390,height:844}});failed.on('pageerror',e=>report.errors.push(e.message));await failed.route('**/data/world.json',r=>r.fulfill({status:503,body:''}));await failed.goto(url);
 await failed.waitForSelector('#loading[data-status="error"]',{timeout:30000});
 check('Failed loading keeps the explanation and never claims100%',await failed.evaluate(()=>document.querySelector('#loading-progress').value<100&&document.querySelector('#loading-message').textContent.includes('Не удалось')&&document.querySelector('#loading').getAttribute('aria-busy')==='false'));
 check('Progress fits a narrow screen',await failed.locator('#loading-progress').evaluate(e=>{const r=e.getBoundingClientRect();return r.width>200&&r.left>=0&&r.right<=innerWidth;}));
 await failed.screenshot({path:'reports/screenshots/loading/error-mobile.png'});
 check('No unhandled browser exceptions',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/loading-browser.json',JSON.stringify(report,null,2)+'\n');}

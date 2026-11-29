import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
const browser=await chromium.launch({channel:'chrome',headless:true});let context;
const out={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0]?.model,platform:os.platform(),memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],errors:[],views:[],success:false};
const check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
try{
 context=await browser.newContext({viewport:out.environment.viewport});const page=await context.newPage();page.on('pageerror',e=>out.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(async()=>{window.__SOLNECHNAYA__.dismissIntro();await window.__SOLNECHNAYA__.setYear(2025);});
 const id='osm-way-503221002',b=await page.evaluate(id=>window.__SOLNECHNAYA__.data.buildings.find(b=>b.id===id),id);
 check('Upper/lower churches replace the five-storey fallback',b.floors.value===2&&b.floors.evidence.includes('church-review-2022'));
 check('30m is kept inferred from the primary pre-project',b.height.value===30&&b.height.confidence==='inferred'&&b.height.evidence.includes('church-project'));
 await mkdir('reports/screenshots',{recursive:true});
 for(const [name,position,yaw] of [['east',[12,-315],-Math.PI/2],['south',[-20,-357],0],['west',[-70,-310],Math.PI/2]]){
  await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.3,8);},{position,yaw});await page.waitForTimeout(1800);
  const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),t=performance.now();await page.waitForTimeout(4000);
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());out.views.push({name,wallFps:(s.frames-before.frames)/((performance.now()-t)/1000),state:s});check(name+' view is free and grounded',s.free&&s.grounded);
  await page.screenshot({path:'reports/screenshots/church-'+name+'.png'});
 }
 const baseline=await page.evaluate(()=>{const s=window.__SOLNECHNAYA__.state();return [s.meshes,s.materials,s.textures];});
 for(const year of [1985,2005]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);check('Church remains absent in'+year,await page.evaluate(id=>!window.__SOLNECHNAYA__.colliders().some(c=>c.id===id),id));}
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 const repeated=await page.evaluate(()=>{const s=window.__SOLNECHNAYA__.state();return [s.meshes,s.materials,s.textures];});check('Year changes preserve resource counts',JSON.stringify(repeated)===JSON.stringify(baseline));
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}
finally{if(context)await context.close();await browser.close();await writeFile('reports/church-results.json',JSON.stringify(out,null,2)+'\n');}

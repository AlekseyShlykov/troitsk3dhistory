import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),platform:os.platform(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const base=process.env.QA_URL??'http://127.0.0.1:4173',page=await browser.newPage({viewport:report.environment.viewport});
 page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:90000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const houses=await page.evaluate(()=>window.__SOLNECHNAYA__.data.buildings.filter(b=>[2,4,6,8,10,12,14].some(n=>b.address==='Солнечная улица, '+n)));
 check('All seven researched houses are present',houses.length===7);
 for(const b of houses){
  await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),b.id);
  await page.locator('details.place-sources').evaluate(d=>{d.open=true;});
  const text=await page.locator('#building-info').innerText();
  report.lastInspector={address:b.address,expected:b.series.value,text};
  check(b.address+' exposes its attributed series and source',text.includes(b.series.value)&&b.series.confidence==='inferred'&&await page.locator('#building-info a.source-link').count()>0);
  if([10,12].some(n=>b.address.endsWith(', '+n)))check(b.address+' retains the II-68 conflict',text.includes('II-68')&&b.series.evidence.includes('citycard-series-12'));
 }
 await page.locator('#inspector-close').click();
 const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),started=performance.now();
 await page.waitForTimeout(3000);const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
 report.performance={seconds:(performance.now()-started)/1000,frames:after.frames-before.frames,triangles:after.triangles,settings:after.settings,renderer:await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer)};
 report.performance.wallFps=report.performance.frames/report.performance.seconds;
 check('Modern spawn remains free and grounded',after.year===2025&&after.free&&after.grounded);
 for(const [year,count] of [[1985,33],[2005,45],[2025,152]]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());check(year+' inventory and safe spawn are unchanged',s.buildings===count&&s.free&&s.grounded);
 }
 await mkdir('reports/screenshots',{recursive:true});await page.screenshot({path:'reports/screenshots/series-2025.png'});
 await page.goto(base+'/research.html');await page.waitForSelector('#inventory tr');
 await page.locator('#building-search').fill('Солнечная улица, 12');await page.locator('#inventory button[data-id="osm-way-44104623"]').click();
 check('Independent atlas exposes tower series and conflicting source',(await page.locator('#selected-info').innerText()).includes('К7/16')&&(await page.locator('#selected-info').innerText()).includes('II-68'));
 check('No runtime errors',report.errors.length===0);report.success=true;
 delete report.lastInspector;
}catch(e){report.failure=String(e);process.exitCode=1;console.error(e);}
finally{await browser.close();await writeFile('reports/series-results.json',JSON.stringify(report,null,2)+'\n');}

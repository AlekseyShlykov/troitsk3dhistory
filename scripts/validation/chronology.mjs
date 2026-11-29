import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import assert from 'node:assert/strict';
const audit=JSON.parse(await readFile('data/processed/historical/building-presence-audit.json','utf8'));
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),platform:os.platform(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(label,ok)=>{assert.ok(ok,label);report.checks.push(label);console.log('PASS '+label);};
try{
 const page=await browser.newPage({viewport:report.environment.viewport});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());await mkdir('reports/screenshots',{recursive:true});
 for(const year of [1985,2005,2025]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  const rows=audit.rows.filter(r=>r.year===year),present=rows.filter(r=>r.stage!=='absent');
  check(year+' rendered building inventory agrees with the full audit',s.buildings===present.length);
  check(year+' has no colliders for excluded buildings',rows.filter(r=>r.stage==='absent').every(r=>!ids.some(id=>id===r.id||id.startsWith(r.id+':'))));
  if(year<2025){
   check(year+' retains dated bookshop, library and school',[84301838,41902204,44104678].every(id=>ids.includes('osm-way-'+id)));
   check(year+' removes unknown-age garages, shops and utility volumes',[44104601,44104626,503207700,1139282793,1139282794,161888574].every(id=>!ids.includes('osm-way-'+id)));
   check(year+' keeps modern residential quarter and Glinka school absent',[503210194,503210197,503210199,138973020].every(id=>!ids.includes('osm-way-'+id)));
   check(year+' hospital uses its attributed1995 chronology',ids.includes('osm-way-47450739')===(year===2005));
   check(year+' tower chronology is preserved',[44104622,44104623].every(id=>ids.includes('osm-way-'+id)===(year===2005)));
  }else check('2025 keeps all contemporary unknown-age volumes',[44104601,503207700,1139282793,1139282794,161888574].every(id=>ids.includes('osm-way-'+id)));
  for(const [name,position,yaw] of [['solnechnaya',[-19.303,26.015],0],['hospital',[-75,450],.7]]){
   await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,.08,6);},{position,yaw});
   await page.waitForTimeout(1800);const t=performance.now(),before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.waitForTimeout(3000);const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   report.views.push({year,name,wallFps:(after.frames-before.frames)/((performance.now()-t)/1000),state:after});
   check(year+' '+name+' stays free and grounded',after.free&&after.grounded);
   await page.screenshot({path:`reports/screenshots/chronology-${year}-${name}.png`});
  }
 }
 report.environment.settings=await page.evaluate(()=>window.__SOLNECHNAYA__.state().settings);
 report.environment.diagnostics=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics());
 await page.goto((process.env.QA_URL??'http://127.0.0.1:4173')+'/research.html');await page.waitForSelector('#visible-count');
 for(const year of [1985,2005,2025]){await page.locator(`[data-year="${year}"]`).click();const expected=audit.rows.filter(r=>r.year===year&&r.stage!=='absent').length;check('Research atlas agrees for'+year,(await page.locator('#visible-count').innerText()).startsWith(String(expected)+' visible'));}
 check('No runtime errors',report.errors.length===0);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/chronology-results.json',JSON.stringify(report,null,2)+'\n');}

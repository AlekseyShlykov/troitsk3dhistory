import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),platform:os.platform(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(label,ok)=>{assert.ok(ok,label);report.checks.push(label);console.log('PASS '+label);};
try{
 const page=await browser.newPage({viewport:report.environment.viewport});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 const modern=data.roads.concat(data.environment.paths).filter(r=>r.periods.some(p=>p.year===2025));
 check('The modern route inventory is unchanged',modern.length===396);
 await mkdir('reports/screenshots',{recursive:true});
 for(const year of [1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const paths=data.roads.concat(data.environment.paths).filter(r=>r.periods.some(p=>p.year===year));
  check(year+' renders all selected historic roads',(await page.evaluate(()=>window.__SOLNECHNAYA__.state())).coverage.roads===paths.length);
  check(year+' restores the parallel sidewalk and courtyard',paths.some(r=>r.id==='historical-east-sidewalk')&&paths.some(r=>r.id==='historical-courtyard-2-8'));
  const colliders=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check(year+' keeps newer houses absent',!colliders.includes('osm-way-503210194')&&!colliders.includes('osm-way-1066977044'));
  if(year===1985)check('1985 has no tower entrances before the houses exist',!paths.some(r=>r.id.startsWith('observed-entry-44104622')||r.id.startsWith('observed-entry-44104623')));
  else check('2005 has both doors at each of the two towers',paths.filter(r=>r.id.startsWith('observed-entry-44104622')||r.id.startsWith('observed-entry-44104623')).length===4);
  for(const [name,position,yaw] of [['sol6',[27,-87],-1.36],['october8',[58,352],-2.53],['central30',[178,-180],2.5]]){
   await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,.18,6);},{position,yaw});
   await page.waitForTimeout(2000);
   const start=performance.now(),before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.waitForTimeout(3000);const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   report.views.push({year,name,position:after.position,wallFps:(after.frames-before.frames)/((performance.now()-start)/1000),triangles:after.triangles,trees:after.trees,settings:after.settings,coverage:after.coverage,grounded:after.grounded,free:after.free});
   check(`${year} ${name} is free and grounded`,after.grounded&&after.free);
   await page.screenshot({path:`reports/screenshots/historic-access-${year}-${name}.png`});
  }
  // Walk along the open October8 connector, away from the entrance wall.
  await page.evaluate(()=>{window.__SOLNECHNAYA__.teleport([57,351]);window.__SOLNECHNAYA__.setCamera(.61,.2,6);});
  const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.keyboard.down('w');await page.waitForTimeout(650);await page.keyboard.up('w');await page.waitForTimeout(200);
  const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  check(year+' courtyard connector can be walked',after.free&&after.grounded&&Math.hypot(after.position[0]-before.position[0],after.position[1]-before.position[1])>1);
 }
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 await page.waitForTimeout(1500);
 check('2025 reloads with all modern paths',(await page.evaluate(()=>window.__SOLNECHNAYA__.state())).coverage.roads===396);
 report.environment.diagnostics=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics());
 report.environment.settings=await page.evaluate(()=>window.__SOLNECHNAYA__.state().settings);
 check('No runtime errors',report.errors.length===0);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/historical-access-results.json',JSON.stringify(report,null,2)+'\n');}

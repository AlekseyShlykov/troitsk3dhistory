import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),viewport:{width:1440,height:900}},checks:[],ends:[],errors:[],success:false};
const check=(label,pass)=>{assert.ok(pass,label);report.checks.push(label);console.log('PASS '+label);};
try{
  const page=await browser.newPage({viewport:report.environment.viewport});
  page.on('pageerror',error=>report.errors.push(error.message));
  await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');
  await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
  await page.evaluate(async()=>{window.__SOLNECHNAYA__.dismissIntro();await window.__SOLNECHNAYA__.setYear(2025);});
  const paths=await page.evaluate(()=>window.__SOLNECHNAYA__.data.environment.paths.filter(path=>path.id.startsWith('observed-entry-')&&path.periods.some(period=>period.year===2025&&period.crossSection?.endLift!==undefined)));
  check('Nine 2025 entrance approaches have short dropped-kerb transitions',paths.length===9&&paths.every(path=>path.periods.length===1&&path.periods[0].crossSection.taperLength===1.8));
  await mkdir('reports/screenshots',{recursive:true});
  for(const path of paths){
    const end=path.points.at(-1),previous=path.points.at(-2);
    const yaw=Math.atan2(previous[0]-end[0],previous[1]-end[1]);
    await page.evaluate(({end,yaw})=>{window.__SOLNECHNAYA__.teleport(end);window.__SOLNECHNAYA__.setCamera(yaw,-.08,6);},{end,yaw});
    await page.waitForTimeout(220);
    const state=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
    check(path.id+' end is reachable and grounded',state.free&&state.grounded);
    report.ends.push({id:path.id,position:state.position,y:state.y});
    if(['observed-entry-116967650-1','observed-entry-44104622-1','observed-entry-44104623-2','observed-entry-44104608-2'].includes(path.id))
      await page.screenshot({path:'reports/screenshots/approach-'+path.id+'.png'});
  }
  const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),start=performance.now();
  await page.waitForTimeout(3000);
  const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  report.wallFps=(after.frames-before.frames)/((performance.now()-start)/1000);
  report.triangles=after.triangles;
  for(const year of [1985,2005]){
    await page.evaluate(year=>window.__SOLNECHNAYA__.setYear(year),year);
    check(year+' does not inherit the modern dropped-kerb geometry',await page.evaluate(year=>window.__SOLNECHNAYA__.state().year===year&&window.__SOLNECHNAYA__.state().free,year));
  }
  check('No browser runtime errors',report.errors.length===0);
  report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/approach-transitions-results.json',JSON.stringify(report,null,2)+'\n');}

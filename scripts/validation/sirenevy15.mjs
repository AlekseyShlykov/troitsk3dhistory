import {checkSiteAccess} from './site-access.mjs';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
// Сиреневый 15 authored house/yard: same geometry in every era, era finishes,
// walkable porches and the lowered west court. Screenshots stay local (ignored dir).
const url=process.env.QA_URL??'http://127.0.0.1:4173';
const browser=await chromium.launch({channel:'chrome',headless:true}),viewport={width:1440,height:900};
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:+(os.totalmem()/1024**3).toFixed(1),viewport},url,checks:[],samples:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
// [name, player x/z, look-at x/z, pitch, distance]
const views=[['west-porch',210.3,324.6,216.7,326.0,-.1,7],['west-from-ssw',211.2,317.5,213.6,330.4,-.05,6],['nw-forecourt-stair',209.0,331.0,212.4,339.0,-.18,5],
 ['east-post-office',244.0,321.2,235.5,319.7,-.08,7],['east-granite',240.5,330.4,233.6,329.6,-.1,8],['south-drive',208,295,240,296.5,-.06,5],['bank',236,299,234.1,306.7,-.08,5]];
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));
 const start=performance.now();await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:180000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 report.readyMs=Math.round(performance.now()-start);
 await mkdir('reports/screenshots/sirenevy15',{recursive:true});
 const heights={};report.heights=heights;
 for(const year of [2025,1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  await checkSiteAccess(page,year,heights,check);
  for(const [name,x,z,lx,lz,pitch,dist] of views){
   const yaw=Math.atan2(lx-x,lz-z);await page.evaluate(({x,z,yaw,pitch,dist})=>{window.__SOLNECHNAYA__.teleport([x,z]);window.__SOLNECHNAYA__.setCamera(yaw,pitch,dist);},{x,z,yaw,pitch,dist});
   await page.waitForTimeout(900);const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),t=performance.now();await page.waitForTimeout(1500);
   const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   report.samples.push({year,view:name,wallFps:+((after.frames-before.frames)/((performance.now()-t)/1000)).toFixed(1),generationMs:Math.round(after.generationMs),triangles:Math.round(after.triangles),drawCalls:after.drawCalls,meshes:after.meshes});
   await page.screenshot({path:`reports/screenshots/sirenevy15/${year}-${name}.png`});
  }
 }
 for(const name of Object.keys(probes))check(`${name} height identical in 1985/2005/2025`,Math.abs(heights[1985][name].y-heights[2025][name].y)<.005&&Math.abs(heights[2005][name].y-heights[2025][name].y)<.005);
 check('No browser/shader runtime exceptions',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/sirenevy15-browser.json',JSON.stringify(report,null,2)+'\n');}

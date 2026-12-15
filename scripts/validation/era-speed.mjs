import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const name=process.env.QA_NAME??'after',dir='.local/fast/'+name,url=process.env.QA_URL??'http://127.0.0.1:4216/';
const saveData=process.env.QA_SAVE_DATA==='1';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const report={chrome:browser.version(),viewport:{width:1440,height:900},cpu:os.cpus()[0].model,ram:os.totalmem()/2**30,errors:[],runs:[]};
try{
 const page=await browser.newPage({viewport:report.viewport});
 page.setDefaultTimeout(240000);
 if(saveData)await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
 report.groundRequests=[];
 page.on('response',r=>{
   const path=new URL(r.url()).pathname;
   if(path.includes('/ground/')&&path.endsWith('.bin'))report.groundRequests.push({file:path.split('/').at(-1),status:r.status()});
 });
 page.on('pageerror',e=>{console.log('error',e.message);report.errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text())){console.log(m.text());report.errors.push(m.text())}});
 await page.addInitScript(()=>{window.trace=[];new MutationObserver(()=>{const e=document.querySelector('#loading-progress');if(e&&window.trace.at(-1)?.value!==e.value)window.trace.push({value:e.value,at:Math.round(performance.now())})}).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['value']})});
 await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);
 report.startup=await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.dismissIntro();return {readyMs:Math.round(performance.now()),trace:window.trace,settings:a.state().settings,renderer:a.diagnostics().renderer}});
 console.log('ready',report.startup.readyMs,report.startup.trace);
 const sample=async elapsed=>{
  const run=await page.evaluate(()=>{
   const a=window.__SOLNECHNAYA__,{year,position,y,grounded,free,trees,fleet,groundTimings,generationMs,switchMs,meshes,materials,textures,triangles,atmosphere,switches}=a.state();
   // Sample 10,000 points in the town centre. Include ground boundaries and
   // the square and compare against a second run with QA_SAVE_DATA=1.
   let groundHash=2166136261;
   for(let x=-100;x<400;x+=5)for(let z=-100;z<400;z+=5){
     const h=a.groundAt(x,z);
     if(!Number.isFinite(h))throw Error('Missing ground');
     groundHash=Math.imul(groundHash^Math.round(h*1e6),16777619)>>>0;
   }
   return {year,position,y,grounded,free,trees,fleet,groundTimings,groundHash,generationMs,switchMs,meshes,materials,textures,triangles,lamps:atmosphere.lamps,switches,memory:a.diagnostics().memory};
  });
  run.elapsed=elapsed;report.runs.push(run);console.log(JSON.stringify(run));
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  assert.ok(run.free);
  assert.equal(await page.locator('[data-year][aria-pressed="true"]').getAttribute('data-year'),String(run.year));
  const first=report.runs.find(r=>r.year===run.year);
  for(const key of ['groundHash','trees','lamps','triangles','fleet','meshes','textures','materials'])assert.deepEqual(run[key],first[key],key);
  await page.waitForTimeout(500);
  await page.screenshot({path:dir+'/'+report.runs.length+'-'+run.year+'.jpg',quality:92,style:'#toast,.onboarding{visibility:hidden!important}'});
 };
 await sample(report.startup.readyMs);
 for(const year of (process.env.QA_YEARS??'2005,1985,2025,2005').split(',').filter(Boolean).map(Number)){
  const elapsed=await page.evaluate(async y=>{
    const a=window.__SOLNECHNAYA__,t=performance.now();
    await a.setYear(y);
    for(let i=0;i<2;i++)await new Promise(r=>a.scene.onAfterRenderObservable.addOnce(()=>r()));
    if(a.state().year!==y)throw Error('wrong year');
    return Math.round(performance.now()-t);
  },year);
  await sample(elapsed);
 }
 if(saveData)assert.deepEqual(report.groundRequests,[]);
 else if(report.runs.every(r=>r.groundTimings.prepared===1)){
   assert.equal(report.groundRequests.length,new Set(report.runs.map(r=>r.year)).size);
   assert.ok(report.groundRequests.every(r=>r.status===200));
 }
 await page.locator('#game').focus();
 await page.keyboard.down('w');
 await page.waitForTimeout(800);
 await page.keyboard.up('w');
 const last=report.runs.at(-1),moved=await page.evaluate(()=>window.__SOLNECHNAYA__.state().position);
 report.walked=Math.hypot(moved[0]-last.position[0],moved[1]-last.position[1]);
 assert.ok(report.walked>.2,'Movement after switching years');
 assert.deepEqual(report.errors,[]);
}finally{await writeFile(dir+'/report.json',JSON.stringify(report,null,2));await browser.close()}

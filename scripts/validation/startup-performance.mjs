import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import os from 'node:os';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url:process.env.QA_URL??'http://127.0.0.1:4173',environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport:{width:1440,height:900}},runs:[],success:false};
let current;
try{
 for(let i=0;i<Number(process.env.QA_RUNS??2);i++){
  const context=await browser.newContext({viewport:report.environment.viewport}),p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  current=p;
  await p.addInitScript(()=>{window.__TRACE__=[];new MutationObserver(()=>{const e=document.querySelector('#loading-progress');if(e&&window.__TRACE__.at(-1)?.value!==e.value)window.__TRACE__.push({value:e.value,at:performance.now(),message:document.querySelector('#loading-message')?.textContent});}).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['value']});});
  const t=performance.now();await p.goto(report.url);await p.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30&&!document.querySelector('#loading'),null,{timeout:240000});
  const readyMs=performance.now()-t;await p.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());const before=await p.evaluate(()=>window.__SOLNECHNAYA__.state()),s=performance.now();await p.waitForTimeout(3000);const after=await p.evaluate(()=>window.__SOLNECHNAYA__.state());
  const result={readyMs:Math.round(readyMs),generationMs:after.generationMs,ground:after.groundTimings,resources:[after.meshes,after.materials,after.textures],triangles:after.triangles,trees:after.trees,fleet:after.fleet,free:after.free,grounded:after.grounded,wallFps:+((after.frames-before.frames)/((performance.now()-s)/1000)).toFixed(1),settings:after.settings,diagnostics:await p.evaluate(()=>window.__SOLNECHNAYA__.diagnostics()),trace:await p.evaluate(()=>window.__TRACE__),errors};report.runs.push(result);console.log(JSON.stringify({run:i+1,...result,trace:undefined,diagnostics:undefined}));await context.close();
 }report.success=true;
}catch(e){report.error=String(e);report.lastTrace=await current?.evaluate(()=>window.__TRACE__).catch(()=>null);process.exitCode=1;console.error(e);}
finally{await browser.close();await writeFile(process.env.QA_REPORT??'reports/startup-performance.json',JSON.stringify(report,null,2)+'\n');}

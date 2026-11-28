import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
const browser=await chromium.launch({channel:'chrome',headless:true});
let context;
const out={date:new Date().toISOString(),url:process.env.QA_URL??'http://127.0.0.1:4173',environment:{cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),chrome:browser.version(),viewport:{width:1440,height:900}},samples:[]};
try {
 context=await browser.newContext({viewport:out.environment.viewport});const p=await context.newPage();const started=performance.now();await p.goto(out.url);await p.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await p.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());out.initialReadyMs=performance.now()-started;out.diagnostics=await p.evaluate(()=>window.__SOLNECHNAYA__.diagnostics());
 const sample=async(view)=>{
  await p.waitForTimeout(1800);const before=await p.evaluate(()=>window.__SOLNECHNAYA__.state()),t=performance.now();await p.waitForTimeout(4000);const s=await p.evaluate(()=>window.__SOLNECHNAYA__.state());out.samples.push({...s,view,wallFps:(s.frames-before.frames)/((performance.now()-t)/1000)});
 };
 for(const year of [1985,2005,2025]) {
  await p.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);await sample('original-spawn');
 }
 for(const [view,position,yaw] of [['bookshop-plaza',[321,-20],-.1],['expanded-woodland',[430,560],-1.2],['stadium',[395,691],.9],['baths',[324,856],1.5],['ambulance',[-189.4,403.3],-1.73],['parish-school',[-12,-353],-1.57]]){
  await p.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.08,6);},{position,yaw});await sample(view);
 }
} finally {if(context)await context.close();await browser.close();await fs.writeFile('reports/streetscape-performance.json',JSON.stringify(out,null,2)+'\n');console.log(out.samples.map(s=>({year:s.year,view:s.view,fps:s.wallFps,triangles:s.triangles,generation:s.generationMs})));}

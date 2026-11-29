import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
const out={date:new Date().toISOString(),checks:[],errors:[],views:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true});let context;
out.environment={chrome:browser.version(),cpu:os.cpus()[0]?.model,platform:os.platform(),memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}};
const check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
try{
 context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();
 page.on('pageerror',e=>out.errors.push(e.message));await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(async()=>{window.__SOLNECHNAYA__.dismissIntro();await window.__SOLNECHNAYA__.setYear(2025);});
 const id='reference-clinic-october5a-construction';
 const collider=await page.evaluate(id=>window.__SOLNECHNAYA__.colliders().find(c=>c.id===id),id);
 check('Four-storey2025 construction frame is solid at its full height',collider&&collider.top-collider.bottom>16);
 await mkdir('reports/screenshots',{recursive:true});
 for(const [name,position,yaw] of [['west',[-43,770],Math.PI/2],['north',[6,832],Math.PI],['east',[74,771],-Math.PI/2]]){
  await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.22,8);},{position,yaw});await page.waitForTimeout(1800);
  const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),t=performance.now();await page.waitForTimeout(4000);
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());out.views.push({name,wallFps:(s.frames-before.frames)/((performance.now()-t)/1000),state:s});check(name+' approach stays free and grounded',s.free&&s.grounded);
  await page.screenshot({path:'reports/screenshots/clinic-construction-'+name+'.png'});
 }
 const b=await page.evaluate(id=>window.__SOLNECHNAYA__.data.buildings.find(b=>b.id===id),id);
 const e=b.footprint[8],q=b.footprint[9],mid=[(e[0]+q[0])/2,(e[1]+q[1])/2],len=Math.hypot(q[0]-e[0],q[1]-e[1]);
 let normal=[(q[1]-e[1])/len,-(q[0]-e[0])/len];
 const area=b.footprint.reduce((s,a,i)=>s+a[0]*b.footprint[(i+1)%b.footprint.length][1]-b.footprint[(i+1)%b.footprint.length][0]*a[1],0);if(area<0)normal=normal.map(x=>-x);
 const start=[mid[0]+normal[0]*3,mid[1]+normal[1]*3];
 await page.evaluate(({start,normal})=>{window.__SOLNECHNAYA__.teleport(start);window.__SOLNECHNAYA__.setCamera(Math.atan2(-normal[0],-normal[1]),.1,5);},{start,normal});
 await page.keyboard.down('w');await page.waitForTimeout(1700);await page.keyboard.up('w');await page.waitForTimeout(500);
 const stopped=await page.evaluate(()=>window.__SOLNECHNAYA__.state());out.wallApproach={start,mid,stopped};check('Construction footprint stays solid',stopped.free&&stopped.grounded&&Math.hypot(stopped.position[0]-mid[0],stopped.position[1]-mid[1])<1.1);
 for(const year of [1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const absent=await page.evaluate(id=>!window.__SOLNECHNAYA__.colliders().some(c=>c.id===id),id);check('New clinic frame absent in'+year,absent);
 }
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 check('Frame returns after a year change',await page.evaluate(id=>window.__SOLNECHNAYA__.colliders().some(c=>c.id===id),id));
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}
finally{if(context)await context.close();await browser.close();await writeFile('reports/construction-results.json',JSON.stringify(out,null,2)+'\n');}

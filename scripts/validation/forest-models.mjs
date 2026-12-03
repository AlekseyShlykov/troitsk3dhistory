import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
const base=process.env.QA_URL??'http://127.0.0.1:4173';
const output=process.env.QA_REPORT??'reports/forest-models-browser.json',screens=process.env.QA_SCREENSHOTS??'reports/screenshots/forest-models';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),platform:os.platform(),cpu:os.cpus()[0].model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],samples:[],eras:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:report.environment.viewport});page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 const started=performance.now();await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:120000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-started;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);report.settings=(await state()).settings;
 await mkdir(screens,{recursive:true});
 for(const [year,count] of [[1985,33],[2005,45],[2025,152]]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);let s=await state();
  check(year+' preserves dated building inventory and grounded spawn',s.buildings===count&&s.free&&s.grounded);
  check(year+' uses2025 building presentation',s.buildingModelYear===2025);
  check(year+' has eleven imported twelve-floor addresses and two low panels',s.buildingModels.filter(b=>b.floors===12).length===11&&s.buildingModels.filter(b=>b.floors===5).length===2);
  check(year+' actually executes the Sirenevy15 authored tower',s.towerModels.some(b=>b.id==='osm-relation-9604729'&&b.basis==='october4'));
  if(year===2005)check('Glinka school remains absent in2005',!s.buildingIds.includes('osm-way-138973020'));
  check(year+' forest population increases substantially',s.trees.forest>({1985:2896,2005:2484,2025:4608}[year])*1.6);
  const trees=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().filter(c=>c.id.startsWith('tree-')).map(c=>[c.polygon[0][0]+.15,c.polygon[0][1]+.15]));
  const forests=data.land.filter(l=>['forest','wood'].includes(l.kind)&&l.periods?.some(p=>p.year===year&&['verified','inferred'].includes(p.confidence)&&p.evidence.length));
  const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  check(year+' generated trunks stay inside that period forest masks and outside holes',trees.every(p=>forests.some(l=>inside(p,l.points)&&!(l.holes??[]).some(h=>inside(p,h)))));
  const parkCounts=data.land.filter(l=>l.kind==='park').map(l=>({id:l.id,trees:trees.filter(p=>inside(p,l.points)).length}));
  if(year===2025&&process.env.QA_PARKS)check('Each modern park contains eligible canopy trees',parkCounts.every(p=>p.trees>0));
  report.eras.push({year,parkCounts,buildings:s.buildings,trees:s.trees,coverage:s.coverage,importedModels:s.buildingModels,towerModels:s.towerModels,meshes:s.meshes,materials:s.materials,textures:s.textures,generationMs:s.generationMs});
  for(const [label,position,yaw,pitch] of [['forest',[-66,75],-.4,.1],['expanded-woodland',[430,560],-1.2,.1],...process.env.QA_PARKS?[['north-woodland',[-140,720],-.3,.1],['east-woodland',[500,-150],.7,.1],['park-P1',[105,550],1.2,.1],['park-P2',[433,230],.25,.1],['park-P3',[305,560],-.6,.1],['park-P4',[156,317],1,.1],['park-P5',[62,140],1.4,.1]]:[]]){
   await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,6);},{position,yaw,pitch});
   await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(3000);s=await state();
   check(year+' '+label+' view is free and grounded',s.free&&s.grounded);
   report.samples.push({year,label,position:s.position,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),triangles:s.triangles,drawCalls:s.drawCalls,activeMeshes:s.activeMeshes,generationMs:s.generationMs});
   await page.screenshot({path:`${screens}/${year}-${label}.png`});
  }
  for(const [id,position,yaw,pitch] of [['osm-way-44104674',[687,650],2.42,-.11],['osm-way-116967651',[-10,-102],1.2,-.25],['osm-relation-9604729',[246,315],1.05,-.28]]){
   // Captures are game QA, not newly acquired photographs or all-side surveys.
   await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,7);},{position,yaw,pitch});await page.waitForTimeout(700);
   await page.screenshot({path:`${screens}/${year}-${id}.png`});
  }
  await page.evaluate(()=>window.__SOLNECHNAYA__.inspect('osm-way-44104661'));await page.locator('details.place-sources').evaluate(e=>e.open=true);const text=await page.locator('#building-info').innerText();
  check(year+' inspector keeps attribution and explains reused appearance',text.includes('input_render.png')&&text.includes('Модель 2025 года применяется во всех эпохах'));
  await page.locator('#inspector-close').click();
 }
 const cycles=[];for(const year of [2005,2025,2005,2025]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);const s=await state();cycles.push({year,meshes:s.meshes,materials:s.materials,textures:s.textures,trees:s.trees});
 }
 report.resourceCycles=cycles;check('Repeated era generation keeps resources and tree counts stable',JSON.stringify(cycles[0])===JSON.stringify(cycles[2])&&JSON.stringify(cycles[1])===JSON.stringify(cycles[3]));
 check('No runtime or shader errors',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);throw error;}
finally{await writeFile(output,JSON.stringify(report,null,2)+'\n');await browser.close();console.log(JSON.stringify({success:report.success,checks:report.checks.length,failure:report.failure,eras:report.eras.map(e=>({year:e.year,trees:e.trees}))}));}

import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const base=process.env.QA_URL??'http://127.0.0.1:4173',page=await browser.newPage({viewport:report.environment.viewport});
 page.on('pageerror',e=>report.errors.push(e.message));const started=performance.now();
 await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:90000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-started;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 const houses=data.buildings.filter(b=>b.modelAsset),ids=process.env.QA_BUILDING_IDS?.split(',');
 const selected=ids?houses.filter(b=>ids.includes(b.id)):houses;report.scope={totalReviewed:houses.length,selected:selected.map(b=>b.id),viewsOnly:!!process.env.QA_VIEWS_ONLY,viewNormal:'polygon winding, valid for concave offset outlines'};
 let s=await state();report.settings=s.settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 const panels=s.buildingModels.filter(m=>m.asset==='motoonoff-ii57-adapted');
 check('2025 starts with all eleven reviewed12-floor shells',s.year===2025&&houses.length===11&&panels.length===houses.length&&panels.every(m=>m.floors===12));
 check('Section totals retain five at Solnechnaya6, six at Central30 and three elsewhere',panels.every(m=>m.sections===(m.id==='osm-way-116967651'?5:m.id==='osm-way-44104616'?6:3)));
 check('16-floor towers10/12 are not replaced',data.buildings.filter(b=>[10,12].some(n=>b.address==='Солнечная улица, '+n)).every(b=>b.floors.value===16&&!s.buildingModels.some(m=>m.id===b.id)));
 await mkdir('reports/screenshots',{recursive:true});
 for(const b of selected){
  await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),b.id);await page.locator('details.place-sources').evaluate(e=>e.open=true);
  check(b.address+' credits the source model, author and CC BY4.0',(await page.locator('#building-info').innerText()).includes('Alexander Motoonoff')&&await page.locator('#building-info a[href="https://creativecommons.org/licenses/by/4.0/"]').count()>0);
  await page.locator('#inspector-close').click();
  for(const face of b.panelDetail.value.facades){
   const side=face.side+'-'+face.edge,a=b.footprint[face.edge],p=b.footprint[(face.edge+1)%b.footprint.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);
   const mid=[(a[0]+p[0])/2,(a[1]+p[1])/2],area=b.footprint.reduce((sum,p,i)=>{const q=b.footprint[(i+1)%b.footprint.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
   const n=area>0?[(p[1]-a[1])/len,-(p[0]-a[0])/len]:[-(p[1]-a[1])/len,(p[0]-a[0])/len];
   const position=[mid[0]+n[0]*38,mid[1]+n[1]*38],yaw=Math.atan2(-n[0],-n[1]);
   await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.23,8);},{position,yaw});
   await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(3000);s=await state();
   report.views.push({address:b.address,side,requestedPosition:position,actualPosition:s.position,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,drawCalls:s.drawCalls,free:s.free,grounded:s.grounded});
   check(b.address+' '+side+' viewpoint stays free and grounded',s.free&&s.grounded);
   await page.screenshot({path:`reports/screenshots/imported-${b.osmId}-${side}.png`});
  }
  for(const entry of b.entrances.value){
   await page.evaluate(e=>{window.__SOLNECHNAYA__.teleport([e.position[0]+e.normal[0]*1.4,e.position[1]+e.normal[1]*1.4]);},entry);s=await state();
   check(b.address+' entry '+entry.label+' landing remains walkable',s.free&&s.grounded);
  }
 }
 if(!process.env.QA_VIEWS_ONLY){
 await page.locator('#help-toggle').click();check('Help includes visible model attribution',(await page.locator('#help-dialog').innerText()).includes('Alexander Motoonoff'));
 check('Deployed attribution file is readable',(await page.request.get(base+'/assets/buildings/ii57/ATTRIBUTION.txt')).ok());await page.keyboard.press('Escape');
 const counts=[];
 for(const [year,count] of [[1985,33],[2005,45],[2025,152],[1985,33],[2025,152]]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);s=await state();counts.push({year,meshes:s.meshes,materials:s.materials,textures:s.textures});
  check(year+' preserves inventory, safe placement and period model gate',s.buildings===count&&s.free&&s.grounded&&s.buildingModels.filter(m=>m.asset==='motoonoff-ii57-adapted').length===(year===2025?houses.length:0));
 }
 check('Repeated2025 rebuilds retain stable resources',JSON.stringify(counts[2])===JSON.stringify(counts[4]));
 await page.route('**/assets/buildings/ii57/*.json',route=>route.fulfill({status:404,body:'Expected QA asset failure'}));
 await page.reload();await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:90000});s=await state();
 check('Missing optional model files fall back to a playable procedural2025 world',s.year===2025&&!s.buildingModels.some(m=>m.asset==='motoonoff-ii57-adapted')&&s.buildings===152&&s.free&&s.grounded);
 }
 check('No runtime exceptions',report.errors.length===0);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile(process.env.QA_REPORT_PATH??'reports/imported-panels-results.json',JSON.stringify(report,null,2)+'\n');}

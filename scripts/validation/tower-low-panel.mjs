import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const base=process.env.QA_URL??'http://127.0.0.1:4173',page=await browser.newPage({viewport:report.environment.viewport});
 page.on('pageerror',e=>report.errors.push(e.message));const started=performance.now();
 await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:120000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-started;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 const houses=data.buildings.filter(b=>b.towerDetail?.value.basis==='october4'||b.lowPanelAsset).sort((a,b)=>Number(!!b.lowPanelAsset)-Number(!!a.lowPanelAsset));
 let s=await state();report.settings=s.settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 check('All eleven towers and two low panel addresses are selected',houses.length===13);
 check('Sirenevy10 observed entrance geometry is gated to modern era',data.buildings.find(b=>b.id==='osm-way-44104643').entrances.value[0].design.modernOnly===true);
 check('Modern world has eleven12-floor and two5-floor imported models',s.year===2025&&s.buildingModels.filter(m=>m.floors===12).length===11&&s.buildingModels.filter(m=>m.floors===5).length===2);
 await mkdir('reports/screenshots/tower-models',{recursive:true});
 for(const b of houses){
  await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),b.id);await page.locator('details.place-sources').evaluate(e=>e.open=true);
  const text=await page.locator('#building-info').innerText();
  check(b.address+' exposes its basis and uncertainty',b.lowPanelAsset?text.includes('input_render.png')&&text.includes('CC BY 4.0'):text.includes('Наша модель Октябрьского'));
  await page.locator('#inspector-close').click();
  const edges=b.lowPanelAsset?[3,1]:b.towerDetail.value.loggias.edges;
  for(const [side,edge] of edges.entries()){
   // Low9 includes redundant collinear entry nodes; use explicit shell corners.
   const corners=b.lowPanelAsset?.value.corners,a=b.footprint[corners?(side===0?corners[0]:corners[2]):edge],p=b.footprint[corners?(side===0?corners[1]:corners[3]):(edge+1)%b.footprint.length];
   const len=Math.hypot(p[0]-a[0],p[1]-a[1]),area=b.footprint.reduce((sum,p,i)=>{const q=b.footprint[(i+1)%b.footprint.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
   const n=[(p[1]-a[1])/len*(area>0?1:-1),-(p[0]-a[0])/len*(area>0?1:-1)];
   const distance=corners?16:40,position=[(a[0]+p[0])/2+n[0]*distance,(a[1]+p[1])/2+n[1]*distance],yaw=Math.atan2(-n[0],-n[1]);
   await page.evaluate(({position,yaw,low})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,low?-.11:-.3,8);},{position,yaw,low:!!corners});
   await page.waitForTimeout(1400);const before=await state(),time=performance.now();await page.waitForTimeout(2200);s=await state();
   report.views.push({id:b.id,address:b.address,side,requestedPosition:position,actualPosition:s.position,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,drawCalls:s.drawCalls,free:s.free,grounded:s.grounded});
   check(b.address+' facade '+side+' is playable',s.free&&s.grounded);
   await page.screenshot({path:`reports/screenshots/tower-models/${b.id}-${side}.png`});
  }
  for(const entry of b.entrances?.value??[]){
   const d=entry.design??b.entranceDesign?.value,offset=Math.max(8,(d?.landingDepth??1)+(d?.steps??0)*(d?.tread??.3)+1),position=[entry.position[0]+entry.normal[0]*offset,entry.position[1]+entry.normal[1]*offset];
   await page.evaluate(p=>window.__SOLNECHNAYA__.teleport(p),position);s=await state();
   check(b.address+' entry '+entry.label+' approach remains free',s.free&&s.grounded);
  }
 }
 const cycles=[];
 for(const [year,count] of [[1985,33],[2005,45],[2025,152],[2005,45],[2025,152]]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);s=await state();cycles.push({year,meshes:s.meshes,materials:s.materials,textures:s.textures});
  check(year+' inventory and model period gate',s.buildings===count&&s.free&&s.grounded&&s.buildingModels.length===(year===2025?13:0));
 }
 report.resourceCycles=cycles;check('Modern resources stay stable on repeated generation',JSON.stringify(cycles[2])===JSON.stringify(cycles[4]));
 check('Deployed low-panel attribution is readable',(await page.request.get(base+'/assets/buildings/low-panel/ATTRIBUTION.txt')).ok());
 await page.route('**/assets/buildings/low-panel/five-floors.json',route=>route.fulfill({status:404,body:'Expected QA asset failure'}));
 await page.reload();await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:120000});s=await state();
 check('Optional low-model404 retains a playable world and all12-floor models',s.buildings===152&&s.free&&s.grounded&&s.buildingModels.length===11&&s.buildingModels.every(m=>m.floors===12));
 check('No runtime exceptions',report.errors.length===0);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/tower-low-panel-results.json',JSON.stringify(report,null,2)+'\n');}

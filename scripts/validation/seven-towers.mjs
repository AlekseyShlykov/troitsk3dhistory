import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
const ids=['osm-relation-9604729','osm-way-44104643','osm-way-44104627','osm-way-44104628','osm-way-44104629','osm-way-44104665','osm-way-44104664'];
const browser=await chromium.launch({channel:'chrome',headless:true}),report={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:report.environment.viewport}),base=process.env.QA_URL??'http://127.0.0.1:4173';page.on('pageerror',e=>report.errors.push(e.message));const start=performance.now();
 await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:120000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-start;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);let s=await state();report.settings=s.settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 check('All eleven modern towers actually execute the October4 generator',s.towerModels.length===11&&s.towerModels.every(m=>m.basis==='october4'&&m.floors===16&&m.bays===5));
 await mkdir('reports/screenshots/seven-game',{recursive:true});
 for(const id of ids){
  const b=data.buildings.find(b=>b.id===id);check(b.address+' uses the new authored tower, with no slab GLB substitution',s.towerModels.some(m=>m.id===id)&&!s.buildingModels.some(m=>m.id===id));
  const first=b.towerDetail.value.loggias.edges[0],area=b.footprint.reduce((v,a,i)=>{const q=b.footprint[(i+1)%b.footprint.length];return v+a[0]*q[1]-q[0]*a[1]},0);
  for(const [side,rel] of [['long-a',0],['long-b',4],['end-a',3],['end-b',7]]){
   const edge=(first+rel)%8,a=b.footprint[edge],q=b.footprint[(edge+1)%8],dx=q[0]-a[0],dz=q[1]-a[1],L=Math.hypot(dx,dz),n=[dz/L*(area>0?1:-1),-dx/L*(area>0?1:-1)],mid=[(a[0]+q[0])/2,(a[1]+q[1])/2];let best;
   for(const distance of [28,20,38]){for(const lateral of [0,-.25,.25]){
    const position=[mid[0]+n[0]*distance+dx*lateral,mid[1]+n[1]*distance+dz*lateral],yaw=Math.atan2(mid[0]-position[0],mid[1]-position[1]);
    await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.32,8);},{position,yaw});s=await state();
    best={position,yaw,state:s};if(s.free&&s.grounded&&s.camera.actual>3&&Math.hypot(s.position[0]-position[0],s.position[1]-position[1])<1)break;
   }if(best.state.camera.actual>3)break;}
   await page.waitForTimeout(900);const before=await state(),time=performance.now();await page.waitForTimeout(1500);s=await state();
   report.views.push({id,address:b.address,side,requestedPosition:best.position,actualPosition:s.position,camera:s.camera,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,drawCalls:s.drawCalls});
   check(b.address+' '+side+' remains playable',s.free&&s.grounded);await page.screenshot({path:`reports/screenshots/seven-game/${id}-${side}.png`});
  }
  for(const entry of b.entrances.value){
   const position=[entry.position[0]+entry.normal[0]*8,entry.position[1]+entry.normal[1]*8];await page.evaluate(p=>window.__SOLNECHNAYA__.teleport(p),position);s=await state();check(b.address+' '+entry.side+' approach is free',s.free&&s.grounded);
  }
 }
 for(const [year,count] of [[1985,33],[2005,45],[2025,152]]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);s=await state();check(year+' inventory and dated tower-model gate',s.buildings===count&&s.towerModels.length===(year===2025?11:0)&&s.free&&s.grounded);}
 check('No browser/shader runtime exceptions',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/seven-towers-browser.json',JSON.stringify(report,null,2)+'\n');}

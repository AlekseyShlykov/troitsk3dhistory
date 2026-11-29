import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const result={date:new Date().toISOString(),environment:{chrome:browser.version(),cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),viewport:{width:1440,height:900}},checks:[],views:[],errors:[],success:false};
const check=(name,condition)=>{assert.ok(condition,name);result.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:result.environment.viewport});page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(async()=>{window.__SOLNECHNAYA__.dismissIntro();await window.__SOLNECHNAYA__.setYear(2025);});
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),panel=data.buildings.filter(b=>b.panelDetail);
 check('All eleven 12-storey panel addresses share the authored section',panel.length===11&&panel.every(b=>b.floors.value===12));
 check('The three main examples retain separate entrance counts',[[6,5],[8,3],[14,3]].every(([n,count])=>panel.find(b=>b.address===`Солнечная улица, ${n}`).entrances.value.length===count));
 check('The taller towers remain a different model',data.buildings.filter(b=>b.floors.value===16).every(b=>!b.panelDetail));
 check('Every rear elevation has rectangular/angled end pairs and four-unit inner groups',panel.every(b=>b.panelDetail.value.facades.filter(f=>f.side==='rear').every(face=>{
  const balconies=b.appearance.value.balconyColumns.find(c=>c.edge===face.edge),windows=b.facadeWindows.value.find(f=>f.edge===face.edge).columns;
  return balconies.fractions.length===face.sections*4&&windows.length===face.sections*3&&
   Array.from({length:face.sections},(_,i)=>balconies.shapes.slice(i*4,i*4+4).join(',')==='rectangular,slope-right,slope-left,rectangular').every(Boolean);
 })));
 await mkdir('reports/screenshots',{recursive:true});
 for(const [number,side] of [[6,'entrance'],[6,'rear'],[8,'entrance'],[8,'rear'],[14,'entrance'],[14,'rear']]){
  const b=panel.find(b=>b.address===`Солнечная улица, ${number}`),face=b.panelDetail.value.facades.find(f=>f.side===side);
  const a=b.footprint[face.edge],p=b.footprint[(face.edge+1)%b.footprint.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]),c=b.footprint.reduce((s,q)=>[s[0]+q[0]/b.footprint.length,s[1]+q[1]/b.footprint.length],[0,0]);
  let n=[-(p[1]-a[1])/len,(p[0]-a[0])/len],mid=[(a[0]+p[0])/2,(a[1]+p[1])/2];if((mid[0]-c[0])*n[0]+(mid[1]-c[1])*n[1]<0)n=n.map(v=>-v);
  const position=[mid[0]+n[0]*32,mid[1]+n[1]*32],yaw=Math.atan2(-n[0],-n[1]);
  await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,-.16,7);},{position,yaw});
  await page.waitForTimeout(950);const t=performance.now(),before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.waitForTimeout(2000);const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  result.views.push({number,side,wallFps:(after.frames-before.frames)/((performance.now()-t)/1000),grounded:after.grounded,free:after.free,triangles:after.triangles});
  check(`Solnechnaya ${number} ${side} view is free and grounded`,after.grounded&&after.free);
  await page.screenshot({path:`reports/screenshots/panel-${number}-${side}.png`});
 }
 const b=panel.find(b=>b.address==='Солнечная улица, 6'),entry=b.entrances.value[2],position=[entry.position[0]+entry.normal[0]*6,entry.position[1]+entry.normal[1]*6];
 await page.evaluate(position=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(Math.atan2(-.98,-.2),-.14,6);},position);
 await page.keyboard.down('w');await page.waitForTimeout(550);await page.keyboard.up('w');
 check('Movement near Solnechnaya 6 entrance stays grounded',await page.evaluate(()=>{const s=window.__SOLNECHNAYA__.state();return s.grounded&&s.free;}));
 for(const year of [1985,2005,2025]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);check(`Year ${year} loads after panel rebuild`,await page.evaluate(y=>{const s=window.__SOLNECHNAYA__.state();return s.year===y&&s.free;},year));}
 check('No page errors',result.errors.length===0);result.success=true;
}catch(e){result.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/panel-series-results.json',JSON.stringify(result,null,2)+'\n');}

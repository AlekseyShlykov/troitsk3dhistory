import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url:process.env.QA_URL??'http://127.0.0.1:4173',checks:[],errors:[]};
const check=(label,value)=>{assert.ok(value,label);report.checks.push(label);console.log('PASS '+label);};
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(report.url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const api=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 const approaches=data.environment.paths.filter(p=>p.id.startsWith('observed-entry-'));
 check('All 15 physical entrance approaches belong only to 2025',approaches.length===15&&approaches.every(p=>p.periods.length===1&&p.periods[0].year===2025));
 check('House 14 has three west-facing entrance assemblies',data.buildings.find(b=>b.id==='osm-way-44104608').entrances.value.every(e=>e.normal[0]<-.9));
 await page.evaluate(()=>{window.__SOLNECHNAYA__.teleport([-45.2,170]);window.__SOLNECHNAYA__.setCamera(Math.PI/2,.34,6);});
 await page.keyboard.down('w');const samples=[];
 for(let i=0;i<12;i++){await page.waitForTimeout(110);samples.push(await api());}
 await page.keyboard.up('w');await page.waitForTimeout(300);const s=await api();
 check('Player crosses a concrete curb without being blocked or falling',s.position[0]>-40.5&&s.grounded&&s.free&&samples.every(s=>s.grounded));
 report.curbWalk=samples.map(s=>({position:s.position,y:s.y,grounded:s.grounded}));
 await fs.mkdir('reports/screenshots',{recursive:true});
 for(const [name,position,yaw,pitch] of [
  ['raised-walk-6',[29,-91],-1.35,.27],['raised-walk-8',[31,-3],-1.35,.27],['entrances-14-west',[-49,172],1.35,.27],
  ['north12-service-fronts',[23,127],1.1,.08],['forest-dense-2025',[-66,75],-.4,.1]
 ]) {
  await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,6);},{position,yaw,pitch});
  await page.waitForTimeout(250);await page.screenshot({path:'reports/screenshots/'+name+'.png'});
 }
 await page.keyboard.press('m');await page.waitForTimeout(150);await page.screenshot({path:'reports/screenshots/path-map-legend.png'});
 check('Expanded map still works with the path legend',(await api()).mapExpanded);
 await page.keyboard.press('m');
 check('Original generated wall tile is served locally',(await page.request.get(report.url+'/assets/materials/weathered-panel-v1.png')).ok());
 check('No runtime errors in streetscape views',report.errors.length===0);report.success=true;
} catch(e){report.success=false;report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await fs.writeFile('reports/streetscape-results.json',JSON.stringify(report,null,2)+'\n');}

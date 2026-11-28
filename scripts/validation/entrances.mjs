import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.QA_URL??'http://127.0.0.1:4173';
const out={date:new Date().toISOString(),checks:[],errors:[],views:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true});let context;
const check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
try{
 context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();
 page.on('pageerror',e=>out.errors.push(e.message));await page.goto(base+'/?view=stadium2025');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().year===2025&&window.__SOLNECHNAYA__.state().frames>25,null,{timeout:60000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());await mkdir('reports/screenshots',{recursive:true});
 const buildings=await page.evaluate(()=>window.__SOLNECHNAYA__.data.buildings.filter(b=>b.entrances?.value.some(e=>e.sourceNodeId)));
 for(const b of buildings){
  for(const e of b.entrances.value){
   const p=[e.position[0]+e.normal[0]*4,e.position[1]+e.normal[1]*4],yaw=Math.atan2(-e.normal[0],-e.normal[1]);
   await page.evaluate(({p,yaw})=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(yaw,.1,5);},{p,yaw});
   await page.keyboard.down('w');
   await page.waitForFunction(p=>{const s=window.__SOLNECHNAYA__.state();return Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<.9;},e.position,{timeout:7000});
   await page.waitForTimeout(600);await page.keyboard.up('w');await page.waitForTimeout(600);
   await page.waitForFunction(()=>{const s=window.__SOLNECHNAYA__.state();return s.speed<.05&&s.grounded;},null,{timeout:4000});
   const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),distance=Math.hypot(s.position[0]-e.position[0],s.position[1]-e.position[1]);
   out.views.push({building:b.id,node:e.sourceNodeId,distance,state:s});
   check(b.address+' / node'+e.sourceNodeId+' is reachable, solid and grounded',s.grounded&&s.free&&distance<1.2&&s.speed<.1);
  }
  await page.screenshot({path:'reports/screenshots/entrance-'+b.osmId+'.png'});
 }
 const oldIds=[40478057,44104661,44104663,44104672,44104673,44104674,44104676].map(id=>'osm-way-'+id);
 for(const year of [1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check('Seven primary-dated blocks exist as solid buildings in'+year,oldIds.every(id=>ids.includes(id)));
  check('Modern Sportivnaya renovation blocks stay absent in'+year,!ids.includes('osm-way-44104660')&&!ids.includes('osm-way-44104681'));
 }
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}
finally{if(context)await context.close();await browser.close();await writeFile('reports/entrances-results.json',JSON.stringify(out,null,2)+'\n');}

import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.QA_URL??'http://127.0.0.1:4173',out={date:new Date().toISOString(),checks:[],errors:[],views:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true});let context;
const check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
try{
 context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();page.on('pageerror',e=>out.errors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25,null,{timeout:60000});
 await page.evaluate(()=>{window.__SOLNECHNAYA__.dismissIntro();window.__SOLNECHNAYA__.setYear(2025);});
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const view=async(name,position,yaw,pitch=.06,distance=7)=>{
  await page.evaluate(({position,yaw,pitch,distance})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,distance);},{position,yaw,pitch,distance});
  await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().grounded,null,{timeout:6000});
  const s=await state();check(name+' is free and grounded',s.free&&s.grounded);out.views.push({name,...s});
  await page.screenshot({path:'reports/screenshots/'+name+'.png'});
 };
 await mkdir('reports/screenshots',{recursive:true});
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),b=data.buildings.find(b=>b.osmId===1066977044),e=b.entrances.value[0];
 await view('ambulance-east',e.position.map((x,i)=>x+e.normal[i]*10),Math.atan2(-e.normal[0],-e.normal[1]),.12,7);
 const ground=(await state()).y;
 await page.keyboard.down('w');
 await page.waitForFunction(p=>{const s=window.__SOLNECHNAYA__.state();return Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<.9;},e.position,{timeout:12000});
 await page.keyboard.up('w');await page.waitForTimeout(600);
 let s=await state();check('Ambulance stair reaches the raised landing',s.free&&s.grounded&&s.y>ground+.4);
 await page.screenshot({path:'reports/screenshots/ambulance-landing.png'});out.views.push({name:'ambulance-landing',...s});
 const c=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders()),low=c.find(c=>c.id===b.id),high=c.find(c=>c.id===b.id+'-upper-wing-0');
 check('Low garage and administrative wing have different solid heights',high&&low&&high.top-low.top>7&&high.bottom>low.bottom);
 check('Only one photographed canopy column is solid',c.filter(c=>c.id.startsWith(b.id+'-entry-solid')).length===1);
 await view('ambulance-garage',[-209,467],Math.PI,.07,7);
 await view('isan-gatehouse',[359,-304],Math.PI,.03,6);
 await view('parish-school',[-12,-353],-Math.PI/2,.08,6);
 const school=data.buildings.find(b=>b.osmId===899470613),gate=data.buildings.find(b=>b.osmId===161888574);
 check('Corrected school and gatehouse heights reach runtime',school.height.value===6.5&&gate.height.value===3.25);
 for(const year of [1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check('Modern2018/2019 buildings stay absent in'+year,!ids.includes(b.id)&&!ids.includes(school.id));
  check('Undated gatehouse keeps explicit baseline presence uncertainty in'+year,ids.includes(gate.id)&&gate.completed.value===null);
 }
 await page.goto(base+'/research.html');await page.waitForSelector('#photo-archives a');
 check('Research atlas remains independent of Babylon',!await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>/babylon.*\.js/.test(r.name))));
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}
finally{if(context)await context.close();await browser.close();await writeFile('reports/services-results.json',JSON.stringify(out,null,2)+'\n');}

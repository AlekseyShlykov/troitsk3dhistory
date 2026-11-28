import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url:process.env.QA_URL??'http://127.0.0.1:4173',checks:[],errors:[]};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));await page.goto(report.url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),ids=['osm-way-44104639','osm-way-44104640','osm-way-44104637','osm-relation-2611805'];
 for(const id of ids){await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),id);check('Address can be inspected: '+id,(await page.locator('#building-title').innerText())===(data.buildings.find(b=>b.id===id).name??data.buildings.find(b=>b.id===id).address));}
 check('School inspector links to its OSM relation',await page.locator('#building-info a[href="https://www.openstreetmap.org/relation/2611805"]').count()===1);await page.locator('#inspector-close').click();
 check('Eight additional approaches are modern-only',data.environment.paths.filter(p=>p.id.startsWith('october-entry-')).length===8&&data.environment.paths.filter(p=>p.id.startsWith('october-entry-')).every(p=>p.periods.length===1&&p.periods[0].year===2025));
 const entrance=data.buildings.find(b=>b.id==='osm-way-44104639').entrances.value[1],p=entrance.position,n=entrance.normal;
 await page.evaluate(({p,n})=>{window.__SOLNECHNAYA__.teleport([p[0]+n[0]*7,p[1]+n[1]*7]);window.__SOLNECHNAYA__.setCamera(Math.atan2(-n[0],-n[1]),.3,5);},{p,n});
 const samples=[];report.views=[];await page.keyboard.down('w');for(let i=0;i<13;i++){await page.waitForTimeout(110);samples.push(await page.evaluate(()=>window.__SOLNECHNAYA__.state()));}await page.keyboard.up('w');
 check('Oct2 approach/stairs stay grounded',samples.every(s=>s.grounded&&s.free));report.stairWalk=samples.map(s=>({p:s.position,y:s.y}));
 await mkdir('reports/screenshots',{recursive:true});
 for(const [name,position,yaw,pitch] of [
  ['october2-street',[-62,248],1.5,-.5],['october2-back',[30,241],-1.5,-.5],['october4-south',[9,280],0,-.6],['october4-north',[1,362],3,-.6],['october8-front',[91,370],-2.5,-.5],['october8-back',[70,287],0,-.5],['october-shops',[5,378],2,.17],['october6-school',[51,443],1.7,.24],['tower10-end',[77,29],-1,-.5],['tower12-end',[-12,137],2.6,-.5],['sol14-back-road',[11,174],-.2,.18],['october-playground',[61,287],-.7,.2]
 ]){await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,6);},{position,yaw,pitch});await page.waitForTimeout(700);report.views.push({name,state:await page.evaluate(()=>window.__SOLNECHNAYA__.state())});await page.screenshot({path:'reports/screenshots/'+name+'.png'});}
 await page.evaluate(()=>window.__SOLNECHNAYA__.teleport(window.__SOLNECHNAYA__.data.meta.spawn));await page.keyboard.press('x');await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(1.5,.2,4));await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');await page.waitForTimeout(400);await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(window.__SOLNECHNAYA__.state().heading+1.5,.2,4));await page.waitForTimeout(300);await page.screenshot({path:'reports/screenshots/bicycle-corrected-side.png'});
 check('No errors in the updated district views',report.errors.length===0);report.success=true;
}catch(e){report.success=false;report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/october-results.json',JSON.stringify(report,null,2)+'\n');}

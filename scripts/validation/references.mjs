import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true}),base=process.env.QA_URL??'http://127.0.0.1:4173';
const report={date:new Date().toISOString(),checks:[],errors:[]},check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base+'/research.html');await page.waitForSelector('#photo-archives');
 check('Eight reviewed archive sources are available',await page.locator('#photo-archives > .source-grid').first().locator('article').count()===8);
 check('Saved model viewpoints link to their sources',await page.locator('#reference-views a[href*="?view="]').count()>=9);
 await page.screenshot({path:'reports/screenshots/photo-archive-catalogue.png',fullPage:true});
 await page.goto(base+'/?view=sol4-entrance');await page.waitForFunction(()=>{const s=window.__SOLNECHNAYA__?.state();return s?.frames>30&&s.year===2025&&Math.hypot(s.position[0]-98,s.position[1]+174)<4;});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 let s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());check('Saved house viewpoint restores its era, heading and safe position',s.free&&s.grounded&&Math.abs(s.camera.yaw-245*Math.PI/180)<.01);await page.screenshot({path:'reports/screenshots/entry-service-door.png'});
 const modern=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().filter(c=>c.id.includes('service-wall')));check('Service wing walls have physical collision',modern.length>=20);
 await page.goto(base+'/?view=rink-2005');await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().year===2005&&window.__SOLNECHNAYA__.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const old=await page.evaluate(()=>({state:window.__SOLNECHNAYA__.state(),boards:window.__SOLNECHNAYA__.colliders().filter(c=>c.id.startsWith('hockey-board')),wings:window.__SOLNECHNAYA__.colliders().filter(c=>c.id.includes('service-wall'))}));
 check('2005 uses low boards and does not backdate modern service wings',old.boards.length>20&&old.boards.every(c=>c.top-c.bottom<1)&&old.wings.length===0&&old.state.free);
 await page.screenshot({path:'reports/screenshots/hockey-court-2005.png'});
 check('No browser errors in archive/viewpoint navigation',report.errors.length===0);report.success=true;
}catch(e){report.success=false;report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/references-results.json',JSON.stringify(report,null,2)+'\n');}

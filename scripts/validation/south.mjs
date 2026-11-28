import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),checks:[],errors:[],rampSamples:[],views:[]};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 for(const id of ['osm-way-44104625','osm-way-44104617','osm-way-44104616']){
  await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),id);check('Address inspector: '+id,(await page.locator('#building-title').innerText())===data.buildings.find(b=>b.id===id).address);
 }
 await page.locator('#inspector-close').click();
 check('Four original ground textures load at1024px',await page.evaluate(async()=>{
  const sizes=await Promise.all(['asphalt','curb','paving','grass'].map(async name=>{const i=new Image();i.src=`assets/materials/${name}-v1.jpg`;await i.decode();return i.width===1024&&i.height===1024;}));return sizes.every(Boolean);
 }));
 const b=data.buildings.find(b=>b.id==='osm-way-44104625'),entry=b.entrances.value.find(e=>e.label==='1'),p=entry.position,n=entry.normal,design=entry.design;
 const start=design.landingDepth+design.straightRamp.length+.25;
 await page.evaluate(({p,n,start})=>{window.__SOLNECHNAYA__.teleport([p[0]+n[0]*start,p[1]+n[1]*start]);window.__SOLNECHNAYA__.setCamera(Math.atan2(-n[0],-n[1]),.2,5);},{p,n,start});
 await page.keyboard.down('w');for(let i=0;i<15;i++){await page.waitForTimeout(110);report.rampSamples.push(await page.evaluate(()=>window.__SOLNECHNAYA__.state()));}await page.keyboard.up('w');
 check('Sol2 straight ramp rises under the walking character',report.rampSamples.every(s=>s.grounded&&s.free)&&Math.max(...report.rampSamples.map(s=>s.y))-report.rampSamples[0].y>.25);
 await mkdir('reports/screenshots',{recursive:true});
 for(const [name,position,yaw,pitch] of [
  ['sol2-front',[128,-209],-2,-.33],['sol2-street',[76,-263],.6,-.4],['sol2-ramp',[110,-219],-2.3,.1],
  ['sol4-front',[87,-170],-2,-.35],['sol4-street',[28,-218],.6,-.4],
  ['central30-front',[173,-178],1.6,-.3],['central30-back',[224,-239],-1.2,-.35],['central30-end-path',[154,-265],-.3,.2],
  ['ground-materials',[20,-186],0,.75],['summer-clouds',[-100,85],-.6,-.65]
 ]){await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,6);},{position,yaw,pitch});await page.waitForTimeout(700);report.views.push({name,state:await page.evaluate(()=>window.__SOLNECHNAYA__.state())});await page.screenshot({path:'reports/screenshots/'+name+'.png'});}
 for(const stop of data.environment.busStops){
  const n=[Math.sin(stop.yaw),Math.cos(stop.yaw)],front=[stop.position[0]+n[0]*4,stop.position[1]+n[1]*4];
  await page.evaluate(({front,stop})=>{window.__SOLNECHNAYA__.teleport(front);window.__SOLNECHNAYA__.setCamera(stop.yaw+Math.PI,.15,5);},{front,stop});
  await page.keyboard.down('w');await page.waitForTimeout(850);await page.keyboard.up('w');await page.waitForTimeout(300);
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());const d=(s.position[0]-stop.position[0])*n[0]+(s.position[1]-stop.position[1])*n[1];
  check('Shelter open front is usable: '+stop.id,s.free&&s.grounded&&d<1.5&&d>-.3);report.views.push({name:stop.id,state:s});
  await page.evaluate(({front,stop})=>{window.__SOLNECHNAYA__.teleport(front);window.__SOLNECHNAYA__.setCamera(stop.yaw+Math.PI,.1,7);},{front,stop});await page.waitForTimeout(300);await page.screenshot({path:'reports/screenshots/'+stop.id+'.png'});
 }
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2005));const old=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
 check('2005 includes dated boulevard pedestrian corridors',old.coverage.roads>9&&old.coverage.footways>=2);
 check('No runtime or cloud shader errors',report.errors.length===0);report.success=true;
}catch(e){report.success=false;report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/south-results.json',JSON.stringify(report,null,2)+'\n');}

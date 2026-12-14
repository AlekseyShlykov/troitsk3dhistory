import {chromium} from '@playwright/test';
import {lightingFrame} from './lamp-map.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216';
const tag=process.argv[2]??'after',dir='.local/lighting/'+tag;
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const viewport={width:1440,height:900};
const out={tag,viewport,cpu:os.cpus()[0].model,ramGiB:os.totalmem()/1024**3,chrome:browser.version(),samples:[],errors:[]};
try{
 const page=await browser.newPage({viewport});
 page.on('pageerror',e=>{out.errors.push(e.message);console.error(e.message.slice(0,350));});
 page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text())){out.errors.push(m.text().slice(0,600));if(out.errors.length<14)console.error(m.text().slice(-600));}});
 const start=performance.now();
 await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:180000});
 out.readyMs=performance.now()-start;
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const s=await state();
 out.settings=s.settings;out.generationMs=s.generationMs;
 out.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 const view=async(position,yaw,pitch=.12)=>page.evaluate(([position,yaw,pitch])=>{const a=window.__SOLNECHNAYA__;a.teleport(position);a.setCamera(yaw,pitch,4.8);},[position,yaw,pitch]);
 const screen=async name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:90});
 const sample=async(name,walk=false)=>{
   await page.waitForTimeout(1800);
   if(walk)await page.keyboard.down('w');
   const b=await state(),t=performance.now();
   await page.waitForTimeout(4000);
   const a=await state(),fps=(a.frames-b.frames)*1000/(performance.now()-t);
   if(walk)await page.keyboard.up('w');
   const {year,drawCalls,activeMeshes,triangles,position,free,grounded,atmosphere}=a;
   const v={name,year,fps,drawCalls,activeMeshes,triangles,position,free,grounded,atmosphere};
   console.log(name,fps,drawCalls,activeMeshes);
   out.samples.push(v);
   if(tag!=='weather')await screen(name);
 };
 await view(s.position,s.heading);
 if(tag==='weather'){
   // Stay at spawn with one build and camera. Each P advances by one state.
   for(let i=1;i<=3;i++)for(const type of ['sunny','cloudy','rain']){
     const a=await state();
     assert.equal(a.atmosphere.weather,type);assert.equal(a.atmosphere.hour,10);
     assert.equal(a.generationMs,s.generationMs);assert.equal(a.camera.yaw,s.heading);
     await sample(type+'-'+i);await page.keyboard.press('p');
   }
   assert.deepEqual(out.errors,[]);out.passed=true;
   console.log('Three weather cycles passed');
 }else{
 await sample('spawn');
 out.groups=await page.evaluate(()=>{
   const a=window.__SOLNECHNAYA__.scene.getActiveMeshes(),g={};
   for(const m of a.data.slice(0,a.length)){const k=m.name.split('-')[0];g[k]??=[0,0];g[k][0]++;g[k][1]+=m.getTotalIndices()/3*Math.max(1,m.thinInstanceCount||0);}
   return Object.entries(g).sort((a,b)=>b[1][1]-a[1][1]).slice(0,24);
 });
 await sample('walk',true);
 await view([321,-20],-.1);await sample('square');
 await view([395,691],.9);await sample('stadium');
 await view(s.position,s.heading);
 if(tag!=='before'){
   const setYear=y=>page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),y);
   const btn=sel=>page.locator(sel).click();
   const close=()=>btn('#climate-dialog [data-close]');
   const preset=async hour=>{await btn('#climate-toggle');await btn('[data-hour="'+hour+'"]');await close();};
   const weather=async type=>{await btn('#climate-toggle');await btn('[data-weather="'+type+'"]');await close();};
   await preset(23);await sample('night');
   await weather('rain');await sample('night-rain');
   await page.keyboard.press('n');await sample('rain');
   await weather('cloudy');await sample('cloudy');
   await weather('sunny');await preset(19);await sample('evening');
   const evening=await state();
   assert.equal(evening.generationMs,s.generationMs);
   assert.equal(evening.camera.yaw,s.heading);
   assert.equal(evening.atmosphere.hour,19);
   await view([-48,75],-.21,.28);await preset(10);await page.waitForTimeout(900);await screen('zebra');
   await view([-48,75],-.21,-.14);await page.waitForTimeout(900);await screen('bracket');
   for(const [name,position,yaw,pitch] of [
     ['gravel',[448,152.47],-2.006,.26],['entrance',[98,-174],4.276,-.15],
     ['balconies',[-74,193],1.484,-.2],['courtyard',[43,-98],4.538,-.15]
   ]){
     await view(position,yaw,pitch);await page.waitForTimeout(750);await screen(name);
   }
   await preset(23);await page.waitForTimeout(700);await screen('windows');
   await view([321,-20],-.1);await preset(23);await sample('square-night');
   await btn('#climate-toggle');await btn('#auto-time');
   const hour=(await state()).atmosphere.hour;
   await page.waitForTimeout(1300);assert.ok((await state()).atmosphere.hour>hour);
   await screen('controls');
   await page.locator('#hour').fill('305');
   assert.equal(await page.locator('#climate-dialog output').textContent(),'05:05');
   assert.equal((await state()).atmosphere.cycle,false);
   await btn('[data-hour="23"]');await close();
   await page.setViewportSize({width:390,height:844});await btn('#climate-toggle');await screen('mobile');
   assert.ok(await page.locator('#climate-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().right<=innerWidth));
   await close();await page.setViewportSize(viewport);
   await btn('#audio-toggle');
   await page.keyboard.press('p');await page.keyboard.press('p');
   const rainy=await state();assert.equal(rainy.atmosphere.weather,'rain');
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('troitsk-climate-v1')));
   assert.deepEqual(saved,{hour:23,weather:'rain',cycle:false});
   await btn('#settings-toggle');await btn('#settings-form [name=shadows]');
   await page.waitForTimeout(600);assert.equal((await state()).settings.shadows,false);
   await btn('#settings-form [name=shadows]');await btn('#settings-dialog [data-close]');
   assert.equal((await state()).settings.shadows,true);
   await page.waitForTimeout(600);
   assert.equal(out.errors.length,0,'WebGL and runtime errors after toggling shadows');
   out.shadowToggle=true;
   console.log('Clock, weather, mobile layout and shadow toggle passed');
   if(tag!=='preview'){
     await view(s.position,s.heading);
     out.lampSurvey={};out.resources={};
     const frames={};
     const resourceCounts=a=>[a.meshes,a.textures,a.materials];
     out.resources.start=resourceCounts(s);
     for(const y of [2005,1985,2025]){
       await setYear(y);await sample('storm-'+y);
       const a=await state();
       assert.equal(a.year,y);assert.equal(a.atmosphere.hour,23);assert.equal(a.atmosphere.weather,'rain');
       assert.ok(a.atmosphere.lamps>25&&a.free&&a.grounded);
       const lights=await page.evaluate(()=>window.__SOLNECHNAYA__.streetLamps());
       const by=key=>lights.reduce((r,l)=>{r[l[key]]=(r[l[key]]??0)+1;return r;},{});
       out.lampSurvey[y]={styles:by('style'),basis:by('basis'),landmarks:a.atmosphere.lamps-lights.length};
       assert.equal(lights.length,new Set(lights.map(p=>p.id)).size);
       assert.equal(lights.some(p=>p.style==='paired'),y===2025);
       assert.equal(lights.some(p=>p.style==='lantern'),y!==2025);
       frames[y]=await lightingFrame(page,y);
       await fs.writeFile(dir+'/lamp-map.json',JSON.stringify(frames));
       out.resources[y]=resourceCounts(a);
       if(y===2025)assert.deepEqual(resourceCounts(a),resourceCounts(s),'resources after returning');
       await view([321,-20],-.1,-.05);await page.waitForTimeout(700);await screen('plaza-'+y);
       await preset(10);await weather('sunny');await page.waitForTimeout(750);await screen('plaza-day-'+y);
       await view([-48,75],-.21,-.14);await page.waitForTimeout(750);await screen('street-'+y);
       await view(s.position,s.heading);await weather('rain');await preset(23);
     }
     await weather('sunny');await preset(10);
     await btn('#audio-toggle');
     await page.keyboard.down('w');await page.waitForTimeout(1300);
     out.walkingSpeed=(await state()).speed;
     assert.ok(out.walkingSpeed>4.35);await page.keyboard.up('w');
     await page.keyboard.press('z');
     await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight.mode==='flying');
     await page.keyboard.press('n');await page.waitForTimeout(650);
     assert.equal((await state()).atmosphere.hour,23);assert.ok((await state()).flying);
     await page.keyboard.press('z');
     await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight.mode==='ground');
     assert.ok((await state()).free);out.flightAndLanding=true;
   }
 }
 assert.deepEqual(out.errors,[]);
 out.passed=true;
 }
}finally{
 await fs.writeFile(dir+'/results.json',JSON.stringify(out,null,2)+'\n');
 await browser.close();
}

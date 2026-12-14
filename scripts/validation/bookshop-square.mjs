/** Run against npm run preview -- --port 4216. Keep local renders out of the web bundle. */
import {chromium} from '@playwright/test';
import {lightingFrame,renderMap} from './lamp-map.mjs';
import {renderComparison} from './bookshop-comparison.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216';
const dir='.local/plaza/qa',frames={},viewport={width:1440,height:900};
const plan=JSON.parse(await fs.readFile('data/overrides/bookshop-square.json','utf8'));
const c=Math.cos(plan.yaw),s=Math.sin(plan.yaw),[x,z]=plan.origin;
const pt=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
const local=([a,b])=>[c*(a-x)-s*(b-z),s*(a-x)+c*(b-z)];
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const report={viewport,cpu:os.cpus()[0].model,ramGiB:os.totalmem()/1024**3,chrome:browser.version(),samples:[],walks:[],errors:[]};
try{
  await fs.mkdir(dir,{recursive:true});
  const page=await browser.newPage({viewport});
  const error=m=>{if(report.errors.length<10){report.errors.push(m.slice(0,320));console.error(m.slice(0,320));}};
  page.on('pageerror',e=>error(e.message));
  page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text()))error(m.text());});
  async function load(address){
    await page.goto(address+'/?view=plaza2025');
    await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:180000});
    await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
    await page.waitForTimeout(2800);
  }
  const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
  const view=async(u,v,angle,pitch=.12,distance=4.8)=>{
    await page.evaluate(([p,yaw,pitch,d])=>{
      const a=window.__SOLNECHNAYA__;a.teleport(p);a.setCamera(yaw,pitch,d);
    },[pt(u,v),plan.yaw+angle,pitch,distance]);
  };
  const screen=async name=>{
    await page.waitForTimeout(650);
    const st=await state();
    if(!st.free||!st.grounded)error(name+' obstructed at '+local(st.position));
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:92,style:'#toast{visibility:hidden!important}'});
  };
  // The optional second server serves a production build of the base commit.
  // Sample identical cameras in the same browser with only one page rendering.
  async function benchmark(){
    const observations=[];
    for(const args of [[-4,7.2,.73,.11,5.6],[...local([321,-20]),-.1-plan.yaw,.12,4.8]]){
      await view(...args);await page.waitForTimeout(1800);
      const readings=[];
      for(let i=0;i<3;i++){
        const old=await state(),time=performance.now();await page.waitForTimeout(4000);
        const last=await state();
        readings.push((last.frames-old.frames)*1000/(performance.now()-time));
      }
      const {position,drawCalls,triangles,free}=await state();
      assert.ok(free);
      observations.push({position,yaw:args[2]+plan.yaw,readings,median:[...readings].sort((a,b)=>a-b)[1],drawCalls,triangles});
    }
    console.log('benchmark',observations.map(s=>[s.median,s.drawCalls]));
    return observations;
  }
  if(process.argv[2]){
    await load(process.argv[2]);report.before=await benchmark();
    await fs.writeFile(dir+'/baseline.json',JSON.stringify(report.before));
  }
  await load(url);
  const start=await state();
  assert.ok(Math.hypot(start.position[0]-298.65,start.position[1]-.26)<.25,'plaza2025 comparison view');
  report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
  report.settings=start.settings;
  if(process.argv[2])report.after=await benchmark();
  async function overview(year){
    // Elevated comparison from a fixed camera, without changing game controls.
    const handle=await page.evaluateHandle(([from,to])=>{
      const {scene,groundAt}=window.__SOLNECHNAYA__,cam=scene.activeCamera,h=groundAt(...to);
      const look=cam.position.clone().set(to[0],h+1.6,to[1]);
      return scene.onBeforeRenderObservable.add(()=>{
        cam.position.set(from[0],h+12.6,from[1]);cam.setTarget(look);
      });
    },[pt(-13,-12),pt(4,10)]);
    await page.waitForTimeout(750);
    await page.screenshot({path:dir+'/overview-'+year+'.jpg',quality:94,style:'#hud,#toast{visibility:hidden!important}'});
    await handle.evaluate(o=>o.remove());await handle.dispose();
  }
  async function walk(name,u,v,direction,length){
    await view(u,v,direction,.19,4);
    await page.waitForTimeout(400);
    const before=await state();
    let distance=0,after=before,free=true,grounded=true;
    const t=performance.now();
    await page.keyboard.down('w');
    try{
      while(distance<length&&performance.now()-t<11000){
        await page.waitForTimeout(95);after=await state();
        free&&=after.free;grounded&&=after.grounded;
        distance=Math.hypot(...after.position.map((p,i)=>p-before.position[i]));
      }
    }finally{await page.keyboard.up('w');}
    const rise=after.y-before.y;
    report.walks.push({year:after.year,name,distance,rise,free,grounded});
    console.log(after.year,name,distance.toFixed(2),rise.toFixed(3),free,grounded);
    if(!free||!grounded||distance<length)error(name+' blocked');
    return rise;
  }
  for(const year of [2025,2005,1985]){
    if(year!==start.year)await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
    console.log('loaded',year);
    await view(-4,7.2,.73,.11,5.6);await screen('court-'+year);
    await overview(year);
    await view(17.7,-2.2,-.06,.22,6);await screen('shop-'+year);
    await view(16,12.4,-Math.PI/2,.16,4.7);await screen('west-'+year);
    await view(-8.1,-7.2,.85,.23,5.8);await screen('basin-'+year);
    await view(5,11.1,.24,.05,4.7);await screen('stage-'+year);
    await view(-4,7.2,.73,.11,5.6);await page.waitForTimeout(1300);
    const b=await state(),t=performance.now();await page.waitForTimeout(4000);
    const a=await state(),fps=(a.frames-b.frames)*1000/(performance.now()-t);
    const {drawCalls,activeMeshes,triangles,atmosphere}=a;
    report.samples.push({year,fps,drawCalls,activeMeshes,triangles,lamps:atmosphere.lamps,weather:atmosphere.weather,hour:atmosphere.hour,
      generationMs:a.generationMs,groundTimings:a.groundTimings});
    console.log(year,'fps',fps,drawCalls);
    frames[year]=await lightingFrame(page,year);
    await fs.writeFile(dir+'/lamp-map.json',JSON.stringify(frames));
    if(year===2025){
      await view(17.67,-5.7,0,.62,6);await screen('mosaic');
    }
    if(year===2005){
      assert.ok(frames[year].lights.some(([style,basis])=>style==='globe'&&basis==='bookshop-stage'));
      await page.keyboard.press('n');await page.keyboard.press('p');await page.keyboard.press('p');
      await screen('rain-night');
      const night=(await state()).atmosphere;
      assert.equal(night.hour,23);assert.equal(night.weather,'rain');
      await page.keyboard.press('n');await page.keyboard.press('p');
    }
    await view(17.5,26.1,0);await screen('underpass-'+year);
    if(year===2005){
      const h=await walk('high stage',16.65,22.295,-Math.PI/2,5.3);
      if(Math.abs(h+plan.galleryGrade.rise-plan.eras[2005].stage.height)>.08)error('stage rise '+h);
      await screen('on-stage');
    }
    const ramp=await walk('west ramp',-15,-4.65,0,10.6);
    if(Math.abs(ramp-.64)>.08)error('ramp rise '+ramp);
    const east=await walk('court to shop',9,13.7,Math.PI/2,6.6);
    if(Math.abs(east-plan.galleryGrade.rise)>.05)error('east rise '+east);
    if(year===2025){
      const bridge=await walk('round stair',2.92,26.1,Math.PI/2,8.5);
      if(bridge<3.6)error('bridge rise '+bridge);
      await screen('on-bridge');
    }
  }
  await page.close();
  assert.deepEqual(report.errors,[]);
  await renderMap(browser,dir);
  await fs.writeFile('reports/bookshop-square-browser.json',JSON.stringify(report,null,2)+'\n');
  await renderComparison(browser,dir);
}finally{
  await fs.writeFile(dir+'/results.json',JSON.stringify(report,null,2));
  await browser.close();
}

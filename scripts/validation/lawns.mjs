import {checkSiteAccess} from './site-access.mjs';
import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216/';
const dir='.local/check15/'+(process.env.QA_NAME??'after');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={heights:{},checks:[],chrome:browser.version(),viewport:{width:1440,height:900},cpu:os.cpus()[0].model,ram:os.totalmem()/2**30,errors:[],views:[]};
try{
 const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name)};
 const page=await browser.newPage({viewport:report.viewport});
 page.setDefaultTimeout(180000);
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text())});
 await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);
 const init=await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.dismissIntro();return {readyMs:Math.round(performance.now()),settings:a.state().settings,renderer:a.diagnostics().renderer}});
 Object.assign(report,init);
 // Same fixed viewpoints and camera heights between builds. Study the
 // pavement at grazing incidence as well as from normal riding height.
 const roads=[['walk',-.8,85.8,-.223],['cross',41.06,55.02,-1.738],['apron',52.39,344.07,.608],
   ['turn',118.5,-154.5,-.785],['sidewalk',10.75,22.38,1.317],['verge',42.24,-282.41,.648]];
 const buildings=[['post',235.5,319.7,-1.76,11,2.1,2.2],['residential',216.7,326,1.38,10,2.2,2.1],
   ['basement',233.6,329.6,-1.76,12,2,1.7],['north',212.2,339.35,1.91,12,2.3,1.7],
   ['tower',232,322,-1.35,38,12,18],['south',231,302,.45,23,5,3]];
 for(const year of (process.env.QA_YEARS||'2025,2005,1985').split(',').map(Number)){
   await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
   for(const [name,x,z,yaw,distance=6,height=1.35,target=0] of [...roads,...buildings]){
    const handle=await page.evaluateHandle(([x,z,yaw,distance,height,target])=>{
      const a=window.__SOLNECHNAYA__,s=a.scene;
      a.teleport([x,z]);a.setCamera(yaw,.12,4);
      const ground=a.groundAt(x,z);
      return s.onBeforeRenderObservable.add(()=>{
        const cam=s.activeCamera;
        cam.position.set(x-Math.sin(yaw)*distance,ground+height,z-Math.cos(yaw)*distance);
        cam.setTarget(cam.position.clone().set(x,ground+target,z));
      });
    },[x,z,yaw,distance,height,target]);
    await page.waitForTimeout(500);
    const start=await page.evaluate(()=>[performance.now(),window.__SOLNECHNAYA__.state().frames]);
    await page.waitForTimeout(1200);
    const sample=await page.evaluate(([t,f])=>{
      const a=window.__SOLNECHNAYA__.state();
      return {year:a.year,wallFps:+(1000*(a.frames-f)/(performance.now()-t)).toFixed(1),drawCalls:a.drawCalls,prepared:a.groundTimings.prepared,triangles:a.triangles,generationMs:Math.round(a.generationMs)};
    },start);
    assert.equal(sample.year,year);
    assert.ok(sample.wallFps>0 && sample.drawCalls>0);
    assert.equal(sample.prepared,1,'Run against a production build with prepared terrain');
    report.views.push({name,...sample});
    await page.screenshot({path:dir+'/'+year+'-'+name+'.jpg',quality:94,style:'#toast,.onboarding,header,.timeline,.map-panel,.walk-hint{visibility:hidden!important}'});
    await handle.evaluate(o=>o.remove());await handle.dispose();
    console.log(year,name,sample.wallFps);
   }
   await checkSiteAccess(page,year,report.heights,check);
 }
 for(const points of Object.values(report.heights)){
   for(const [key,p] of Object.entries(points))assert.ok(Math.abs(p.y-Object.values(report.heights)[0][key].y)<.005,key);
 }
 assert.deepEqual(report.errors,[]);
}finally{await writeFile(dir+'/results.json',JSON.stringify(report,null,2)+'\n');await browser.close();}

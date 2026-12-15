import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216/';
const dir='.local/sun/'+(process.env.QA_NAME??'qa');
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

 const houses=await page.evaluate(()=>window.__SOLNECHNAYA__.data.buildings.filter(b=>[44104622,44104623,44104608].includes(b.osmId)));
 assert.equal(houses.length,3);
 const views=[
   ['28-east',219.68,-85.8,-1.77,17,3.8,3.5],['28-west',202.23,-86.58,1.05,15,3.2,2.1],
   ['28-skyline',210,-84,-2.16,52,22,18],
   ['10-west',40.67,56.78,1.35,17,3.8,2.7],['10-east',56.25,66.22,-1.47,11,2.25,1.8],
   ['12-west',-1.47,100.34,1.44,17,3.25,2.95],['12-east',13.36,113.13,-2.14,13,2.4,1.7],
   ['12-walk',21,106,-.23,18,2.2,1.35],['14-west',-33.54,172.43,1.36,13,2.45,1.45],
   ['courts',16,97,.75,73,53,0],['drive',22,55,1.37,36,2.45,1.7],
   ['14-street',-46,168,-.22,29,2.3,1.65],['towers',17,79,1.46,88,22,18]
 ];
 for(const year of (process.env.QA_YEARS||'2025,2005,1985').split(',').map(Number)){
   await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
   const points=report.heights[year]={};
   const central=await page.evaluate(()=>{
    const a=window.__SOLNECHNAYA__,b=a.data.buildings.find(b=>b.osmId===44104629);
    const root={active:a.state().buildingIds.includes(b.id),parts:b.eraModel.value.parts.length,landings:[]};
    if(a.state().year===1985)return root;
    for(const [edge,s,d] of [[3,5.9,.95],[7,7,2.5],[4,18,2.9],[0,15,1.45]]){
     const [x,z]=b.footprint[edge],[u,v]=b.footprint[(edge+1)%b.footprint.length],len=Math.hypot(u-x,v-z);
     const p=[x+((u-x)*s+(v-z)*d)/len,z+((v-z)*s-(u-x)*d)/len];
     a.teleport(p);const st=a.state();
     root.landings.push({edge,y:+st.y.toFixed(3),free:st.free&&st.grounded,shift:+Math.hypot(st.position[0]-p[0],st.position[1]-p[1]).toFixed(2)});
    }
    return root;
   });
   points.central=central;
   check(year+' Central 28 model',central.active&&central.parts>100);
   for(const p of central.landings)check(year+' Central 28 landing '+p.edge,p.free&&p.shift<.1);
   for(const b of houses){
    const id=b.id,active=await page.evaluate(id=>window.__SOLNECHNAYA__.state().buildingIds.includes(id),id);
    check(year+' '+id+' presence',active===(year!==1985||b.osmId===44104608));
    if(!active)continue;
    const model=b.presentationPeriods?.find(p=>p.year===year)?.model??b;
    for(const [index,e] of model.entrances.value.entries()){
     const style=e.design??model.entranceDesign.value,[x,z]=e.position,[nx,nz]=e.normal;
     const lane=style.kind==='tower-stair'?.93:0;
     const probes=[['top',lane,style.depth+.41],['foot',lane,style.landingDepth+style.tread*style.steps+.7]];
     if(style.rampSide===-1)probes.push(['upper',-3,1.6],['turn',-8.55,2.2],['lower',-3,2.8]);
     for(const [where,s,d] of probes){
       const p=[x+nx*d+nz*s,z+nz*d-nx*s],key=id+'-'+index+'-'+where;
       const probe=await page.evaluate(p=>{
         const a=window.__SOLNECHNAYA__;a.teleport(p);const st=a.state();
         return {y:+st.y.toFixed(3),free:st.free,grounded:st.grounded,shift:+Math.hypot(st.position[0]-p[0],st.position[1]-p[1]).toFixed(3)};
       },p);
       points[key]=probe;
       if(!probe.free||!probe.grounded||probe.shift>=.1)console.log('blocked',year,key,probe);
       check(year+' '+key+' walkable',probe.free&&probe.grounded&&probe.shift<.1);
     }
     const h=where=>points[id+'-'+index+'-'+where].y;
     check(year+' '+id+'-'+index+' landing above path',h('top')>h('foot'));
     if(style.rampSide===-1)check(year+' '+id+' ramp',h('upper')>h('turn')&&h('turn')>h('lower'));
    }
   }
   for(const [name,x,z,yaw,distance=6,height=1.35,target=0] of views.filter(([id])=>year!==1985||/^(14|28|courts|towers)/.test(id))){
    const handle=await page.evaluateHandle(([x,z,yaw,distance,height,target])=>{
      const a=window.__SOLNECHNAYA__,s=a.scene;
      a.teleport([x-Math.sin(yaw)*(distance+3),z-Math.cos(yaw)*(distance+3)]);a.setCamera(yaw,.12,4);
      const ground=a.groundAt(x,z);
      return s.onBeforeRenderObservable.add(()=>{
        const cam=s.activeCamera;
        cam.position.set(x-Math.sin(yaw)*distance,ground+height,z-Math.cos(yaw)*distance);
        cam.setTarget(cam.position.clone().set(x,ground+target,z));
      });
    },[x,z,yaw,distance,height,target]);
    await page.waitForTimeout(500);
    const start=await page.evaluate(()=>[performance.now(),window.__SOLNECHNAYA__.state().frames]);
    await page.waitForTimeout(Number(process.env.QA_SAMPLE_MS??1200));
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


 }
 assert.deepEqual(report.errors,[]);
}finally{await writeFile(dir+'/results.json',JSON.stringify(report,null,2)+'\n');await browser.close();}

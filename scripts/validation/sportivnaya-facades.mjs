import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';

const viewport={width:1440,height:900},url=process.env.QA_URL??'http://127.0.0.1:5173';
const specs=JSON.parse(await readFile('data/overrides/sportivnaya-facade-specs.json','utf8')).buildings;
const review=JSON.parse(await readFile('data/processed/evidence/sportivnaya-facades-2026-12-10.json','utf8'));
const report={date:new Date().toISOString(),url,environment:{cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),platform:os.platform(),viewport},checks:[],errors:[],gpuErrors:[],views:[],performance:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
report.environment.chrome=browser.version();
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name)};
try{
 const page=await browser.newPage({viewport});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(/INVALID_OPERATION|empty array|WebGL.*error/i.test(m.text()))report.gpuErrors.push(m.text())});
 const started=performance.now();await page.goto(url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:240000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-started;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 let s=await state();report.settings=s.settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 check('Modern inventory and former-house exclusion retained',s.buildings===265&&!s.buildingIds.includes('history-sportivnaya-3-1-515'));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),byId=new Map(data.buildings.map(b=>[b.id,b]));
 await mkdir('reports/screenshots/sportivnaya',{recursive:true});
 for(const row of review.buildings.filter(b=>b.changed)){
  const b=byId.get(row.id),fp=b.footprint,centre=fp.reduce((c,p)=>[c[0]+p[0]/fp.length,c[1]+p[1]/fp.length],[0,0]);
  const spec=specs[b.id]??{};
  const edge=spec.gableEdge??spec.frontEdge??spec.gateEdge??spec.entryEdge??b.appearance?.value.balconyEdges?.[0]??fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1])).indexOf(Math.max(...fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1]))));
  const a=fp[edge],q=fp[(edge+1)%fp.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),area=fp.reduce((v,p,i)=>v+p[0]*fp[(i+1)%fp.length][1]-p[1]*fp[(i+1)%fp.length][0],0),n=area>0?[(q[1]-a[1])/L,-(q[0]-a[0])/L]:[-(q[1]-a[1])/L,(q[0]-a[0])/L];
  const geometry=await page.evaluate(id=>{
   const api=window.__SOLNECHNAYA__,meshes=api.scene.meshes.filter(m=>m.metadata?.buildingId===id&&m.getTotalVertices()>0),boxes=meshes.map(m=>m.getBoundingInfo().boundingBox);
   return {meshes:meshes.length,vertices:meshes.reduce((v,m)=>v+m.getTotalVertices(),0),bottom:Math.min(...boxes.map(v=>v.minimumWorld.y)),top:Math.max(...boxes.map(v=>v.maximumWorld.y)),authored:meshes.filter(m=>m.metadata.eraModel).length};
  },b.id);
  check(`${b.address}: visible nonempty shell and attributed model geometry`,geometry.meshes>0&&geometry.vertices>=20&&(!b.eraModel||geometry.authored>0));
  // Fixed source-oriented views in this disposable QA page only; the player's camera code is unchanged.
  for(const [name,side] of [['front',1],['opposite',-1]]){
   const span=Math.max(...fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1]))),d=Math.max(38,span*1.2),rise=spec.type==='panel'&&side===-1?span*1.3:Math.max(15,span*.18),eye=[centre[0]+n[0]*d*side+(q[0]-a[0])*.13,geometry.top+rise,centre[1]+n[1]*d*side+(q[1]-a[1])*.13],target=[centre[0],geometry.bottom+(geometry.top-geometry.bottom)*.45,centre[1]];
   await page.evaluate(({eye,target})=>{const api=window.__SOLNECHNAYA__,camera=api.scene.activeCamera;window.__SPORTIVNAYA_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{camera.position.set(...eye);camera.setTarget(camera.position.clone().set(...target))})},{eye,target});
   await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/sportivnaya/${b.id}-${name}.png`});
   await page.evaluate(()=>{window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__SPORTIVNAYA_VIEW__);delete window.__SPORTIVNAYA_VIEW__});
  }
  if(row.changed){
   const view=row.views.find(v=>v.year===2025&&v.edge===edge)??row.views.find(v=>v.year===2025);
   if(view){
    const scale=Math.PI*6378137/180,point=[(view.point[0]-data.meta.origin.lon)*scale*Math.cos(data.meta.origin.lat*Math.PI/180),(view.point[1]-data.meta.origin.lat)*scale];
    await page.evaluate(({point,target})=>{const api=window.__SOLNECHNAYA__;api.teleport(point);const eye=[point[0],api.groundAt(...point)+1.7,point[1]],camera=api.scene.activeCamera;window.__SPORTIVNAYA_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{camera.position.set(...eye);camera.setTarget(camera.position.clone().set(...target))})},{point,target:[(a[0]+q[0])/2,geometry.bottom+(geometry.top-geometry.bottom)*.45,(a[1]+q[1])/2]});
    await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/sportivnaya/${b.id}-street.png`});
    await page.evaluate(()=>{window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__SPORTIVNAYA_VIEW__);delete window.__SPORTIVNAYA_VIEW__});
   }
  }
  report.views.push({id:b.id,address:b.address,sourceStatus:row.status,geometry});
 }
 const moveTo=async(p,yaw=0)=>{await page.evaluate(({p,yaw})=>{const api=window.__SOLNECHNAYA__;api.teleport(p);api.setCamera(yaw,.18,7)},{p,yaw});await page.waitForTimeout(500)};
 for(const [name,start,end] of [['odd frontage',[823,652],[804,669]],['even frontage',[857,631],[837,648]],['panel courtyard',[714,618],[729,635]]]){
  await moveTo(start,Math.atan2(end[0]-start[0],end[1]-start[1]));const before=await state();
  await page.keyboard.down('w');await page.waitForTimeout(1200);const during=await state();await page.keyboard.up('w');
  check(`${name}: free grounded walking4.5m/s`,during.free&&during.grounded&&Math.abs(during.speed-4.5)<.1&&Math.hypot(during.position[0]-before.position[0],during.position[1]-before.position[1])>3);
 }
 for(const year of (process.env.QA_MODERN_ONLY?[2025]:[2025,2005,1985])){
  if((await state()).year!==year)await page.evaluate(year=>window.__SOLNECHNAYA__.setYear(year),year);
  await moveTo([833,649],-2.3);s=await state();
  check(`${year}: presence and existing free walking retained`,s.free&&s.grounded&&s.buildingIds.includes('osm-way-44104661')&&s.buildingIds.includes('osm-way-44104681')===(year===2025)&&s.buildingIds.includes('history-sportivnaya-3-1-515')===(year!==2025)&&s.buildingIds.includes('history-sportivnaya-5-1-515')===(year!==2025));
  if(year===2005){
   for(const id of ['history-sportivnaya-3-1-515','history-sportivnaya-5-1-515']){
    const b=byId.get(id),c=b.footprint.reduce((v,p)=>[v[0]+p[0]/b.footprint.length,v[1]+p[1]/b.footprint.length],[0,0]);
    const bounds=await page.evaluate(id=>{const ms=window.__SOLNECHNAYA__.scene.meshes.filter(m=>m.metadata?.buildingId===id&&m.getTotalVertices()>0);return {count:ms.length,top:Math.max(...ms.map(m=>m.getBoundingInfo().boundingBox.maximumWorld.y))}},id);
    check(`${id}: historic panel shell retained`,bounds.count>0);
    await page.evaluate(({c,top})=>{const api=window.__SOLNECHNAYA__,cam=api.scene.activeCamera;window.__SPORTIVNAYA_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{cam.position.set(c[0]-40,top+20,c[1]+25);cam.setTarget(cam.position.clone().set(c[0],top-6,c[1]))})},{c,top:bounds.top});
    await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/sportivnaya/${id}-2005.png`});await page.evaluate(()=>window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__SPORTIVNAYA_VIEW__));
   }
  }
  await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(4000);s=await state();
  report.performance.push({year,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,meshes:s.meshes,materials:s.materials,textures:s.textures,buildings:s.buildings,trees:s.trees});
 }
 check('No runtime or WebGL buffer errors',!report.errors.length&&!report.gpuErrors.length);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1}
finally{await writeFile(process.env.QA_OUTPUT??'reports/sportivnaya-facades-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close()}

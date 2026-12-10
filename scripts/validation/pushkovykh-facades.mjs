import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';

const viewport={width:1440,height:900},url=process.env.QA_URL??'http://127.0.0.1:5173';
const specs=JSON.parse(await readFile('data/overrides/pushkovykh-facade-specs.json','utf8')).buildings;
const review=JSON.parse(await readFile('data/processed/evidence/pushkovykh-facades-2026-12-10.json','utf8'));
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
 check('Modern inventory includes separate8 and every previous contemporary building',s.buildings===265&&s.buildingIds.includes('manual-pushkovykh-8'));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),byId=new Map(data.buildings.map(b=>[b.id,b]));
 await mkdir('reports/screenshots/pushkovykh',{recursive:true});
 for(const row of review.buildings){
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
   const span=Math.max(...fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1]))),d=Math.max(28,span*.7),eye=[centre[0]+n[0]*d*side+(q[0]-a[0])*.13,geometry.top+Math.max(15,span*.18),centre[1]+n[1]*d*side+(q[1]-a[1])*.13],target=[centre[0],geometry.bottom+(geometry.top-geometry.bottom)*.45,centre[1]];
   await page.evaluate(({eye,target})=>{const api=window.__SOLNECHNAYA__,camera=api.scene.activeCamera;window.__PUSHKOV_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{camera.position.set(...eye);camera.setTarget(camera.position.clone().set(...target))})},{eye,target});
   await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/pushkovykh/${b.id}-${name}.png`});
   await page.evaluate(()=>{window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__PUSHKOV_VIEW__);delete window.__PUSHKOV_VIEW__});
  }
  if(row.changed){
   const view=row.views.find(v=>v.year===2025&&v.edge===edge)??row.views.find(v=>v.year===2025);
   if(view){
    const scale=Math.PI*6378137/180,point=[(view.point[0]-data.meta.origin.lon)*scale*Math.cos(data.meta.origin.lat*Math.PI/180),(view.point[1]-data.meta.origin.lat)*scale];
    await page.evaluate(({point,target})=>{const api=window.__SOLNECHNAYA__;api.teleport(point);const eye=[point[0],api.groundAt(...point)+1.7,point[1]],camera=api.scene.activeCamera;window.__PUSHKOV_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{camera.position.set(...eye);camera.setTarget(camera.position.clone().set(...target))})},{point,target:[(a[0]+q[0])/2,geometry.bottom+(geometry.top-geometry.bottom)*.45,(a[1]+q[1])/2]});
    await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/pushkovykh/${b.id}-street.png`});
    await page.evaluate(()=>{window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__PUSHKOV_VIEW__);delete window.__PUSHKOV_VIEW__});
   }
  }
  report.views.push({id:b.id,address:b.address,sourceStatus:row.status,geometry});
 }
 const moveTo=async(p,yaw=0)=>{await page.evaluate(({p,yaw})=>{const api=window.__SOLNECHNAYA__;api.teleport(p);api.setCamera(yaw,.18,7)},{p,yaw});await page.waitForTimeout(500)};
 for(const [name,start,end] of [['odd frontage',[1087.8,879.9],[1056.4,907.7]],['even frontage',[1000,960],[980,980]],['garage frontage',[820,1040],[850,1038]]]){
  await moveTo(start,Math.atan2(end[0]-start[0],end[1]-start[1]));const before=await state();
  await page.keyboard.down('w');await page.waitForTimeout(1200);const during=await state();await page.keyboard.up('w');
  check(`${name}: walking remains free, grounded and reaches4.5m/s`,during.free&&during.grounded&&Math.abs(during.speed-4.5)<.1&&Math.hypot(during.position[0]-before.position[0],during.position[1]-before.position[1])>3);
 }
 const gap=[969.731,1016.998];await moveTo(gap);s=await state();check('Separate6/8 gap has no overlapping house collider',s.free&&s.grounded&&Math.hypot(s.position[0]-gap[0],s.position[1]-gap[1])<.2);
 for(const year of (process.env.QA_MODERN_ONLY?[2025]:[2025,2005,1985])){
  if((await state()).year!==year)await page.evaluate(year=>window.__SOLNECHNAYA__.setYear(year),year);
  await moveTo([1056.4,907.7],-2.45);s=await state();
  check(`${year}: presence and existing free walking retained`,s.free&&s.grounded&&s.buildingIds.includes('osm-way-137989346')&&s.buildingIds.includes('osm-way-1067985353')===(year===2025)&&s.buildingIds.includes('manual-pushkovykh-8')===(year===2025));
  await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(4000);s=await state();
  report.performance.push({year,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,meshes:s.meshes,materials:s.materials,textures:s.textures,buildings:s.buildings,trees:s.trees});
 }
 check('No runtime or WebGL buffer errors',!report.errors.length&&!report.gpuErrors.length);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1}
finally{await writeFile(process.env.QA_OUTPUT??'reports/pushkovykh-facades-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close()}

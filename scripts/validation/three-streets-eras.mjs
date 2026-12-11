import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const review=JSON.parse(await readFile('data/processed/evidence/three-streets-era-review-2026-12-10.json','utf8'));
const specs=JSON.parse(await readFile('data/overrides/three-streets-era-specs.json','utf8'));
const viewport={width:1440,height:900},url=process.env.QA_URL??'http://127.0.0.1:4183';
const report={date:new Date().toISOString(),url,environment:{cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),platform:os.platform(),viewport},checks:[],errors:[],gpuErrors:[],views:[],performance:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});report.environment.chrome=browser.version();
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name)};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(/INVALID_OPERATION|empty array|WebGL.*error/i.test(m.text()))report.gpuErrors.push(m.text())});
 const started=performance.now();await page.goto(url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:240000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-started;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),byId=new Map(data.buildings.map(b=>[b.id,b]));
 let s=await state();report.settings=s.settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);console.log('READY '+report.readyMs);
 await page.waitForTimeout(1000);
 report.avatar=await page.evaluate(()=>{
  const api=window.__SOLNECHNAYA__,root=api.scene.getTransformNodeByName('civilian-player'),model=api.scene.getTransformNodeByName('civilian-model');let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],vertices=0;
  for(const mesh of model.getChildMeshes()){
   const positions=mesh.getPositionData(true,true);if(!positions)continue;const m=mesh.computeWorldMatrix(true).asArray();
   for(let i=0;i<positions.length;i+=3){const [x,y,z]=positions.slice(i,i+3),p=[x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14]];for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j])}vertices++}
  }
  return {method:'Skinned/morphed mesh vertices transformed by actual world matrices in idle, not stale mesh bounding boxes.',vertices,height:max[1]-min[1],footOffset:min[1]-root.position.y,modelScale:model.scaling.asArray(),min,max,root:root.position.asArray(),cameraFovDegrees:api.scene.activeCamera.fov*180/Math.PI};
 });
 check('Actual skinned idle avatar is approximately1.75m and feet meet the ground',Math.abs(report.avatar.height-1.75)<.07&&Math.abs(report.avatar.footOffset)<.045);check('Vertical camera FOV remains60degrees',Math.abs(report.avatar.cameraFovDegrees-60)<.01);
 report.vehicleGeometry=await page.evaluate(()=>window.__SOLNECHNAYA__.scene.meshes.filter(m=>m.name.startsWith('vehicle-')&&m.getTotalVertices()).map(mesh=>{const p=mesh.getPositionData(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++) {const j=i%3;min[j]=Math.min(min[j],p[i]);max[j]=Math.max(max[j],p[i])}return {name:mesh.name,size:max.map((v,i)=>v-min[i])}}));
 check('Vehicle source geometry uses metre-sized cars',report.vehicleGeometry.length>0&&report.vehicleGeometry.every(v=>v.size[0]>1.4&&v.size[0]<2.2&&v.size[1]>1.2&&v.size[1]<2.2&&v.size[2]>3.6&&v.size[2]<5.4));
 await mkdir('reports/screenshots/three-streets',{recursive:true});
 const geometry=id=>page.evaluate(id=>{const api=window.__SOLNECHNAYA__,meshes=api.scene.meshes.filter(m=>m.metadata?.buildingId===id&&m.getTotalVertices()>0),boxes=meshes.map(m=>m.getBoundingInfo().boundingBox);return {meshes:meshes.length,vertices:meshes.reduce((v,m)=>v+m.getTotalVertices(),0),bottom:Math.min(...boxes.map(v=>v.minimumWorld.y)),top:Math.max(...boxes.map(v=>v.maximumWorld.y)),authored:meshes.filter(m=>m.metadata.eraModel).map(m=>m.metadata.eraModel),materials:meshes.filter(m=>m.metadata.eraModel).map(m=>({name:m.material?.name,color:m.material?.diffuseColor?.asArray()}))}},id);
 const shot=async(name,eye,target)=>{await page.evaluate(({eye,target})=>{const api=window.__SOLNECHNAYA__,cam=api.scene.activeCamera;window.__THREE_STREETS_VIEW__=api.scene.onBeforeRenderObservable.add(()=>{cam.position.set(...eye);cam.setTarget(cam.position.clone().set(...target))})},{eye,target});await page.waitForTimeout(350);await page.screenshot({path:`reports/screenshots/three-streets/${name}.png`});await page.evaluate(()=>window.__SOLNECHNAYA__.scene.onBeforeRenderObservable.remove(window.__THREE_STREETS_VIEW__))};
 for(const year of (process.env.QA_MODERN_ONLY?[2025]:[2025,2005,1985])){
  if((await state()).year!==year)await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);s=await state();check(`${year}: dated inventory ${year===2025?265:year===2005?229:67}`,s.buildings===(year===2025?265:year===2005?229:67));
  check(`${year}: replacement3/5 and school completion dates retained`,s.buildingIds.includes('osm-way-44104681')===(year===2025)&&s.buildingIds.includes('history-sportivnaya-3-1-515')===(year!==2025)&&s.buildingIds.includes('osm-way-138973020')===(year===2025));
  check(`${year}: separate8 and9Б presence proxies respected`,s.buildingIds.includes('manual-pushkovykh-8')===(year!==1985)&&s.buildingIds.includes('osm-way-426138916')===(year!==1985));
  for(const row of review.buildings.filter(row=>!process.env.QA_CHANGED_ONLY||row.modernChanged||row.period2005Changed||row.id==='osm-way-144315524')){
   if(!s.buildingIds.includes(row.id))continue;const b=byId.get(row.id),g=await geometry(b.id),period=b.presentationPeriods?.find(p=>p.year===year);
   check(`${year} ${b.address}: nonempty attributed geometry`,g.meshes>0&&g.vertices>10);
   const roof=await page.evaluate(id=>{const scene=window.__SOLNECHNAYA__.scene,m=scene.getMeshByName('pitched-roof-'+id);if(!m)return null;return {vertices:m.getTotalVertices(),normalY:m.getVerticesData('normal').filter((_,i)=>i%3===1),backFaceCulling:m.material.backFaceCulling}},b.id);if(roof)check(`${year} ${b.address}: single-sided pitched roof faces the sky`,roof.vertices>0&&roof.normalY.every(y=>y>0));
   if(period?.model.eraModel)check(`${year} ${b.address}: old model reaches rendered scene`,g.authored.some(k=>k.endsWith('-proxy2005')));
   if(year===2025||period){
    const fp=b.footprint,centre=fp.reduce((c,p)=>[c[0]+p[0]/fp.length,c[1]+p[1]/fp.length],[0,0]),edge=specs.modern[b.id]?.front??fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1])).indexOf(Math.max(...fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1])))),a=fp[edge],q=fp[(edge+1)%fp.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),area=fp.reduce((v,p,i)=>v+p[0]*fp[(i+1)%fp.length][1]-p[1]*fp[(i+1)%fp.length][0],0),n=area>0?[(q[1]-a[1])/L,-(q[0]-a[0])/L]:[-(q[1]-a[1])/L,(q[0]-a[0])/L],span=Math.max(...fp.map((a,i)=>Math.hypot(a[0]-fp[(i+1)%fp.length][0],a[1]-fp[(i+1)%fp.length][1]))),d=Math.max(32,span*.85);
    for(const side of (specs.modern[b.id]?[1,-1]:[1]))await shot(`${b.id}-${year}-${side===1?'front':'opposite'}`,[centre[0]+n[0]*d*side+(q[0]-a[0])*.13,g.top+Math.max(7,span*.13),centre[1]+n[1]*d*side+(q[1]-a[1])*.13],[centre[0],g.bottom+(g.top-g.bottom)*.45,centre[1]]);
    if(specs.modern[b.id]){
     const v=row.views.find(v=>v.era===year&&v.edge===edge)??row.views.find(v=>v.era===year),r=Math.PI*6378137/180;
     if(v){const p=[(v.point[0]-data.meta.origin.lon)*r*Math.cos(data.meta.origin.lat*Math.PI/180),(v.point[1]-data.meta.origin.lat)*r],base=await page.evaluate(p=>window.__SOLNECHNAYA__.groundAt(...p),p);await shot(`${b.id}-${year}-human-eye`,[p[0],base+1.65,p[1]],[(a[0]+q[0])/2,g.bottom+(g.top-g.bottom)*.45,(a[1]+q[1])/2]);}
    }
    report.views.push({year,id:b.id,address:b.address,geometry:g});
   }
  }
  await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.teleport([608,503]);a.setCamera(-2.2,.18,4.8)});await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(4000);s=await state();report.performance.push({year,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles,meshes:s.meshes,materials:s.materials,textures:s.textures,buildings:s.buildings,trees:s.trees});
 }
 if(!process.env.QA_MODERN_ONLY)await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 for(const [name,start,end] of [['Yubileynaya',[608,503],[589,520]],['Sportivnaya',[823,652],[804,669]],['Pushkovykh',[1000,960],[980,980]]]){
  await page.evaluate(({start,end})=>{const a=window.__SOLNECHNAYA__;a.teleport(start);a.setCamera(Math.atan2(end[0]-start[0],end[1]-start[1]),.18,4.8)},{start,end});await page.waitForTimeout(350);const before=await state();await page.keyboard.down('w');await page.waitForTimeout(1300);const moving=await state();await page.keyboard.up('w');await page.waitForTimeout(500);await page.screenshot({path:`reports/screenshots/three-streets/${name}-player-scale.png`});check(`${name}: free grounded walking4.5m/s`,moving.free&&moving.grounded&&Math.abs(moving.speed-4.5)<.1&&Math.hypot(moving.position[0]-before.position[0],moving.position[1]-before.position[1])>3);
 }
 await page.evaluate(p=>{const a=window.__SOLNECHNAYA__;a.teleport(p);a.setCamera(0,.18,4.8)},data.meta.spawn);await page.keyboard.down('Shift');await page.keyboard.down('w');await page.waitForTimeout(1200);s=await state();await page.keyboard.up('w');await page.keyboard.up('Shift');check('Requested running7m/s and animation preserved',Math.abs(s.speed-7)<.1&&s.animation.state==='run');
 await page.waitForTimeout(600);await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.teleport([833,649]);a.setCamera(-.8,.18,4.8)});await page.keyboard.press('x');await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>20.8,null,{timeout:10000});s=await state();report.bicycleState=s;await page.keyboard.up('w');check('Requested bicycle21m/s preserved',s.riding&&Math.abs(s.speed-21)<.2);await page.keyboard.press('x');
 check('No runtime or WebGL buffer errors',!report.errors.length&&!report.gpuErrors.length);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1}
finally{await writeFile(process.env.QA_OUTPUT??'reports/three-streets-eras-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close()}

import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
const base=process.env.QA_URL??'http://127.0.0.1:4173';
const report={date:new Date().toISOString(),environment:{cpu:os.cpus()[0].model,memoryGiB:os.totalmem()/1024**3,viewport:{width:1440,height:900}},checks:[],eras:[],samples:[],errors:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true});report.environment.chrome=browser.version();
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:report.environment.viewport});page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 const start=performance.now();await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:120000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-start;
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());report.settings=(await state()).settings;report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 const audit=JSON.parse(await readFile('data/processed/historical/building-presence-audit.json','utf8'));let shape;
 await mkdir('reports/screenshots/era-review-game',{recursive:true});
 for(const [year,count] of [[2005,45],[2025,152],[1985,33]]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);let s=await state();
  check(year+' preserves dated inventory',s.buildings===count&&s.buildingModelYear===2025);
  const rows=audit.rows.filter(r=>r.year===year),ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check(year+' withholds every unsupported or later building',rows.filter(r=>r.stage==='absent').every(r=>!s.buildingIds.includes(r.id)&&!ids.includes(r.id)));
  if(year===2025)check('All eight corrected street conifers are rendered on the lawn',Array.from({length:8},(_,i)=>'observed-6-street-spruce-'+i).every(id=>ids.includes(id)));
  if(year===2005)check('Four explicitly inferred2010 conifer anchors appear only in the2005 proxy',Array.from({length:4},(_,i)=>'era-2010-proxy-sol6-'+i).every(id=>ids.includes(id)));
  const lawnsClear=await page.evaluate(y=>{
   const api=window.__SOLNECHNAYA__,lawns=api.data.land.filter(l=>l.kind==='grass'&&l.periods?.some(p=>p.year===y&&['verified','inferred'].includes(p.confidence)&&p.evidence.length));
   const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
   return api.colliders().filter(c=>c.id.startsWith('tree-')).every(c=>{const p=[c.polygon[0][0]+.15,c.polygon[0][1]+.15];return !lawns.some(l=>inside(p,l.points)&&!(l.holes??[]).some(h=>inside(p,h)));});
  },year);check(year+' random forest trunks leave dated lawns open',lawnsClear);
  check(year+' retains all shared imported models',s.buildingModels.filter(b=>b.floors===12).length===11&&s.buildingModels.filter(b=>b.floors===5).length===2);
  const shell=await page.evaluate(()=>window.__SOLNECHNAYA__.buildingPresentation('osm-way-116967651'));
  shape??=shell.shapeHash;check(year+' uses identical Sol6 shell vertices across material changes',shell.shapeHash===shape&&shell.meshes>0);
  check(year+' actual material follows dated finish or modern fallback',shell.materials.some(m=>m.includes(year===2005?'#c8c3ad':'#e0e3db')));
  report.eras.push({year,buildings:s.buildings,trees:s.trees,cache:s.buildingGeometryCache,shell,generationMs:s.generationMs,triangles:s.triangles,meshes:s.meshes,materials:s.materials,textures:s.textures});
  for(const [name,position,yaw,pitch] of [['south-walk',[2,-100],1.3,-.08],['north-walk',[-53,175],1.1,-.08],['plaza',[281,48],1.3,-.1]]){
   await page.evaluate(({position,yaw,pitch})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,6);},{position,yaw,pitch});
   await page.waitForTimeout(1800);const before=await state(),time=performance.now();await page.waitForTimeout(3000);s=await state();
   check(year+' '+name+' remains playable and grounded',s.free&&s.grounded);
   report.samples.push({year,name,position:s.position,wallFps:(s.frames-before.frames)/((performance.now()-time)/1000),generationMs:s.generationMs,triangles:s.triangles});
   await page.screenshot({path:`reports/screenshots/era-review-game/${year}-${name}.png`});
  }
  if(year===2005){await page.evaluate(()=>window.__SOLNECHNAYA__.inspect('osm-way-116967651'));await page.locator('details.place-sources').evaluate(e=>e.open=true);const text=await page.locator('#building-info').innerText();check('Inspector distinguishes2010 source from2005 reconstruction',text.includes('2010')&&text.includes('2005'));await page.locator('#inspector-close').click();}
 }
 const cycles=[];for(const year of [2005,2025,2005,2025]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);const s=await state();cycles.push({year,cache:s.buildingGeometryCache,meshes:s.meshes,materials:s.materials,textures:s.textures});}
 report.resourceCycles=cycles;
 check('Cache reuses prior era vertex data',cycles[3].cache.hits>cycles[0].cache.hits&&cycles[3].cache.misses===cycles[1].cache.misses);
 check('Cache stays within its memory budget',cycles.every(c=>c.cache.estimatedArrayBytes<=c.cache.limitBytes));
 check('Repeated eras keep scene resources stable',cycles[0].meshes===cycles[2].meshes&&cycles[0].materials===cycles[2].materials&&cycles[0].textures===cycles[2].textures&&cycles[1].meshes===cycles[3].meshes&&cycles[1].materials===cycles[3].materials&&cycles[1].textures===cycles[3].textures);
 check('No runtime or shader errors',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);throw error;}
finally{await writeFile('reports/era-surfaces-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close();console.log(JSON.stringify({success:report.success,checks:report.checks.length,failure:report.failure}));}

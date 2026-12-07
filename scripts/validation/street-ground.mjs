import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';

const url=process.env.QA_URL??'http://127.0.0.1:4173',viewport={width:1440,height:900};
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},checks:[],samples:[],errors:[],success:false};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));
 const started=performance.now();await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:180000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=Math.round(performance.now()-started);
 report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics());
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),paths=data.environment.paths.filter(r=>r.id.startsWith('street-review-'));
 check('Four reviewed through-paths retain identical alignments in every era',paths.length===4&&paths.every(r=>[1985,2005,2025].every(y=>r.periods.some(p=>p.year===y&&p.evidence.includes('owner-tower-path-continuity-2026')&&!p.points))));
 await mkdir('reports/screenshots/street-ground',{recursive:true});
 const counts={1985:[33,76,8],2005:[45,355,38],2025:[152,402,118]},resources=new Map();
 const views=[['sol14',[-49,173],1.3],['sol6-garden',[37,-95],-1.6],['sol10-east',[67,47],-.23],['sol12-east',[25.5,92],-.2],['october2-parking',[-60,289],1.8]];
 for(const year of [2025,1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);let s=await state();
  check(`${year}: dated buildings, roads and imported vehicle count`,s.buildings===counts[year][0]&&s.coverage.roads===counts[year][1]&&s.fleet.vehicles===counts[year][2]&&s.fleet.source==='CC0 imported templates');
  const vehicles=await page.evaluate(()=>window.__SOLNECHNAYA__.vehicles());
  check(`${year}: imported cars have actual colliders`,await page.evaluate(v=>{const ids=new Set(window.__SOLNECHNAYA__.colliders().map(c=>c.id));return v.every(c=>ids.has(c.id));},vehicles));
  check(`${year}: parking and fleet respect era`,year===2025?vehicles.filter(c=>c.parking==='parking-october-2').length>=8:vehicles.every(c=>!c.parking)&&(year!==1985||vehicles.every(c=>c.model==='vaz-classic')));
  if(year===1985)check('1985: no later Solnechnaya10/12 towers beside conventional paths',!s.buildingIds.includes('osm-way-44104622')&&!s.buildingIds.includes('osm-way-44104623'));
  resources.set(year,[s.meshes,s.materials,s.textures]);
  if(year===2025){
   // Cross-section of the actual drive at Solnechnaya14. Symmetric samples
   // cancel the local slope; the rendering and player use this same surface.
   report.sol14Profile=await page.evaluate(()=>{const api=window.__SOLNECHNAYA__,a=[-55.568,219.511],b=[-38.6,132.259],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    const average=d=>(api.groundAt(x-dz/L*d,z+dx/L*d)+api.groundAt(x+dz/L*d,z-dx/L*d))/2;
    return {road:api.groundAt(x,z),curb:average(2.09),soil:average(3)};});
   const h=report.sol14Profile;check('Solnechnaya14: soil near curb top, both above the drive',h.curb-h.road>.08&&h.soil-h.road>.06&&Math.abs(h.curb-h.soil)<.08);
  }
  // Follow the centre of each new path. This exercises the real player and
  // final vegetation/car colliders rather than only testing the source lines.
  for(const path of paths){const [a,b]=path.points,point=[a[0]*.5+b[0]*.5,a[1]*.5+b[1]*.5],yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
   await page.evaluate(({point,yaw})=>{window.__SOLNECHNAYA__.teleport(point);window.__SOLNECHNAYA__.setCamera(yaw,.1,4.8);},{point,yaw});
   const before=await state();await page.keyboard.down('w');await page.waitForTimeout(900);await page.keyboard.up('w');const after=await state();
   check(`${year}: ${path.id} stays walkable`,before.free&&after.free&&after.grounded&&Math.hypot(after.position[0]-before.position[0],after.position[1]-before.position[1])>.5);
   await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed<.01,null,{timeout:10000});
  }
  for(const [name,point,yaw] of views.filter((_,i)=>year===2025||i===2||i===3)){
   await page.evaluate(({point,yaw})=>{window.__SOLNECHNAYA__.teleport(point);window.__SOLNECHNAYA__.setCamera(yaw,-.08,6);},{point,yaw});await page.waitForTimeout(1800);
   const before=await state(),t=performance.now();await page.waitForTimeout(3000);s=await state();
   report.samples.push({year,view:name,wallFps:+((s.frames-before.frames)/((performance.now()-t)/1000)).toFixed(1),generationMs:Math.round(s.generationMs),groundTimings:s.groundTimings,drawCalls:s.drawCalls,triangles:Math.round(s.triangles),trees:s.trees,meshes:s.meshes,settings:s.settings});
   await page.screenshot({path:`reports/screenshots/street-ground/${year}-${name}.png`});
  }
 }
 report.repeatedResources=[];
 for(const year of [2025,1985,2005]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);const s=await state(),actual=[s.meshes,s.materials,s.textures],expected=resources.get(year);report.repeatedResources.push({year,expected,actual});check(`${year}: repeated generation keeps resources stable`,JSON.stringify(actual)===JSON.stringify(expected));}
 await page.locator('#help-toggle').click();const help=await page.locator('#help-dialog').textContent();check('In-game help credits both vehicle authors',help.includes('Kenney')&&help.includes('MadMedicSoft'));await page.locator('#help-dialog [data-close]').click();
 check('No runtime exceptions',report.errors.length===0);
 await page.close();
 const fallback=await browser.newPage({viewport});fallback.on('pageerror',e=>report.errors.push(e.message));await fallback.route('**/assets/vehicles/models.json',r=>r.fulfill({status:404,body:''}));await fallback.goto(url);
 await fallback.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:180000});const fs=await fallback.evaluate(()=>window.__SOLNECHNAYA__.state());
 check('Optional vehicle library failure keeps a playable grounded fallback',fs.free&&fs.grounded&&fs.fleet.source==='procedural fallback');
 check('Fallback has no runtime exceptions',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/street-ground-browser.json',JSON.stringify(report,null,2)+'\n');}

import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import os from 'node:os';

const base=process.env.QA_URL??'http://127.0.0.1:4173';
let server,browser;
const results={date:new Date().toISOString(),url:base,viewport:{width:1440,height:900},browser:'Chrome headless, installed channel',checks:[],errors:[],samples:[],switches:[]};
const output='reports/screenshots';
await fs.mkdir(output,{recursive:true});
const check=(name,value=true)=>{assert.ok(value,name);results.checks.push(name);console.log('PASS '+name);};
try {
  if(!process.env.QA_URL){
    await fs.access('dist/index.html');
    server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'pipe'});
    server.stderr.on('data',chunk=>process.stderr.write(chunk));
    for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  }
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  results.environment={platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model,memoryGiB:Math.round(os.totalmem()/1024**3),chrome:browser.version()};
  const page=await browser.newPage({viewport:results.viewport});
  page.on('pageerror',e=>results.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')results.errors.push(m.text().slice(0,500));});
  const started=performance.now();
  await page.goto(base,{waitUntil:'load'});
  await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:Number(process.env.QA_READY_TIMEOUT??45000)});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
  results.initialReadyMs=performance.now()-started;
  const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
  const teleport=p=>page.evaluate(p=>window.__SOLNECHNAYA__.teleport(p),p);
  const camera=(yaw,pitch=.18,distance=4.8)=>page.evaluate(({yaw,pitch,distance})=>window.__SOLNECHNAYA__.setCamera(yaw,pitch,distance),{yaw,pitch,distance});
  const year=y=>page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),y);
  const screen=name=>page.screenshot({path:output+'/'+name+'.png'});
  const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),spawnPoint=data.meta.spawn;
  let s=await state();
  check('Default visit generates 2025 without an initial era switch',s.year===2025&&s.switches===0);
  check('Complete skinned human loaded',s.character.skeletons===1&&s.character.bones>=20&&s.character.skinnedMeshes>=1);
  check('Character begins grounded on open terrain',s.grounded&&s.free);
  await page.waitForTimeout(2500);
  results.diagnostics=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics());
  results.samples.push({name:'2025 initial',...await state()});
  await screen('character-idle');
  await page.keyboard.down('w');await page.waitForTimeout(1500);s=await state();
  check('Walking speed reaches 4.5 m/s',s.speed>4.35&&s.speed<4.65);
  check('Walk skeletal animation plays',s.animation.state==='walk'&&s.animation.weights.walk>.85&&s.animation.walkFrame>0);
  check('Camera heading remains independent during walking',Math.abs(s.camera.yaw-data.meta.heading)<.001);
  await screen('character-walking');await page.keyboard.up('w');
  // Simulation time is capped on slow frames. Observe the actual stop instead
  // of assuming450 wall milliseconds contain enough animation updates.
  await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().animation.state==='idle',null,{timeout:10000});
  check('Deceleration returns to idle',(await state()).animation.state==='idle');
  await page.keyboard.down('Shift');await page.keyboard.down('w');await page.waitForTimeout(1300);s=await state();
  check('Running reaches 7 m/s with run animation',s.speed>6.8&&s.speed<7.2&&s.animation.state==='run'&&s.animation.weights.run>.85);
  const runFrame=s.animation.runFrame;await page.waitForTimeout(300);s=await state();check('Run skeleton advances through its authored clip',Math.abs(s.animation.runFrame-runFrame)>.1);
  await screen('character-running');await page.keyboard.up('w');await page.keyboard.up('Shift');await page.waitForTimeout(350);
  await page.keyboard.down('w');await page.keyboard.down('d');
  // Like the stationary A probe below, observe simulated turning rather than
  // equating wall time with capped simulation time on a loaded integrated GPU.
  await page.waitForFunction(yaw=>window.__SOLNECHNAYA__.state().camera.yaw>yaw+.9,data.meta.heading,{timeout:5000});s=await state();
  check('Forward movement with D stays at walking speed',s.speed>4.35&&s.speed<4.65);
  check('D turns player and camera together, preserving rear view',Math.abs(s.heading-s.camera.yaw)<.001&&s.camera.yaw>data.meta.heading+.9);
  await page.keyboard.up('w');await page.keyboard.up('d');await page.waitForTimeout(400);
  await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed<.01,null,{timeout:5000});
  const stationary=await state();await page.keyboard.down('a');
  // Simulation time is capped per frame. Wait for the turn itself on loaded
  // integrated GPUs instead of assuming 700 wall milliseconds equal 700ms.
  await page.waitForFunction(yaw=>window.__SOLNECHNAYA__.state().camera.yaw<yaw-1,stationary.camera.yaw,{timeout:5000});
  await page.keyboard.up('a');s=await state();
  check('A turns on the spot with the camera behind the character',Math.hypot(s.position[0]-stationary.position[0],s.position[1]-stationary.position[1])<.03&&s.camera.yaw<stationary.camera.yaw-.9&&Math.abs(s.heading-s.camera.yaw)<.001);
  await page.locator('#help-toggle').click();await page.locator('#run-toggle').click();await page.locator('#help-dialog [data-close]').click();await page.keyboard.down('w');await page.waitForTimeout(800);s=await state();
  check('Run toggle in controls works without holding Shift',s.runToggled&&s.speed>6.8);await page.keyboard.up('w');await page.locator('#help-toggle').click();await page.locator('#run-toggle').click();await page.locator('#help-dialog [data-close]').click();await page.waitForTimeout(400);
  await camera(data.meta.heading);
  const heading=(await state()).heading;
  await page.mouse.move(750,350);await page.mouse.down();await page.mouse.move(950,390,{steps:10});await page.mouse.up();await page.waitForTimeout(200);s=await state();
  check('Mouse orbit changes camera without turning the idle player',Math.abs(s.camera.yaw-data.meta.heading)>.3&&Math.abs(s.heading-heading)<.01);
  await page.mouse.wheel(0,-100);await page.waitForTimeout(200);check('Mouse wheel adjusts orbit distance',(await state()).camera.desired<4.8);
  // Probe an exterior facade using actual footprint geometry.
  const house=data.buildings.find(b=>b.id==='osm-way-44104617'),poly=house.footprint;
  const centroid=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);
  const a=poly[0],b=poly[1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);let normal=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
  const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];if((mid[0]-centroid[0])*normal[0]+(mid[1]-centroid[1])*normal[1]<0)normal=normal.map(x=>-x);
  const outside=[mid[0]+normal[0]*1.2,mid[1]+normal[1]*1.2];
  await teleport(outside);await camera(Math.atan2(normal[0],normal[1]),.15,6);s=await state();
  check('Camera retracts before entering a building',s.camera.obstruction!==null&&s.camera.actual<2);
  await camera(Math.atan2(-normal[0],-normal[1]),.15,4.8);await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w');s=await state();
  check('Character stops at a real building footprint',s.free&&s.speed<.1&&s.grounded);await screen('near-building-entrance');
  const edges=poly.map((p,i)=>({a:p,b:poly[(i+1)%poly.length]})).sort((a,b)=>Math.hypot(b.a[0]-b.b[0],b.a[1]-b.b[1])-Math.hypot(a.a[0]-a.b[0],a.a[1]-a.b[1]));
  const entrance=edges[0],eLen=Math.hypot(entrance.b[0]-entrance.a[0],entrance.b[1]-entrance.a[1]),eMid=[(entrance.a[0]+entrance.b[0])/2,(entrance.a[1]+entrance.b[1])/2];
  let en=[-(entrance.b[1]-entrance.a[1])/eLen,(entrance.b[0]-entrance.a[0])/eLen];if((eMid[0]-centroid[0])*en[0]+(eMid[1]-centroid[1])*en[1]<0)en=en.map(x=>-x);
  await teleport([eMid[0]+en[0]*4,eMid[1]+en[1]*4]);await camera(Math.atan2(-en[0],-en[1]),.32,6);await page.waitForTimeout(400);await screen('building-entrance');
  await teleport([centroid[0]+en[0]*24,centroid[1]+en[1]*24]);await camera(Math.atan2(-en[0],-en[1])+.55,.2,5.5);await page.waitForTimeout(400);await screen('residential-courtyard');
  await teleport(spawnPoint);await camera(data.meta.heading,.18,4.8);check('Camera distance restores after obstruction',(await state()).camera.actual>4.7);
  // Compare historical views at precisely the same position and camera angle.
  const counts=[];
  for(const y of [1985,2005,2025]) {
    await year(y);await page.waitForTimeout(1800);s=await state();counts.push(s.buildings);
    check('Location and camera preserved in '+y,Math.hypot(s.position[0]-spawnPoint[0],s.position[1]-spawnPoint[1])<.001&&Math.abs(s.camera.yaw-data.meta.heading)<.001&&Math.abs(s.camera.desired-4.8)<.001);
    const started=performance.now(),frames=s.frames;
    await page.waitForTimeout(4000);s=await state();
    const wallFps=(s.frames-frames)/((performance.now()-started)/1000);
    await screen(String(y));results.samples.push({name:String(y),...s,wallFps});
  }
  check('Historical inventories differ in real geometry',counts[0]<counts[1]&&counts[1]<counts[2]);
  const landscape=[];for(const y of [1985,2005,2025]){await year(y);landscape.push((await state()).coverage);}
  check('Road and forest layers change with their dated evidence',landscape.every(c=>c.forests>0)&&landscape[2].roads>landscape[0].roads&&landscape[1].footways>=2&&landscape[2].footways>landscape[1].footways);
  check('Terrain technical readout is removed from the HUD',await page.locator('#elevation-readout').count()===0);
  for(const number of [10,12]) {
    const building=data.buildings.find(b=>b.address==='Солнечная улица, '+number);
    check('House '+number+' has two exterior entrances and one staircase section',building.entrances.value.length===2&&building.stairwells.value===1);
    for(const entry of building.entrances.value) {
      const [nx,nz]=entry.normal;
      await teleport([entry.position[0]+nx*8,entry.position[1]+nz*8]);await camera(Math.atan2(-nx,-nz),.16,5.5);await page.waitForTimeout(250);await screen('house-'+number+'-'+entry.side);
    }
    const entry=building.entrances.value[0],[nx,nz]=entry.normal,style=building.entranceDesign.value;
    await teleport([entry.position[0]+nx*(style.landingDepth+style.steps*style.tread+.4),entry.position[1]+nz*(style.landingDepth+style.steps*style.tread+.4)]);
    const below=(await state()).y;
    await teleport([entry.position[0]+nx*1.2,entry.position[1]+nz*1.2]);s=await state();
    check('House '+number+' landing grounds the character at the visible stair height',s.grounded&&s.free&&Math.abs(s.y-below-style.landingHeight)<.45);
  }
  // Place the player inside a future tower footprint in 1985, then let the tower appear.
  await year(1985);
  const tower=data.buildings.find(b=>b.id==='osm-way-44104622');
  const at=tower.footprint.reduce((s,p)=>[s[0]+p[0]/tower.footprint.length,s[1]+p[1]/tower.footprint.length],[0,0]);
  await teleport(at);const before=await state();await year(2025);s=await state();
  check('A newly appearing building relocates the player safely',s.free&&s.grounded&&Math.hypot(s.position[0]-before.position[0],s.position[1]-before.position[1])>1);
  check('Safe relocation preserves player orientation',Math.abs(s.heading-before.heading)<.001);
  await teleport(spawnPoint);
  const baseline=new Map();
  for(let i=0;i<12;i++) {
    const y=[1985,2005,2025][i%3];await year(y);s=await state();
    const resources=[s.meshes,s.materials,s.textures,s.character.skeletons];
    if(baseline.has(y))assert.deepEqual(resources,baseline.get(y),'Resource count grew in repeated '+y+' switches');else baseline.set(y,resources);
    results.switches.push({year:y,totalMs:s.switchMs,generationMs:s.generationMs,meshes:s.meshes,materials:s.materials,textures:s.textures});
  }
  check('12 repeated switches preserve stable mesh, material, texture and skeleton counts');
  await page.keyboard.press('m');check('M opens the debug map editor',await page.locator('#map-editor').isVisible());await screen('map-editor');await page.keyboard.press('m');check('M closes the debug map editor',!(await page.locator('#map-editor').isVisible()));
  await page.locator('#map-toggle').click();check('The map button opens the full map',(await state()).mapExpanded);await screen('expanded-map');await page.locator('#map-toggle').click();await page.locator('#game').focus();
  await page.keyboard.press('t');check('T enables attribute confidence visualization',(await state()).research);await page.keyboard.press('t');
  await page.keyboard.press('r');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().radio.on===true,null,{timeout:5000}).catch(()=>{});check('R toggles the radio',(await state()).radio.on===true);await page.keyboard.press('r');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().radio.on===false,null,{timeout:5000}).catch(()=>{});check('R turns the radio off again',(await state()).radio.on===false);
  await page.keyboard.press('e');check('E opens a source-backed building inspector',await page.locator('#inspector').isVisible());await page.locator('#inspector-close').click();
  await page.locator('#audio-toggle').click();await page.waitForTimeout(200);check('Optional ambience can be enabled',await page.locator('#audio-toggle').getAttribute('aria-pressed')==='true');await page.locator('#audio-toggle').click();
  await page.locator('#settings-toggle').click();await page.locator('[name="quality"]').selectOption('low');await page.locator('[name="shadows"]').uncheck();await page.locator('#settings-dialog [data-close]').click();
  await page.reload();await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30,null,{timeout:Number(process.env.QA_READY_TIMEOUT??45000)});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());s=await state();
  check('Settings persist after reload',s.settings.quality==='low'&&!s.settings.shadows);
  const sampleStart=performance.now(),frameStart=s.frames;await page.waitForTimeout(4000);s=await state();
  results.lowQualityWallFps=(s.frames-frameStart)/((performance.now()-sampleStart)/1000);results.samples.push({name:'low quality',...s});
  await page.locator('#settings-toggle').click();await page.locator('[name="quality"]').selectOption('medium');await page.locator('[name="shadows"]').check();await page.locator('#settings-dialog [data-close]').click();
  // Dashboard must work in a second page without starting the 3D engine.
  const atlas=await browser.newPage({viewport:results.viewport});atlas.on('pageerror',e=>results.errors.push(e.message));
  await atlas.goto(base+'/research.html');await atlas.waitForSelector('#inventory tr');
  check('Independent research dashboard lists all buildings',await atlas.locator('#inventory tr').count()===data.buildings.length);
  await atlas.locator('#building-search').fill('Солнечная улица, 10');check('Address catalog is searchable',await atlas.locator('#inventory tr').count()===1);
  await atlas.locator('#inventory button').click();check('Research selection exposes construction evidence',(await atlas.locator('#selected-info').textContent()).includes('1986'));
  await atlas.locator('[data-year="1985"]').click();check('Research timeline filters historical presence',(await atlas.locator('#inventory').textContent()).includes('absent'));
  check('Atlas explains historical road coverage with sources',(await atlas.locator('#landscape-inventory tr').count())>0&&(await atlas.locator('#landscape-coverage').textContent()).includes('1985'));
  check('Atlas exposes licensed photographic references and their date uncertainty',await atlas.locator('.photo-grid img').count()===9&&(await atlas.locator('.atlas').textContent()).includes('Дата съёмки не установлена'));
  await atlas.locator('#building-search').fill('');await atlas.screenshot({path:output+'/research-dashboard.png',fullPage:true});
  const scriptResources=await atlas.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.initiatorType==='script').map(r=>r.name));
  check('Research dashboard loads without Babylon.js',!scriptResources.some(s=>s.includes('babylon')));
  await atlas.close();
  // Narrow layout smoke check; the simulator targets desktop, dashboard stays readable.
  await page.setViewportSize({width:720,height:900});await screen('compact-layout');check('Timeline remains visible in a narrow viewport',await page.locator('[data-year="2025"]').isVisible());
  check('No browser runtime or shader errors',results.errors.length===0);
  results.success=true;
} catch(error) {
  results.success=false;results.failure=String(error);console.error(error);process.exitCode=1;
} finally {
  if(browser)await browser.close();if(server)server.kill('SIGTERM');
  await fs.writeFile('reports/browser-results.json',JSON.stringify(results,null,2));
  console.log(JSON.stringify({success:results.success,checks:results.checks.length,initialReadyMs:results.initialReadyMs,errors:results.errors,failure:results.failure,samples:results.samples.map(s=>({name:s.name,fps:s.fps,drawCalls:s.drawCalls,meshes:s.meshes,active:s.activeMeshes,triangles:s.triangles}))},null,2));
}

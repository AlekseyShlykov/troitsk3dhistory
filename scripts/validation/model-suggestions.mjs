import {chromium} from '@playwright/test';
import {createCommentsServer} from '../../server/comments.mjs';
import {modelFixture} from '../../server/fixtures/model.mjs';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir,cpus,totalmem,platform} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const base=process.env.QA_URL??'http://127.0.0.1:4184',dir=await mkdtemp(join(tmpdir(),'troitsk-model-ui-')),key='qa-model-owner',bytes=modelFixture();
const report={date:new Date().toISOString(),checks:[],errors:[],gpuErrors:[],success:false,environment:{cpu:cpus()[0].model,memoryGiB:Math.round(totalmem()/1024**3),platform:platform(),viewport:{width:1440,height:900}}};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
let server,api,browser,context,release,hold,fail=false,posted,failedId;
const start=async()=>{server=createCommentsServer({database:join(dir,'models.sqlite'),origins:[base],mapSuggestionsKey:key});await new Promise(r=>server.listen(0,'127.0.0.1',r));api=`http://127.0.0.1:${server.address().port}/api/model-suggestions`;};
const stop=()=>new Promise(r=>{server.close(r);server.closeAllConnections();});
try{
 await start();browser=await chromium.launch({channel:'chrome',headless:true});report.environment.chrome=browser.version();context=await browser.newContext({viewport:report.environment.viewport});
 await context.route('**/api/model-suggestions**',async route=>{
  if(route.request().method()==='POST'){
   posted=route.request().postDataJSON();
   if(fail){failedId=posted.requestId;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Тест: повторите отправку.'})});return;}
   if(hold)await hold;
  }
  const u=new URL(route.request().url()),r=await route.fetch({url:api+u.pathname.slice('/api/model-suggestions'.length)+u.search,headers:{...route.request().headers(),origin:base}});await route.fulfill({response:r});
 });
 const page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(/INVALID_OPERATION|WebGL.*error|empty array/i.test(m.text()))report.gpuErrors.push(m.text());});
 const time=performance.now();await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:180000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=performance.now()-time;
 report.environment.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);report.settings=await page.evaluate(()=>window.__SOLNECHNAYA__.state().settings);
 const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
 await page.keyboard.press('m');await page.locator('#map-editor [data-tool="model"]').click();
 check('Model tool has a house-selection hint',(await page.locator('.me-status').textContent()).includes('Нажмите на дом'));
 const clickHouse=async()=>{const p=await page.evaluate(()=>{const e=window.__SOLNECHNAYA__.editor,b=window.__SOLNECHNAYA__.data.buildings.find(b=>b.id==='osm-way-44104622'),fp=b.footprint,center=[fp.reduce((n,p)=>n+p[0],0)/fp.length,fp.reduce((n,p)=>n+p[1],0)/fp.length],p=e.project(center),r=e.root.querySelector('canvas').getBoundingClientRect();return [r.x+p[0]/devicePixelRatio,r.y+p[1]/devicePixelRatio];});await page.mouse.click(...p);await page.waitForSelector('#model-dialog[open]');};
 await page.locator('#map-editor [data-edit-year="2005"]').click();await clickHouse();
 check('Clicking the actual building contour binds its ID and editor year',await page.locator('#model-building').inputValue()==='osm-way-44104622'&&await page.locator('#model-year').inputValue()==='2005');
 await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w');await page.keyboard.press('1');const paused=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
 check('Form pauses walking and game-year shortcuts',paused.year===before.year&&Math.hypot(paused.position[0]-before.position[0],paused.position[1]-before.position[1])<.01);
 await page.locator('#model-file').setInputFiles({name:'invalid.glb',mimeType:'model/gltf-binary',buffer:Buffer.alloc(32)});await page.waitForFunction(()=>document.querySelector('#model-status').textContent.includes('повреждён'));
 check('Invalid GLB is rejected before upload',await page.locator('#model-file').evaluate(f=>f.files.length===0));
 await page.locator('#model-file').setInputFiles({name:'qa-house.glb',mimeType:'model/gltf-binary',buffer:bytes});await page.waitForFunction(()=>document.querySelector('#model-status').textContent.includes('Готово'));
 await page.locator('#model-author').fill('QA Автор');await page.locator('#model-note').fill('<script>qa</script> — крыша');await page.locator('#model-source').fill('https://example.org/qa-house');await page.locator('#model-license').selectOption('CC-BY-4.0');await page.locator('#model-year').selectOption('1985');
 check('License permission is required',!await page.locator('#model-rights').evaluate(e=>e.checkValidity()));await page.locator('#model-rights').check();
 await mkdir('reports/screenshots/model-suggestions',{recursive:true});await page.locator('#model-dialog').evaluate(d=>d.scrollTop=0);await page.screenshot({path:'reports/screenshots/model-suggestions/desktop-form.png'});
 fail=true;await page.locator('#model-submit').click();await page.waitForFunction(()=>document.querySelector('#model-status').textContent.startsWith('Тест:'));
 check('Server error retains the file and permits retry',await page.locator('#model-file').evaluate(f=>f.files[0].name==='qa-house.glb')&&await page.locator('#model-submit').isEnabled());fail=false;
 hold=new Promise(r=>release=r);await page.locator('#model-submit').click();await page.waitForFunction(()=>document.querySelector('#model-submit').disabled);
 await page.keyboard.press('Escape');await page.waitForSelector('#model-dialog:not([open])',{state:'attached'});
 check('Closing the upload returns focus to the map editor',await page.locator('#map-editor').evaluate(e=>document.activeElement===e));
 await clickHouse();check('Reopening preserves the in-flight model and selected period',await page.locator('#model-submit').isDisabled()&&await page.locator('#model-year').inputValue()==='1985');release();hold=undefined;
 await page.waitForFunction(()=>document.querySelector('#model-status').textContent.startsWith('Модель сохранена'),null,{timeout:30000});
 check('Proposal is stored and cannot be duplicated by clicking again',await page.locator('#model-submit').isDisabled());check('Retry keeps its request ID and sends the chosen building, period and exact bytes',posted.requestId===failedId&&posted.year===1985&&posted.buildingId==='osm-way-44104622'&&Buffer.from(posted.model,'base64').equals(bytes));
 await page.screenshot({path:'reports/screenshots/model-suggestions/saved.png'});
 const auth={'X-Owner-Key':key};let list=await (await fetch(api,{headers:auth})).json();check('Owner receives one pending proposal with attribution',list.suggestions.length===1&&list.suggestions[0].status==='pending'&&list.suggestions[0].author==='QA Автор'&&list.suggestions[0].license==='CC-BY-4.0');
 report.proposal={id:list.suggestions[0].id,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 check('Model file remains private',(await fetch(api+'/'+report.proposal.id+'/file')).status===401);
 await stop();await start();const downloaded=await fetch(api+'/'+report.proposal.id+'/file',{headers:auth});check('Exact model survives server restart',Buffer.from(await downloaded.arrayBuffer()).equals(bytes));
 const repeated=await fetch(api,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(posted)});check('A lost-response retry is idempotent after restart',repeated.status===200&&(await (await fetch(api,{headers:auth})).json()).suggestions.length===1);
 await page.locator('#model-dialog [data-close]').click();await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>{const e=window.__SOLNECHNAYA__.editor,c=e.root.querySelector('canvas'),r=c.getBoundingClientRect();return Math.abs(c.width-r.width*devicePixelRatio)<1;});
 // Keep the selected house in the centre after the viewport change.
 await page.evaluate(()=>{const e=window.__SOLNECHNAYA__.editor,b=window.__SOLNECHNAYA__.data.buildings.find(b=>b.id==='osm-way-44104622');e.cx=b.footprint.reduce((n,p)=>n+p[0],0)/b.footprint.length;e.cz=b.footprint.reduce((n,p)=>n+p[1],0)/b.footprint.length;e.draw();});
 await clickHouse();const box=await page.locator('#model-dialog').boundingBox();
 check('Model form fits a narrow mobile viewport',box.x>=0&&box.x+box.width<=390&&box.height<=804);
 await page.locator('#model-file').setInputFiles({name:'qa-house.glb',mimeType:'model/gltf-binary',buffer:bytes});await page.waitForFunction(()=>document.querySelector('#model-status').textContent.includes('Готово'));await page.locator('#model-note').fill('Мобильная форма');await page.locator('#model-dialog').evaluate(d=>d.scrollTop=0);await page.screenshot({path:'reports/screenshots/model-suggestions/mobile-form.png'});
 await page.keyboard.press('Escape');await clickHouse();check('Unsent draft survives closing and reopening the same house',await page.locator('#model-note').inputValue()==='Мобильная форма'&&await page.locator('#model-file').evaluate(f=>f.files.length===1));
 await page.locator('#model-note').focus();await page.keyboard.press('Escape');check('Escape works while a text field is focused',!await page.locator('#model-dialog').evaluate(d=>d.open));await page.keyboard.press('m');check('M returns to the walking scene',await page.locator('#map-editor').isHidden());
 await page.setViewportSize(report.environment.viewport);await page.locator('#game').focus();const walking=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.keyboard.down('w');await page.waitForTimeout(1000);await page.keyboard.up('w');const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());check('Normal walking resumes after closing the editor',after.free&&after.grounded&&Math.hypot(after.position[0]-walking.position[0],after.position[1]-walking.position[1])>2);
 check('Submitting models leaves building/route inventories unchanged',after.buildings===before.buildings&&after.coverage.roads===before.coverage.roads);
 await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.teleport([608,503]);a.setCamera(-2.2,.18,4.8);});await page.waitForTimeout(1800);const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),clock=performance.now();await page.waitForTimeout(3500);const end=await page.evaluate(()=>window.__SOLNECHNAYA__.state());report.performance={wallFps:(end.frames-s.frames)/((performance.now()-clock)/1000),generationMs:end.generationMs,triangles:end.triangles,meshes:end.meshes,position:[608,503]};
 check('No runtime or WebGL errors',!report.errors.length&&!report.gpuErrors.length);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{release?.();if(context){await context.unrouteAll({behavior:'ignoreErrors'});await context.close();}if(browser)await browser.close();if(server?.listening)await stop();await rm(dir,{recursive:true,force:true});await writeFile('reports/model-suggestions-browser.json',JSON.stringify(report,null,2)+'\n');}

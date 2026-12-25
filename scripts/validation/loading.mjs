// The loading bar at the start and between the years, and what stands behind it.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';

const url=process.env.QA_URL??'http://127.0.0.1:4173',viewport={width:1440,height:900};
/** Longest time the shown figure may stay the same. On 24 December it stood for up to 5.7 s. */
const STAND=2000;
/** Megabits per second, so that a local server is not faster than a visitor's network. 0: no limit. */
const mbit=Number(process.env.QA_MBIT??20);
let browser=await chromium.launch({channel:'chrome',headless:true});
/** A browser that is closing its last page still keeps the graphics card busy: begin with a fresh one. */
const another=async()=>{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);await new Promise(r=>setTimeout(r,3000));browser=await chromium.launch({channel:'chrome',headless:true});};
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport,mbit},checks:[],journeys:[],errors:[],success:false};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try{
 /** A browser of its own, as a visitor has it; `draft`: edits of the map left in it. */
 const visitor=async draft=>{
 const page=await (await browser.newContext({viewport})).newPage();page.setDefaultTimeout(90000);page.on('pageerror',e=>report.errors.push(e.message));
 const wire=await page.context().newCDPSession(page);await wire.send('Network.enable');
 if(mbit)await wire.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:mbit*125000,uploadThroughput:mbit*125000});
 await page.addInitScript(draft=>{
  if(draft)localStorage.setItem('solnechnaya-map-edits-v1',JSON.stringify({unsaved:true,data:{version:1,note:'',edits:draft}}));
  window.__LONGEST__=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__LONGEST__=Math.max(window.__LONGEST__,e.duration);}).observe({type:'longtask',buffered:true});
  // What is painted, frame by frame: only changes are kept.
  window.__BAR__=[];
  const read=()=>{
   const start=document.querySelector('#loading:not(.finished)'),cover=document.querySelector('#time-transition.traveling'),root=cover??start;
   if(root){const value=root.querySelector('progress').value,last=window.__BAR__.at(-1);
    // What is seen: the length of the strip and the line of the column of figures.
    const column=root.querySelector('.bar-figures'),moved=e=>new DOMMatrix(getComputedStyle(e).transform);
    const apart=Math.abs(moved(root.querySelector('.bar-strip')).a*100-.5+moved(column).f/parseFloat(getComputedStyle(column).lineHeight));
    window.__APART__=Math.max(window.__APART__??0,apart);
    if(last?.value!==value)window.__BAR__.push({at:performance.now(),value,made:!!window.__SOLNECHNAYA__});
    (window.__STAGES__??=new Set()).add(root.querySelector('progress').getAttribute('aria-valuetext')??'');}
   requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
 },draft);
 return page;
 };
 let page=await visitor();
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 /** Everything within sight is built and what is no longer needed is gone. */
 const calm=async()=>{
  let last='';for(let same=0;same<3;){
   await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().settled);await page.waitForTimeout(1000);
   const s=await state(),now=JSON.stringify([s.meshes,s.materials,s.textures]);same=now===last?same+1:0;last=now;
  }
  return last;
 };
 const journey=async(name,from)=>{
  const {bar,end}=await page.evaluate(()=>({bar:window.__BAR__.splice(0),end:performance.now()}));
  assert.ok(bar.length,name+': no bar was shown');
  let stand=0,standAt=0;bar.forEach((p,i)=>{const held=(bar[i+1]?.at??end)-p.at;if(held>stand&&p.value<100){stand=held;standAt=p.value;}});
  const {longest,apart}=await page.evaluate(()=>{const r={longest:window.__LONGEST__,apart:window.__APART__};window.__LONGEST__=window.__APART__=0;return r;});
  const result={name,ms:Math.round(end-from),steps:bar.length,longestStandMs:Math.round(stand),standAt,longestTaskMs:Math.round(longest)};report.journeys.push(result);console.log(JSON.stringify(result));
  check(name+': the bar only moves forward and starts from the beginning',bar[0].value<=10&&bar.every((p,i)=>!i||p.value>=bar[i-1].value));
  check(name+': the bar never stands still for long',stand<=STAND);
  check(name+': the figure says what the strip shows',apart<1.1);
  check(name+': the page is never blocked for long',longest<=STAND);
  return bar;
 };

 await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#loading-progress')?.value>=32);
 await mkdir('reports/screenshots/loading',{recursive:true});await page.screenshot({path:'reports/screenshots/loading/in-progress.png'});
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);
 const start=await journey('Start',0);
 check('Start: 100% appears only after the application is initialized',start.filter(p=>p.value===100).every(p=>p.made));
 const stages=await page.evaluate(()=>[...window.__STAGES__]);
 check('Start: screen readers hear the real stages',['карту','дома'].every(word=>stages.some(s=>s.includes(word))));
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const fresh=await calm(),s=await state();
 check('Start: 2025 with a free and grounded spawn',s.year===2025&&s.buildings>0&&s.coverage.roads>0&&s.fleet.vehicles>0&&s.free&&s.grounded);
 await page.keyboard.down('w');await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed>4.35,null,{timeout:10000});await page.keyboard.up('w');check('Walking works after loading',(await state()).grounded);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().speed<.05);const home=(await state()).position;
 report.performance={generationMs:Math.round(s.generationMs),triangles:s.triangles,drawCalls:s.drawCalls,settings:s.settings,renderer:await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer)};

 const seen=new Map([[2025,{buildings:s.buildings,resources:fresh}]]);
 for(const year of [2005,1985,2025]){
  await page.evaluate(()=>{window.__BAR__.length=0;window.__LONGEST__=0;});
  const from=await page.evaluate(()=>performance.now());await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  await journey(`To ${year}`,from);
  const resources=await calm(),now=await state(),before=seen.get(year);
  check(`To ${year}: the walker stands free on the ground of that year`,now.year===year&&now.free&&now.grounded&&Math.hypot(now.position[0]-home[0],now.position[1]-home[1])<30);
  if(before)check(`To ${year}: the same houses and resources as before`,now.buildings===before.buildings&&resources===before.resources);
  else seen.set(year,{buildings:now.buildings,resources});
 }
 const houses=[1985,2005,2025].map(y=>seen.get(y).buildings);report.houses=houses;
 check('The town grows from year to year',houses[0]<houses[1]&&houses[1]<houses[2]);
 await another();

 // A draft left in the map editor once made the browser lay out the whole city, with the page frozen for minutes.
 page=await visitor([{id:'qa',op:'add',kind:'forest',years:[2025],created:'',points:[[603.67,496],[562.98,446.28],[582.83,467.05],[604.28,494.56]]},
  {id:'wood',op:'add',kind:'forest',years:[2025],created:'',points:[[60,60],[130,60],[130,130],[60,130]]},{id:'walk',op:'add',kind:'footway',years:[2025],created:'',points:[[60,100],[130,104]]}]);
 await page.goto(url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);await journey('Start with a draft of the map',0);
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());const without=(await state()).trees.forest,since=performance.now();
 await page.waitForFunction(n=>window.__SOLNECHNAYA__.state().trees.forest>n,without,{timeout:60000});report.draftShownMs=Math.round(performance.now()-since);
 await calm();check('The wood and the walk of the draft appear during the walk',(await state()).trees.forest>without&&await page.evaluate(()=>window.__LONGEST__)<=STAND);
 console.log(JSON.stringify({draftShownMs:report.draftShownMs,trees:(await state()).trees.forest-without}));
 for(const year of [2005,2025]){
  await page.evaluate(()=>{window.__BAR__.length=0;window.__LONGEST__=0;});const from=await page.evaluate(()=>performance.now());
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);await journey(`With the draft to ${year}`,from);
  check(`With the draft to ${year}: the finished houses are there`,(await state()).buildings===seen.get(year).buildings);
 }
 await another();

 const failed=await browser.newPage({viewport:{width:390,height:844}});failed.on('pageerror',e=>report.errors.push(e.message));
 // The game asks for the short city first and for the whole one when that is missing.
 for(const file of ['**/data/city/**','**/data/world.json'])await failed.route(file,r=>r.fulfill({status:503,body:''}));await failed.goto(url);
 await failed.waitForSelector('#loading[data-status="error"]',{timeout:60000});
 check('Failed loading keeps the explanation and never claims 100%',await failed.evaluate(()=>document.querySelector('#loading-progress').value<100&&document.querySelector('#loading-message').textContent.includes('Не удалось')&&document.querySelector('#loading').getAttribute('aria-busy')==='false'));
 const at=()=>failed.locator('#loading-progress').evaluate(e=>e.value),stopped=await at();await failed.waitForTimeout(1500);
 check('A failed loading can be tried again',await failed.locator('#loading-retry').isVisible());
 check('The bar stops where it was after a failure',await at()===stopped);
 check('The bar fits a narrow screen',await failed.locator('#loading .bar-track').evaluate(e=>{const r=e.getBoundingClientRect();return r.width>200&&r.left>=0&&r.right<=innerWidth;}));
 await failed.screenshot({path:'reports/screenshots/loading/error-mobile.png'});
 check('No unhandled browser exceptions',report.errors.length===0);report.success=true;
}catch(error){report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);await writeFile('reports/loading-browser.json',JSON.stringify(report,null,2)+'\n');process.exit();}

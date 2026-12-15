import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createCommentsServer} from '../../server/comments.mjs';

// Isolated in-memory API: browser fixtures never touch visitors' actual comments.
await mkdir('reports/screenshots',{recursive:true});
let api;const root=resolve('dist');
const server=createServer(async(req,res)=>{
  if(req.url.startsWith('/api/comments')){api.emit('request',req,res);return;}
  try {const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!path.startsWith(root+'/'))throw Error('Invalid path');const content=await readFile(path);res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary'})[extname(path)]??'application/octet-stream');res.end(content);}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;api=createCommentsServer({database:':memory:',origins:[origin]});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),environment:{cpu:os.cpus()[0]?.model,memoryGiB:os.totalmem()/1024**3,platform:os.platform(),chrome:browser.version(),viewport:{width:1440,height:900}},checks:[],errors:[],measurements:{}};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
try {
  const first=await browser.newContext({viewport:{width:1440,height:900}}),page=await first.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));
  const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
  await page.goto(origin);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
  await page.keyboard.down('Shift');await page.keyboard.down('w');await page.waitForTimeout(1200);const running=await state();await page.keyboard.up('w');await page.keyboard.up('Shift');
  check('Running still reaches 7 m/s',Math.abs(running.speed-7)<.1);report.measurements.runSpeedMps=running.speed;
  await page.evaluate(()=>window.__SOLNECHNAYA__.teleport(window.__SOLNECHNAYA__.data.meta.spawn));
  await page.keyboard.press('x');check('X mounts a visible bicycle',(await state()).riding&&(await state()).bike.visible);
  const rideStart=await state(),rideStarted=performance.now();await page.keyboard.down('w');await page.waitForTimeout(1200);const riding=await state();report.measurements.ridingWallFps=(riding.frames-rideStart.frames)/((performance.now()-rideStarted)/1000);report.measurements.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);await page.keyboard.up('w');
  check('Bicycle reaches 75.6 km/h',Math.abs(riding.speed*3.6-75.6)<.4);check('Bicycle is three times faster than measured running',Math.abs(riding.speed/running.speed-3)<.02);report.measurements.bikeToRunRatio=riding.speed/running.speed;check('Rider pedals and wheels rotate',riding.animation.state==='cycle'&&Math.abs(riding.bike.wheelAngle)>1);report.measurements.bikeSpeedKmh=riding.speed*3.6;
  const pedalSamples=[];
  // Exercise the imported, reflected character rig over multiple crank phases.
  await page.keyboard.down('w');
  for(let i=0;i<20;i++){await page.waitForTimeout(65);pedalSamples.push((await state()).bike);}
  await page.keyboard.up('w');
  check('Each leg stays on its own side throughout pedalling',pedalSamples.every(b=>['L','R'].every(side=>{const j=b.joints[side];return j.UpperLeg[0]*j.Foot[0]>0&&j.UpperLeg[0]*j.LowerLeg[0]>0&&Math.abs(Math.abs(j.Foot[0])-.17)<.015;})));
  check('Feet follow opposite physical pedal positions',pedalSamples.every(b=>['L','R'].every(side=>{const f=b.joints[side].Foot,angle=b.phase+(f[0]<0?Math.PI:0);return Math.abs(f[1]-.034-(.39+.16*Math.sin(angle)))<.01&&Math.abs(f[2]+.113-(-.03+.16*Math.cos(angle)))<.01&&b.joints[side].HeelAxis[2]<f[2]-.5;})));
  report.measurements.pedalSamples=pedalSamples;
  await page.keyboard.down('d');await page.waitForTimeout(650);await page.keyboard.up('d');const turned=await state();check('A/D rear camera behavior is preserved on the bike',Math.abs(turned.heading-turned.camera.yaw)<.001&&turned.camera.yaw>riding.camera.yaw+.8);
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(1.2,.3,6));await page.screenshot({path:'reports/screenshots/bicycle-rider.png'});
  await page.keyboard.press('x');await page.waitForTimeout(500);await page.keyboard.down('w');await page.waitForTimeout(900);const walking=await state();await page.keyboard.up('w');check('X dismounts and restores 4.5 m/s walking',!walking.riding&&!walking.bike.visible&&walking.speed>4.35&&walking.speed<4.65&&walking.animation.state==='walk');
  await page.evaluate(()=>window.__SOLNECHNAYA__.teleport(window.__SOLNECHNAYA__.data.meta.spawn));
  await page.keyboard.press('e');await page.locator('#comment-author').fill('Посетитель А');await page.locator('#comment-body').fill('Проверка <img src=x onerror=alert(1)>');await page.locator('#comment-body').press('x');
  const typing=await state();check('Typing shortcuts in comments does not activate the bike',!typing.riding&&typing.year===walking.year);
  await page.locator('#comment-submit').click();await page.locator('.place-comment').first().waitFor();
  check('E publishes a signed location comment',(await page.locator('.place-comment strong').first().innerText())==='Посетитель А');check('Comment markup is rendered literally',await page.locator('.place-comment img').count()===0&&(await page.locator('.place-comment p').first().innerText()).includes('<img'));
  const place=await page.evaluate(()=>window.__SOLNECHNAYA__.data.buildings.find(b=>b.address===document.querySelector('#building-title').textContent)?.id);assert.ok(place);
  const second=await browser.newContext({viewport:{width:1100,height:800}}),visitor=await second.newPage();await visitor.goto(origin);await visitor.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>10);await visitor.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());await visitor.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),place);await visitor.locator('.place-comment').first().waitFor();check('Another visitor sees the same published comment',(await visitor.locator('.place-comment strong').first().innerText())==='Посетитель А');
  await visitor.locator('#comment-author').fill('Посетитель Б');await visitor.locator('#comment-body').fill('Ответ из другого браузера');await visitor.locator('#comment-submit').click();await visitor.locator('.place-comment').filter({hasText:'Ответ из другого браузера'}).waitFor();await second.close();
  await page.locator('#comment-refresh').click();await page.locator('.place-comment').filter({hasText:'Ответ из другого браузера'}).waitFor();check('Shared replies appear without reloading the game',await page.locator('.place-comment').count()===2);
  await page.locator('#comment-body').fill('Несохранённое воспоминание');await page.locator('#comment-body').press('Escape');await page.evaluate(()=>window.__SOLNECHNAYA__.inspect('osm-way-44104622'));await page.locator('#comment-author').fill('Другое имя');await page.locator('#inspector-close').click();await page.evaluate(id=>window.__SOLNECHNAYA__.inspect(id),place);check('Draft survives opening another location',(await page.locator('#comment-body').inputValue())==='Несохранённое воспоминание');
  await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2005));await page.locator('.place-comment').first().waitFor();check('Building discussion remains shared across timeline years',await page.locator('.place-comment').count()===2);await page.screenshot({path:'reports/screenshots/location-comments.png'});
  await page.locator('#inspector-close').click();await page.keyboard.press('e');await page.locator('#comment-this-point').click();check('Outdoor points can be discussed',(await page.locator('#building-title').innerText())==='Место на карте');await page.locator('#inspector-close').click();
  await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),court=data.environment.courts[0],p=court.points;
  const gate=[(p[0][0]+p[3][0])/2,(p[0][1]+p[3][1])/2],length=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),ux=[(p[1][0]-p[0][0])/length,(p[1][1]-p[0][1])/length];
  await page.evaluate(({position,yaw})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,.18,4.8);},{position:[gate[0]-ux[0]*7,gate[1]-ux[1]*7],yaw:Math.atan2(ux[0],ux[1])});
  await page.keyboard.down('w');const samples=[];for(let i=0;i<12;i++){await page.waitForTimeout(180);samples.push(await state());}await page.keyboard.up('w');const inside=await state();report.measurements.rinkGateSamples=samples.map(s=>({position:s.position,y:s.y,grounded:s.grounded}));
  check('Player can enter the rink through its gate',((inside.position[0]-gate[0])*ux[0]+(inside.position[1]-gate[1])*ux[1])>1&&inside.free&&inside.grounded);check('Court approach stays grounded',samples.every(s=>s.grounded));
  await page.screenshot({path:'reports/screenshots/hockey-court.png'});
  check('2005 has sourced additional streets',data.roads.filter(r=>r.periods.some(p=>p.year===2005)).length>=6);
  check('No runtime errors in new features',report.errors.length===0);
} finally {await browser.close();await new Promise(r=>server.close(r));api.emit('close');await mkdir('reports',{recursive:true});await writeFile('reports/features-results.json',JSON.stringify(report,null,2)+'\n');}

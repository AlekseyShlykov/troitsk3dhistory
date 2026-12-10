import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),errors:[],views:[],success:false};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4173');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:240000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await mkdir('reports/screenshots/dec9',{recursive:true});
 for(const [name,p] of [
  ['fort-aerial',[295,250]],['drive-junction-aerial',[261,297]],
  ['drive-junction2-aerial',[250,357]],['boulevard-circle-aerial',[207,631]],
  ['expanded-ground-aerial',[1160,790]],['kaluzhskoe-ground-aerial',[1740,1190]]
 ]){
  await page.evaluate(p=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(0,-1.4,8)},p);
  const before=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  await page.keyboard.press('z');
  await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().flight.mode==='flying');
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(0,-1.4,8));
  await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w');
  await page.evaluate(()=>window.__SOLNECHNAYA__.setCamera(0,1.4,8));
  await page.waitForTimeout(700);
  const after=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  assert.ok(after.flying&&after.y-before.y>20,name+' real flight provides an overview');
  const holes=await page.evaluate(()=>{
   const api=window.__SOLNECHNAYA__,holes=[];
   const covered=(x,y)=>api.pick(x,y).some(h=>h.mesh!=='sky-dome');
   for(let x=120;x<=1320;x+=120)for(let y=150;y<=810;y+=60)if(!covered(x,y)&&[-1,0,1].every(dx=>[-1,0,1].every(dy=>!covered(x+dx,y+dy))))holes.push([x,y]);
   return holes;
  });
  report.views.push({name,position:after.position,y:after.y,camera:after.camera,groundRayHoles:holes});
  assert.deepEqual(holes,[],name+' has continuous ground below the camera');
  await page.screenshot({path:`reports/screenshots/dec9/2025-${name}.png`});
  console.log('CAPTURED '+name);
 }
 assert.deepEqual(report.errors,[]);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await writeFile('reports/dec9-ground-views.json',JSON.stringify(report,null,2)+'\n');await browser.close();}

import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true,
 args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[],failures=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(180000);
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4216/?view=pioneer1');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await page.locator('#game').focus();
 const state=()=>page.evaluate(()=>{
   const {year,position,free,frames,groundTimings}=window.__SOLNECHNAYA__.state();
   return {year,position,free,frames,prepared:groundTimings.prepared};
 });
 const initial=await state();
 assert.equal(initial.year,2025);
 assert.ok(Math.hypot(initial.position[0]-850.8,initial.position[1]-908)<1,'pioneer1');
 for(const year of [2025,2005,1985]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  assert.equal((await state()).prepared,1);
  const routes=[
   ['Просека',[260,1184.6],[244,1199.8]],
   ['Вход в лес',[315,1140.2],[299,1151.1],2005],
   ['Школьная',[868,898.2],[849,915],2025],
   ['Калитка',[853.4,911.64],[845.25,902.18],2025]
  ];
  for(const [name,from,to,since=1985] of routes){
   if(year<since)continue;
   await page.evaluate(([a,b])=>{
    const game=window.__SOLNECHNAYA__;
    game.teleport(a);
    game.setCamera(Math.atan2(b[0]-a[0],b[1]-a[1]),.15,4);
   },[from,to]);
   const start=await state();
   await page.waitForFunction(n=>window.__SOLNECHNAYA__.state().frames>n+5,start.frames);
   await page.keyboard.down('w');
   try{
    await page.waitForFunction(([x,z])=>{
     const {position:[a,b],free}=window.__SOLNECHNAYA__.state();
     return free&&Math.hypot(a-x,b-z)<.85;
    },to,{polling:50,timeout:24000});
    console.log('PASS',year,name);
   }catch{
    failures.push({name,from,to,start,end:await state()});
   }finally{await page.keyboard.up('w');}
  }
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[]);
}finally{await browser.close()}

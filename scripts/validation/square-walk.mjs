import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true,
 args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(180000);
 await page.goto(process.env.QA_URL??'http://127.0.0.1:4216/');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready);
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await page.locator('#game').focus();
 const state=()=>page.evaluate(()=>{
  const {year,position,free,y,frames}=window.__SOLNECHNAYA__.state();
  return {year,position,free,y,frames};
 });
 const failures=[];
 for(const y of (process.env.QA_YEARS||'2005').split(',').map(Number)){
  await page.evaluate(year=>window.__SOLNECHNAYA__.setYear(year),y);
  for(const [name,id,shift] of [['Книжник','84301838',0],['ЗАГС, слева','41902202',2],
              ['ЗАГС, справа','41902202',-2],['Сиреневый, 6','138246207',0]]){
   const goal=await page.evaluate(([key,offset])=>{
    const a=window.__SOLNECHNAYA__;
    const {from,to}=a.data.buildings.find(b=>b.id==='osm-way-'+key).passage.value;
    const dx=to[0]-from[0],dz=to[1]-from[1],l=Math.hypot(dx,dz);
    const lane=p=>[p[0]-offset*dz/l,p[1]+offset*dx/l];
    a.teleport(lane(from));
    a.setCamera(Math.atan2(dx,dz),.15,4);
    return lane(to);
   },[id,shift]);
   const start=await state();
   await page.waitForFunction(n=>window.__SOLNECHNAYA__.state().frames>n+5,start.frames);
   await page.keyboard.down('w');
   try{
    await page.waitForFunction(([x,z])=>{
     const [a,b]=window.__SOLNECHNAYA__.state().position;
     return Math.hypot(a-x,b-z)<.96;
    },goal,{polling:45,timeout:18000});
    console.log('PASS',y,name);
   }catch{
    failures.push({name,goal,start,end:await state()});
   }finally{await page.keyboard.up('w');}
  }
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[]);
}finally{await browser.close()}

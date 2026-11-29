import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const review=JSON.parse(await readFile('data/processed/evidence/entrance-card-review.json','utf8'));
const out={date:new Date().toISOString(),checks:[],errors:[],views:[],outsideScope:[],success:false};
const browser=await chromium.launch({channel:'chrome',headless:true});let context;
const check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
const inside=(p,poly)=>{let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++)if((poly[i][1]>p[1])!==(poly[j][1]>p[1])&&p[0]<(poly[j][0]-poly[i][0])*(p[1]-poly[i][1])/(poly[j][1]-poly[i][1])+poly[i][0])yes=!yes;return yes;};
try{
 context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();
 page.on('pageerror',e=>out.errors.push(e.message));await page.goto((process.env.QA_URL??'http://127.0.0.1:4173')+'/?view=stadium2025');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().year===2025&&window.__SOLNECHNAYA__.state().frames>25,null,{timeout:60000});
 await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());await mkdir('reports/screenshots',{recursive:true});
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 for(const group of review.buildings){
  const b=data.buildings.find(b=>b.id===group.building);
  for(const e of b.entrances.value){
   const p=[e.position[0]+e.normal[0]*4,e.position[1]+e.normal[1]*4];
   if(data.meta.playableAreas&&!data.meta.playableAreas.some(poly=>inside(p,poly)&&inside(e.position,poly))){out.outsideScope.push({building:b.id,label:e.label,position:e.position});continue;}
   const yaw=Math.atan2(-e.normal[0],-e.normal[1]);
   await page.evaluate(({p,yaw})=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(yaw,.1,5);},{p,yaw});
   await page.keyboard.down('w');
   try{await page.waitForFunction(p=>{const s=window.__SOLNECHNAYA__.state();return Math.hypot(s.position[0]-p[0],s.position[1]-p[1])<.9;},e.position,{timeout:4500});}
   finally{await page.keyboard.up('w');}
   await page.waitForTimeout(350);
   await page.waitForFunction(()=>{const s=window.__SOLNECHNAYA__.state();return s.speed<.05&&s.grounded;},null,{timeout:3000});
   const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state()),distance=Math.hypot(s.position[0]-e.position[0],s.position[1]-e.position[1]);
   out.views.push({building:b.id,label:e.label,distance,state:s});
   check(b.address+' / '+(e.label||'unnumbered')+' reachable and grounded',s.grounded&&s.free&&distance<1.2);
  }
 }
 for(const year of [1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
  const ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check('New2014–2016 quarter stays absent in'+year,![503210194,503210197,503210199,503217692,503217686,503217689].some(id=>ids.includes('osm-way-'+id)));
 }
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}
finally{if(context)await context.close();await browser.close();await writeFile('reports/entrance-cards-results.json',JSON.stringify(out,null,2)+'\n');}

import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true}),base=process.env.QA_URL??'http://127.0.0.1:4173';
const out={date:new Date().toISOString(),checks:[],errors:[],views:[],stairSamples:[]},check=(name,value)=>{assert.ok(value,name);out.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>out.errors.push(e.message));
 await page.goto(base+'/?view=plaza2025');await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30&&window.__SOLNECHNAYA__.state().year===2025,null,{timeout:60000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 const state=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const view=async(name,position,yaw,pitch=-.1,distance=6)=>{await page.evaluate(({position,yaw,pitch,distance})=>{window.__SOLNECHNAYA__.teleport(position);window.__SOLNECHNAYA__.setCamera(yaw,pitch,distance);},{position,yaw,pitch,distance});await page.waitForTimeout(450);const s=await state();check(name+' is reachable and grounded',s.free&&s.grounded&&Math.hypot(s.position[0]-position[0],s.position[1]-position[1])<2);out.views.push({name,state:s});await page.screenshot({path:'reports/screenshots/'+name+'.png'});};
 await mkdir('reports/screenshots',{recursive:true});
 for(const y of [1985,2005,2025]){await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),y);await view('plaza-'+y,[321,-20],-.1,-.13,8);}
 await view('plaza-circle-stair',[304,6],.2,-.2,7);
 await view('october-yubileynaya',[260,760],.6,-.1,7);
 await view('central-yubileynaya',[716,370],.7,-.1,7);
 await view('glinki-school',[248,730],2.5,-.1,7);
 await view('fire-station',[452,-245],Math.PI,-.1,6);
 const ids=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
 check('New housing, school and civic landmarks have colliders',['osm-way-144481259','osm-way-44104666','osm-way-138973020','osm-way-138966478','bookshop-circle-stair-wall'].every(id=>ids.includes(id)));
 // Walk along the raised brick stair, then continue onto the bridge.
 const l=await page.evaluate(()=>window.__SOLNECHNAYA__.data.environment.landmarks.find(l=>l.kind==='circle-stair'));
 const point=(s,d)=>[l.position[0]+Math.cos(l.yaw)*s+Math.sin(l.yaw)*d,l.position[1]-Math.sin(l.yaw)*s+Math.cos(l.yaw)*d];
 await page.evaluate(({p,yaw})=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(yaw,.1,5);},{p:point(-8.2,1.8),yaw:Math.PI/2+l.yaw});
 // One short approach lets the player settle on the lower tread before climbing.
 await page.keyboard.down('w');for(let i=0;i<25;i++){await page.waitForTimeout(100);out.stairSamples.push(await state());}await page.keyboard.up('w');
 check('Outdoor stairs are grounded and lead onto the bridge',out.stairSamples.every(s=>s.free&&s.grounded)&&Math.max(...out.stairSamples.map(s=>s.y))-out.stairSamples[0].y>3.1);
 await page.screenshot({path:'reports/screenshots/bookshop-bridge-walk.png'});
 const deckY=(await state()).y;await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2005));check('Era change preserves elevated bridge grounding',Math.abs((await state()).y-deckY)<.02);await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 await view('under-bookshop-bridge',point(7,1.8),Math.PI/2+l.yaw,.1,4);
 const under=await state();check('Passage beneath bridge stays at ground level',under.y<Math.max(...out.stairSamples.map(s=>s.y))-2.5);
 await page.goto(base+'/research.html');await page.waitForSelector('#reference-views');
 check('Research atlas stays independent of Babylon',!(await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name))).some(n=>/\/babylon-[^/]+\.js/.test(n)));
 check('New districts and era comparison views are discoverable',(await page.locator('#reference-views a[href*="?view="]').count())>=9);
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.success=false;out.failure=String(e);console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile('reports/expansion-results.json',JSON.stringify(out,null,2)+'\n');}

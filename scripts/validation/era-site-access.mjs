import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
const url=process.env.QA_URL??'http://127.0.0.1:4173',viewport={width:1440,height:900},id='osm-relation-9604729';
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},checks:[],samples:[],heights:{},errors:[],warnings:[],success:false};
const check=(name,value)=>{(value?report.checks:(report.failures??=[])).push(name);console.log((value?'PASS ':'FAIL ')+name);};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(/INVALID_OPERATION|empty array/.test(m.text()))report.warnings.push(m.text());});
 const started=performance.now();await page.goto(url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:180000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=Math.round(performance.now()-started);
 report.environment.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);
 const apiState=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state());
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),b=data.buildings.find(b=>b.id===id),fp=b.footprint,area=fp.reduce((v,p,i)=>{const q=fp[(i+1)%fp.length];return v+p[0]*q[1]-q[0]*p[1]},0);
 const P=(edge,s,d)=>{const a=fp[edge],q=fp[(edge+1)%fp.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,[nx,nz]=area>0?[dz,-dx]:[-dz,dx];return [a[0]+dx*s+nx*d,a[1]+dz*s+nz*d];};
 const probe={west:[6,14,1.2],main:[2,11.5,1.2],outer:[2,30.65,5.5],basement:[2,30.65,2.025],carLow:[1,-12,7.5],carHigh:[1,8,7.5],northLow:[5,12.5,1.5],northHigh:[5,7.5,1.5]};
 const groves=data.environment.paths.filter(r=>r.id.startsWith('grove-october8-sirenevy15-'));check('Six mapped grove routes have explicit periods and owner provenance',groves.length===6&&groves.every(r=>[1985,2005,2025].every(y=>r.periods.some(p=>p.year===y&&p.evidence.includes('owner-era-ground-grove-2026')))));
 await mkdir('reports/screenshots/era-site-access',{recursive:true});
 const goto=async(p,yaw=0,pitch=.1,distance=6)=>{await page.evaluate(({p,yaw,pitch,distance})=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(yaw,pitch,distance);},{p,yaw,pitch,distance});await page.waitForTimeout(250);};
 for(const year of [2025,1985,2005]){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);report.heights[year]={};
  for(const [name,v] of Object.entries(probe)){await goto(P(...v));const s=await apiState();report.heights[year][name]={y:s.y,free:s.free,position:s.position};check(`${year}: ${name} is reachable at its authored point`,s.free&&s.grounded&&Math.hypot(s.position[0]-P(...v)[0],s.position[1]-P(...v)[1])<.1);}
  const h=report.heights[year];check(`${year}: high porch and both upper service accesses share a level`,Math.abs(h.main.y-h.carHigh.y)<.01&&Math.abs(h.main.y-h.northHigh.y)<.01&&h.main.y-h.west.y>.8);
  check(`${year}: basement descent is below the outer landing and ordinary ground`,h.outer.y-h.basement.y>1.3);
  const parking=await page.evaluate(()=>window.__SOLNECHNAYA__.vehicles().filter(v=>v.parking==='parking-october-2').length);report.samples.push({year,parkingVehicles:parking});check(`${year}: October2 parking follows requested periods`,year===1985?parking===0:parking>0);
  const profile=await page.evaluate(()=>{const api=window.__SOLNECHNAYA__,a=[-55.568,219.511],b=[-38.6,132.259],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,avg=d=>(api.groundAt(x-dz/L*d,z+dx/L*d)+api.groundAt(x+dz/L*d,z-dx/L*d))/2;return {road:api.groundAt(x,z),curb:avg(2.09),soil:avg(3)};});check(`${year}: soil and curb stand above the road`,profile.curb-profile.road>.08&&profile.soil-profile.road>.06);report.samples.at(-1).profile=profile;
  for(const r of groves){const a=r.points[0],q=r.points[1],p=[(a[0]+q[0])/2,(a[1]+q[1])/2];await goto(p,Math.atan2(q[0]-a[0],q[1]-a[1]));const before=await apiState();await page.keyboard.down('w');await page.waitForTimeout(650);await page.keyboard.up('w');const after=await apiState();check(`${year}: grove ${r.id.split('-').slice(3).join('-')} is clear for walking`,before.free&&after.free&&Math.hypot(after.position[0]-before.position[0],after.position[1]-before.position[1])>.6);}
  await goto([204,297],Math.atan2(235-204,301-297),-.1,7);await page.waitForTimeout(1500);const s0=await apiState(),t=performance.now();await page.waitForTimeout(3000);const s=await apiState();Object.assign(report.samples.at(-1),{wallFps:(s.frames-s0.frames)/((performance.now()-t)/1000),generationMs:s.generationMs,settings:s.settings,meshes:s.meshes,triangles:s.triangles,trees:s.trees});await page.screenshot({path:`reports/screenshots/era-site-access/${year}-south.png`});
  if(year===2025){for(const [name,p,look] of [['main',[248,316],[235,320]],['basement',[244,334],[233,330]],['north',[207,349],[220,345]],['grove',[159,331],[184,327]]]){await goto(p,Math.atan2(look[0]-p[0],look[1]-p[1]),-.1,7);await page.waitForTimeout(700);await page.screenshot({path:`reports/screenshots/era-site-access/${year}-${name}.png`});}}
 }
 for(const name of Object.keys(probe))check(`${name}: shared physical geometry across eras`,[1985,2005].every(y=>Math.abs(report.heights[y][name].y-report.heights[2025][name].y)<.005));
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 for(const [name,start,end,duration,minRise] of [['vehicle',P(1,-12,7.5),P(1,8,7.5),4200,1.3],['north-stair',P(5,12.4,1.5),P(5,7.5,1.5),1100,1.2],['basement',P(2,30.65,5.5),P(2,30.65,1.95),1000,-1.3]]){
  await goto(start,Math.atan2(end[0]-start[0],end[1]-start[1]));const before=await apiState();await page.keyboard.down('w');await page.waitForTimeout(duration);await page.keyboard.up('w');const after=await apiState();report[name+'Walk']={before:{y:before.y,position:before.position},after:{y:after.y,position:after.position}};check(name+': actual movement follows the slope/steps',after.free&&after.grounded&&(minRise>0?after.y-before.y>minRise:after.y-before.y<minRise));
 }
 await goto(P(6,3.2,1.5),Math.atan2(P(6,-1.2,1.5)[0]-P(6,3.2,1.5)[0],P(6,-1.2,1.5)[1]-P(6,3.2,1.5)[1]));
 const first=await apiState();await page.keyboard.down('w');await page.waitForTimeout(1050);await page.keyboard.up('w');const turn=await apiState();
 check('North stair: lower court flight reaches the turning landing',turn.free&&turn.grounded&&turn.y-first.y>.65);
 const upper=P(5,7.5,1.5);await page.evaluate(({yaw})=>window.__SOLNECHNAYA__.setCamera(yaw,.1,6),{yaw:Math.atan2(upper[0]-turn.position[0],upper[1]-turn.position[1])});
 await page.keyboard.down('w');await page.waitForTimeout(1300);await page.keyboard.up('w');const top=await apiState();report.northContinuousWalk={first:{position:first.position,y:first.y},turn:{position:turn.position,y:turn.y},top:{position:top.position,y:top.y}};
 check('North stair: continuous turn and upper flight reach the service door',top.free&&top.grounded&&top.y-turn.y>1.3);
 check('No runtime, empty-buffer or WebGL errors',!report.errors.length&&!report.warnings.length);assert.equal(report.failures?.length??0,0,'All focused browser checks must pass');report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1;}
finally{await writeFile('reports/era-site-access-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close();}

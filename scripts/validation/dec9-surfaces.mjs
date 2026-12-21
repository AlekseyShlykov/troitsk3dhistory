import {chromium} from '@playwright/test';import {writeFile,mkdir} from 'node:fs/promises';import os from 'node:os';import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4173',browser=await chromium.launch({channel:'chrome',headless:true}),viewport={width:1440,height:900},years=process.env.QA_MODERN_ONLY?[2025]:[2025,2005,1985];
const report={date:new Date().toISOString(),url,environment:{chrome:browser.version(),cpu:os.cpus()[0].model,memoryGiB:Math.round(os.totalmem()/1024**3),viewport},checks:[],failures:[],errors:[],warnings:[],samples:[],success:false};
const check=(name,ok)=>{(ok?report.checks:report.failures).push(name);console.log((ok?'PASS ':'FAIL ')+name)};
try{
 const page=await browser.newPage({viewport});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(/INVALID_OPERATION|empty array/.test(m.text()))report.warnings.push(m.text())});
 const captions=[];await page.exposeFunction('recordCaption',text=>captions.push(text));await page.addInitScript(()=>new MutationObserver(()=>{const e=document.querySelector('#loading-message');if(e)window.recordCaption(e.textContent)}).observe(document,{subtree:true,childList:true,characterData:true}));
 let start=performance.now();await page.goto(url);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,null,{timeout:240000});await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());report.readyMs=Math.round(performance.now()-start);report.captions=[...new Set(captions)];
 check('Both new owner captions are painted during startup',captions.includes('Готовим концерт в ЦМД.')&&captions.includes('Репетируем театральную постановку.'));
 report.renderer=await page.evaluate(()=>window.__SOLNECHNAYA__.diagnostics().renderer);const api=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state()),data=await page.evaluate(()=>window.__SOLNECHNAYA__.data),b=data.buildings.find(b=>b.id==='osm-way-44104643'),fp=b.footprint,area=fp.reduce((v,p,i)=>{const q=fp[(i+1)%fp.length];return v+p[0]*q[1]-q[0]*p[1]},0);
 const P=(edge,s,d)=>{const a=fp[edge],q=fp[(edge+1)%fp.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,[nx,nz]=area>0?[dz,-dx]:[-dz,dx];return [a[0]+dx*s+nx*d,a[1]+dz*s+nz*d]};
 const goto=async(p,yaw=0,pitch=.15,distance=7)=>{await page.evaluate(({p,yaw,pitch,distance})=>{window.__SOLNECHNAYA__.teleport(p);window.__SOLNECHNAYA__.setCamera(yaw,pitch,distance)},{p,yaw,pitch,distance});await page.waitForTimeout(600)};
 await mkdir('reports/screenshots/dec9',{recursive:true});
 for(const year of years){
  await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);let s=await api();check(`${year}: dated house presence retained`,year===1985?!s.buildingIds.includes(b.id):s.buildingIds.includes(b.id));
  const treeIds=await page.evaluate(()=>window.__SOLNECHNAYA__.colliders().map(c=>c.id));
  check(`${year}: photographed conifers have the correct period and clear approaches`,[0,1].every(i=>treeIds.includes('sirenevy10-observed-spruce-'+i)===(year===2025)));
  if(year!==1985){
   const heights={};for(const [name,v] of Object.entries({main:[4,15.5,1.3],basement:[4,30.48,1],outer:[4,30.48,5],side:[7,2.7,1.3]})){
    const p=P(...v);await goto(p);const st=await api();heights[name]=st.y;check(`${year}: ${name} authored access is reachable`,st.free&&st.grounded&&Math.hypot(st.position[0]-p[0],st.position[1]-p[1])<.15);
   }
   check(`${year}: main and side doors share an upper tier above the basement`,Math.abs(heights.main-heights.side)<.01&&heights.main-heights.basement>2.3&&heights.outer-heights.basement>1.2);
   await goto(b.entrances.value[0].position);s=await api();check(`${year}: opposite residential porch retained`,s.free&&s.grounded);
   report.samples.push({year,heights});
  }else report.samples.push({year});
  // Ordinary movement along the pedestrian boulevard remains free.
  await goto([235,445],Math.atan2(4,-22));const before=await api();await page.keyboard.down('w');await page.waitForTimeout(1100);await page.keyboard.up('w');s=await api();check(`${year}: boulevard remains walkable`,s.free&&s.grounded&&Math.hypot(s.position[0]-before.position[0],s.position[1]-before.position[1])>2);
  await goto([267,386],Math.PI/2,.2,9);await page.waitForTimeout(1300);const a=await api(),t=performance.now();await page.waitForTimeout(3000);s=await api();Object.assign(report.samples.at(-1),{wallFps:(s.frames-a.frames)/((performance.now()-t)/1000),generationMs:s.generationMs,settings:s.settings,meshes:s.meshes,triangles:s.triangles,trees:s.trees});
  await page.screenshot({path:`reports/screenshots/dec9/${year}-sirenevy10.png`});
 }
 if(years.length>1)await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 for(const [name,p,look,pitch,dist] of [['main',P(4,15.5,7.8),P(4,15.5,0),.2,7],['basement',P(4,30.48,7.5),P(4,30.48,1),.2,7],['side',P(7,2.7,8),P(7,2.7,1),.2,7],['fort',[279,245],[300,254],.4,14],['fort-overview',[290,249],[300,254],1.2,32],['boulevard-junction',[237,440],[228,475],.9,22],['boulevard-north',[217,576],[207,624],.9,25],['expanded-east',[1155,790],[1180,820],.7,20],['central7',[1015,628],[1010,658],.2,12]]){
  await goto(p,Math.atan2(look[0]-p[0],look[1]-p[1]),pitch,dist);await page.screenshot({path:`reports/screenshots/dec9/2025-${name}.png`});
 }
 for(const [name,begin,end,ms,rise] of [['main',P(4,14.2,5.7),P(4,14.2,1.2),1200,1.1],['basement',P(4,30.48,4.7),P(4,30.48,1),1000,-1.1],['side',P(7,2.7,6.4),P(7,2.7,1.2),1400,1.1]]){
  await goto(begin,Math.atan2(end[0]-begin[0],end[1]-begin[1]));const before=await api();await page.keyboard.down('w');await page.waitForTimeout(ms);await page.keyboard.up('w');const after=await api();report[name+'Walk']={before,after};check(name+': actual movement follows the stair',after.free&&after.grounded&&(rise>0?after.y-before.y>rise:after.y-before.y<rise));
 }
 check('No runtime, empty-buffer or WebGL errors',!report.errors.length&&!report.warnings.length);assert.equal(report.failures.length,0);report.success=true;
}catch(e){report.failure=String(e);console.error(e);process.exitCode=1}
finally{await writeFile(process.env.QA_OUTPUT??'reports/dec9-surfaces-browser.json',JSON.stringify(report,null,2)+'\n');await browser.close()}

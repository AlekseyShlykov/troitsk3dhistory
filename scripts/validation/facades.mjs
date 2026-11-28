// Visual review of both facade sides, entrances and the pavilion; no scene mutation persists.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(process.env.QA_URL??'http://127.0.0.1:5173');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>10);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 await page.evaluate(()=>window.__SOLNECHNAYA__.setYear(2025));
 const data=await page.evaluate(()=>window.__SOLNECHNAYA__.data);
 await fs.mkdir('reports/screenshots',{recursive:true});
 for(const number of (process.env.QA_HOUSES??'6,8,10,12,14').split(',').map(Number)) {
  const b=data.buildings.find(b=>b.address==='Солнечная улица, '+number);
  const c=b.footprint.reduce((s,p)=>[s[0]+p[0]/b.footprint.length,s[1]+p[1]/b.footprint.length],[0,0]);
  const edges=b.footprint.map((a,i)=>{const p=b.footprint[(i+1)%b.footprint.length],len=Math.hypot(p[0]-a[0],p[1]-a[1]);let n=[-(p[1]-a[1])/len,(p[0]-a[0])/len];if((a[0]-c[0])*n[0]+(a[1]-c[1])*n[1]<0)n=n.map(v=>-v);return {mid:[(a[0]+p[0])/2,(a[1]+p[1])/2],n,len};});
  for(const side of ['west','east']) {
   const edge=edges.filter(e=>side==='west'?e.n[0]<-.6:e.n[0]>.6).sort((a,b)=>b.len-a.len)[0];
   const {mid,n}=edge;
   await page.evaluate(async({mid,n})=>{await window.__SOLNECHNAYA__.teleport([mid[0]+n[0]*38,mid[1]+n[1]*38]);window.__SOLNECHNAYA__.setCamera(Math.atan2(-n[0],-n[1]),-.12,8);},{mid,n});
   await page.waitForTimeout(300);await page.screenshot({path:`reports/screenshots/facade-${number}-${side}.png`});
  }
 }
 await page.evaluate(()=>{window.__SOLNECHNAYA__.teleport([-42,116]);window.__SOLNECHNAYA__.setCamera(1.4,-.05,8);});
 await page.waitForTimeout(300);await page.screenshot({path:'reports/screenshots/pavilion-12a.png'});
 for(const id of ['1139282793','1139282794']) {
  const b=data.buildings.find(b=>b.id==='osm-way-'+id),a=b.footprint[0],p=b.footprint[1],len=Math.hypot(p[0]-a[0],p[1]-a[1]);let n=[-(p[1]-a[1])/len,(p[0]-a[0])/len];
  const c=b.footprint.reduce((s,p)=>[s[0]+p[0]/b.footprint.length,s[1]+p[1]/b.footprint.length],[0,0]),mid=[(a[0]+p[0])/2,(a[1]+p[1])/2];if((mid[0]-c[0])*n[0]+(mid[1]-c[1])*n[1]<0)n=n.map(v=>-v);
  await page.evaluate(({mid,n})=>{window.__SOLNECHNAYA__.teleport([mid[0]+n[0]*12,mid[1]+n[1]*12]);window.__SOLNECHNAYA__.setCamera(Math.atan2(-n[0],-n[1]),.06,5);},{mid,n});
  await page.waitForTimeout(300);await page.screenshot({path:'reports/screenshots/north-utility-'+id+'.png'});
 }
 console.log('Saved facade views, northern utility buildings and pavilion neighbourhood.');
} finally {await browser.close();}

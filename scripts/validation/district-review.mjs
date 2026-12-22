import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const url=process.env.QA_URL??'http://127.0.0.1:4216/';
const district=process.argv.includes('--district');
const edge=process.argv.includes('--forest');
const sites=process.argv.includes('--sites');
const courts=process.argv.includes('--courts');
const central=process.argv.includes('--central');
const green=process.argv.includes('--green');
const dir=(district?'.local/d23/':edge?'.local/d22/':sites?'.local/d21/':green?'.local/g85/':central?'.local/c17/':courts?'.local/south16/':'.local/d16/')+(process.env.QA_NAME??'qa');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,
 args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const report={checks:[],chrome:browser.version(),viewport:{width:1440,height:900},cpu:os.cpus()[0].model,ram:os.totalmem()/2**30,errors:[],views:[]};
try{
 const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name)};
 const page=await browser.newPage({viewport:report.viewport});
 page.setDefaultTimeout(180000);
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(/WebGL: INVALID|GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text())});
 await page.goto(url);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().ready,undefined,{polling:250});
 const init=await page.evaluate(()=>{const a=window.__SOLNECHNAYA__;a.dismissIntro();return {readyMs:Math.round(performance.now()),settings:a.state().settings,renderer:a.diagnostics().renderer}});
 Object.assign(report,init);


 // Coordinate, heading, distance, camera height, aim height and optional year.
 const views=district?[
  ['kvant',419,947,1.22,42,6.6,8.7],['kvantwide',437,960,1.43,72,29,6,2025],
  ['school',669,643,-.45,22,6,1.25],['crossing',663,714,.69,21,5,1.2,2025],
  ['les',713,880,-.56,14,16,1.6,2025],['sport',794,514,.7,24,14,1.3,2025],
  ['ramp',15,343,2.13,18,3.8,.7],['turn',15,343,2.66,9,38,0,2025],
  ['oct8',70,332,-2.53,21,5,2],['lane',87,286,2.19,29,4,1.4],
  ['fork',-65,231,2.94,28,5,1.2],['forkEnd',-27,59,-.23,22,4,1,2025],
  ['stop',35.9,471.6,-.97,22,4.7,1.3],['institute',612,1327,.38,26,6,1.3],
  ['academic',842,1751,.46,48,7.5,6.3],['residence',767,1742,-.33,66,21,16],
  ['red',875,1688,2.98,39,9,5],['field',804,1747,1.21,46,16,2,2005]
 ]:edge?[
  ['trail',85,1350,-.8,13,3,1.7],['clearing',130,1260,-.82,160,195,3],
  ['grove',150,327,2.06,10,2,1.2],['pioneer',848,891,3.05,19,4,1.4,2025],
  ['drive',850,905,-.86,23,2.8,1.45,2025],['aerial',848,891,0,9,47,0,2025],
  ['tech',406,1219,3.1,22,3.3,2,2025],['historic',406,1219,.85,19,3.3,2,2005],
  ['volley',364,1196,-.65,14,5,1.4,2025],['play31',527,1427,1.14,18,4,1,2025],
  ['play29',508,1343,.2,18,5,1.6,2025],['nursery',406,1426,-1.2,38,10,5,2025],
  ['gate',310,1144,-.97,13,2.5,1.5,2025],['walk',845,918,2.25,10,3,1.5,2025]
 ]:sites?[
  ['book',325,21,1.37,12,2.6,2.4],['arcade',252,-25,1.35,11,2.7,2.3],
  ['stairs',274,155,-2.94,14,4,3.2],['s15',233,337,-1.76,16,3,1.6],
  ['s6',357,320,2.84,16,3.1,2.4],['s13',196,281,3.34,17,5,2.3,2005],
  ['play13',235,279,1.7,17,6,1.6,2005],['play13',235,279,1.7,17,6,1.6,2025],
  ['s10',276,371,1.38,15,3,1.8,2025],['o4',24,321,-.94,12,3,1.5,2025],
  ['court',689,273,1.3,24,17,1,2005],['rink',129,-128,-.8,62,54,1,2025],
  ['o9a',251,826,-.99,23,4,2,2005],['o19',390,1113,-.98,21,7,5,2005],['o7',132,819,2.2,28,8,7,2025],
  ['o18',873,1687,3.36,44,12,5,1985],['s6door',328,308,3.42,10,2.7,2.1,2025],
 ]:green?[
  ['clinic',143,706,-.981,18,3.8,3.8,2005],['clinic',143,706,-.981,18,3.8,3.8,2025],
  ['sol',43,-62,-.31,26,4,2,1985],['october',57,474,.6,28,5,2,1985],
  ['grove',144,4,.78,34,11,2,1985],['boulevard',271,247,2.95,30,4,2,1985],
  ['central',583,206,.69,28,4,2,1985],['school',618,660,.7,24,4,2,1985],
  ['gates',693,429,-2.44,12,4,1,1985],['nursery',662,425,2.24,52,55,1,1985],
  ['sports',822,661,2.3,25,4,2,1985],['institute',858,401,1.3,31,9,1,1985],
  ['pioneer',889,880,-.86,23,4,1.8,1985],['forest',480,25,.61,60,78,3,1985],
 ]:central?[
  ['stairs',219,-108,-1.89,13,3.8,1.3],['play',203,-136,-.6,22,10,1],
  ['yard',201,-127,2.4,29,44,0,2025],['thirty',177,-202,2.35,22,8,2],
  ['market',430,62,.42,17,3.6,2.2],['grocery',431,73,-.84,16,3,2,1985],['twentySix',361,92,-2.36,26,6,6],
  ['eighteen',465,117,2.21,24,7,3,2025],['towers',489,201,-1.2,38,10,8],
  ['service',480,191,2.3,14,4,1,2025],['east',571,278,.04,38,11,2],
  ['fourteen',592,298,1.57,17,4.4,2,2025],['annex',558,365,-1.5,15,5,3,2025],
  ['house3',202,21,-1.33,21,6,2,2025],['baytik',252,101,-1.33,19,4,2,2005],
  ['ramp5',235,98,1.44,15,4,1,2025],['bed',268,175,-1.15,15,4.4,1],
  ['stops',608,247,-.3,22,5,1.3],['grove',204,-249,2.55,26,6,1,2025],
  ['school',946,648,-.23,18,4,1,2025],['romashka',746,422,-.86,22,5,2]
 ]:courts?[
  ['sun2',114,-226,-2.36,22,6,1],['sun4',71,-172,-2.41,19,3.8,1],
  ['sun6',32,-91,-1.69,23,8,1],['sun8',23,1,-1.76,19,4,1],
  ['sun14',-43,170,1.35,22,6,1],['grade',25,-43,-2.45,22,5,1],
  ['ramp',132,-239,-2.42,12,2.1,.85,2025],['lane',-46,170,2.94,15,2,1.25,2025],
  ['corner',43,-140,-1.47,20,28,0,2025],['curb',75.4,-165.8,-2.3,6,1.6,.15,2025]
 ]:[
  ['circle',118,-313,2.1,62,81,0],['junction',109,-309,2.22,26,3.8,1.3],
  ['sol13',-99,176,-1.8,34,6.3,4],['garages',-199,139,-2.14,20,4,1.7],
  ['ran',-12,500,-1.2,68,22,6],['ran-entry',-8,501,-1.46,14,2.4,2.6,2005],
  ['sir11',259,182,-1.8,26,3.5,4],['sir6',339,314,2.77,34,11,5],
  ['post',236,322,-1.79,22,4,3.1,2005],['sir10',275,386,1.4,24,4,4,2025],
  ['oct1',-76,359,-.84,58,18,19,2025],['oct2',-18,256,2.19,21,5,4,2025],
  ['oct4',15,312,-1.05,27,9,5,2025],['oct8',75,326,-2.56,22,5,4,2025],
  ['oct10',120,286,-2.52,18,4,3,2025],['drive',318,320,-.25,12,4,.2,2025],
  ['bend',353,329,.98,9,2.1,.3,2025],['cross',-83,134,-1.3,12,3,.1,2025]
 ];
 for(const year of (process.env.QA_YEARS||'2025,2005,1985').split(',').map(Number)){
   await page.evaluate(y=>window.__SOLNECHNAYA__.setYear(y),year);
   const ids=await page.evaluate(()=>window.__SOLNECHNAYA__.state().buildingIds);
   check('shop '+year,ids.includes('osm-way-503207700')===(year===2025));
   check('hospital '+year,ids.includes('osm-way-47450739'));
   check('garage '+year,ids.includes('reference-metal-0')===(year!==2025));
   if(district){
     check('Kvant '+year,ids.includes('osm-way-144276424')===(year===2025));
     check('motor pool '+year,ids.includes('reference-autobase-shed-0')===(year<2025));
     for(const id of ['153024267','391339151'])check('square '+id+' '+year,ids.includes('osm-way-'+id)===(year===2025));
   }
   if(central){
     check('grocery '+year,ids.includes('osm-way-144329570'));
     check('towers '+year,ids.includes('osm-way-44104627')===(year!==1985));
     const stops=await page.evaluate(y=>window.__SOLNECHNAYA__.data.environment.busStops.filter(s=>s.id.startsWith('c17-')&&s.from<=y&&s.to>=y).length,year);
     check('Central stops '+year,stops===({1985:2,2005:4,2025:7})[year]);
   }
   if(courts){
     const result=await page.evaluate(y=>{
       const a=window.__SOLNECHNAYA__,w=a.data;
       const entries=[...w.roads,...w.environment.paths].filter(r=>/^(south-entry-441046(17|25)|observed-entry-(11696765[01]|44104608))-/.test(r.id));
       const profiles=entries.map(r=>{
         const period=r.periods.find(p=>p.year===y);
         const [,start,end]=period.points;
         const n=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])*10);
         const samples=Array.from({length:n+1},(_,i)=>a.groundAt(...start.map((x,j)=>x+(end[j]-x)*i/n)));
         const jumps=samples.slice(1).map((v,i)=>Math.abs(v-samples[i]));
         return {id:r.id,maxJump:Math.max(...jumps),atDrive:Math.max(...jumps.slice(-37))};
       });
       return {year:y,profiles,parked:a.vehicles().filter(v=>v.parking?.startsWith('yards-')).length};
     },year);
     (report.courts??=[]).push(result);
     check('all doors '+year,result.profiles.length===17&&result.profiles.every(p=>Number.isFinite(p.maxJump)));
     if(year===2025)check('cars in bays',result.parked>0);
     console.log('Approaches',year,result.parked,Math.max(...result.profiles.map(p=>p.atDrive)));
   }
   for(const [name,x,z,yaw,distance,height,target] of views.filter(v=>(!v[7]||v[7]===year)&&(!process.env.QA_FILTER||new RegExp(process.env.QA_FILTER).test(v[0])))){
    const handle=await page.evaluateHandle(([x,z,yaw,distance,height,target])=>{
      const a=window.__SOLNECHNAYA__,s=a.scene;
      a.teleport([x-Math.sin(yaw)*(distance+3),z-Math.cos(yaw)*(distance+3)]);a.setCamera(yaw,.12,4);
      const ground=a.groundAt(x,z);
      return s.onBeforeRenderObservable.add(()=>{
        const cam=s.activeCamera;
        cam.position.set(x-Math.sin(yaw)*distance,ground+height,z-Math.cos(yaw)*distance);
        cam.setTarget(cam.position.clone().set(x,ground+target,z));
      });
    },[x,z,yaw,distance,height,target]);
    // Shader compilation and initial GPU upload can outlast a fixed delay.
    const warm=await page.evaluate(()=>window.__SOLNECHNAYA__.state().frames);
    await page.waitForFunction(f=>window.__SOLNECHNAYA__.state().frames>=f+6,warm);
    await page.waitForTimeout(500);
    const start=await page.evaluate(()=>[performance.now(),window.__SOLNECHNAYA__.state().frames]);
    await page.waitForTimeout(Number(process.env.QA_SAMPLE_MS??1200));
    const sample=await page.evaluate(([t,f])=>{
      const a=window.__SOLNECHNAYA__.state();
      return {year:a.year,wallFps:+(1000*(a.frames-f)/(performance.now()-t)).toFixed(1),drawCalls:a.drawCalls,prepared:a.groundTimings.prepared,triangles:a.triangles,generationMs:Math.round(a.generationMs)};
    },start);
    assert.equal(sample.year,year);
    assert.ok(sample.wallFps>0 && sample.drawCalls>0);
    assert.equal(sample.prepared,1,'Run against a production build with prepared terrain');
    report.views.push({name,...sample});
    await page.screenshot({path:dir+'/'+year+'-'+name+'.jpg',quality:94,style:'#toast,.onboarding,header,.timeline,.map-panel,.walk-hint{visibility:hidden!important}'});
    await handle.evaluate(o=>o.remove());await handle.dispose();
    console.log(year,name,sample.wallFps);
   }


 }
 assert.deepEqual(report.errors,[]);
}finally{await writeFile(dir+'/results.json',JSON.stringify(report,null,2)+'\n');await browser.close();}

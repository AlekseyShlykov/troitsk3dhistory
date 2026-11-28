import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
const base='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'pipe'});
let browser;const result={checks:[],errors:[],date:new Date().toISOString(),success:false};
const check=(name,value)=>{assert.ok(value,name);result.checks.push(name);};
try {
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();
 page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(base+'/research.html');await page.waitForSelector('#inventory tr');
 await page.locator('#building-search').fill('12А');await page.locator('#inventory button').click();
 const info=page.locator('#selected-info');
 check('Manual pavilion has no fabricated OSM way-0 link',await info.locator('a[href*="openstreetmap.org/way/"]').count()===0);
 check('Manual pavilion exposes Overture source and approximate-geometry note',await info.locator('a[href*="overturemaps.org"]').count()===1&&(await info.textContent()).includes('Контур и детали интерпретированы'));
 check('Manual pavilion explains missing historical-period coverage',(await info.textContent()).includes('Показано только для 2025'));
 await page.locator('#building-search').fill('Солнечная улица, 10');await page.locator('#inventory button').click();
 check('OSM tower keeps its actual footprint link',await info.locator('a[href="https://www.openstreetmap.org/way/44104622"]').count()===1);
 await page.goto(base);await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>30);await page.evaluate(()=>window.__SOLNECHNAYA__.dismissIntro());
 check('Final production game starts without runtime errors',result.errors.length===0);
 result.success=true;
} finally {if(browser)await browser.close();server.kill('SIGTERM');await fs.writeFile('reports/metadata-results.json',JSON.stringify(result,null,2));console.log(result);}

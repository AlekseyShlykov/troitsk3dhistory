/** Extract actual surviving posts (after obstacle checks) from the
 * game. The standalone review has no dependencies or reference imagery. */
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

import {roadsAt,landmarksAt} from '../../src/timeline/environment.ts';
const years=[2025,2005,1985],read=async p=>JSON.parse(await fs.readFile(p,'utf8'));

/** Take the actual lamps, buildings and edited roads. North is up.
 * The compact SVG paths are rounded only for this diagram. */
export async function lightingFrame(page,year){
  const {roads,environment,buildings,lights,total,ids}=await page.evaluate(()=>{
    const api=window.__SOLNECHNAYA__,s=api.state(),{roads,buildings,environment:e}=api.data;
    return {roads,environment:{paths:e.paths,landmarks:e.landmarks,removed_ids:e.removed_ids},
      buildings:buildings.map(({id,footprint})=>({id,footprint})),lights:api.streetLamps(),
      total:s.atmosphere.lamps,ids:s.buildingIds};
  });
  const shape=points=>'M'+points.map(([x,z])=>Math.round(x)+','+Math.round(-z)).join(' ');
  const data={roads,environment},routes=roadsAt(data,year);
  for(const l of landmarksAt(data,year))if(l.kind==='globe-lamp')lights.push({...l,style:'twin',basis:'boulevard'});
  assert.equal(total,lights.length);
  return {year,total,buildings:ids.length,
    blocks:buildings.filter(b=>ids.includes(b.id)).map(b=>shape(b.footprint)+'Z').join(''),
    streets:routes.filter(r=>r.width>=4).map(r=>shape(r.points)).join(''),
    paths:routes.filter(r=>r.width<4).map(r=>shape(r.points)).join(''),
    lights:lights.map(l=>[l.style,l.basis,...l.position.map(v=>+v.toFixed(1))])};
}

export async function renderMap(browser,dir){
    const target='reports/street-lighting.html',frames=await read(dir+'/lamp-map.json');
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const {groups}=await read('data/processed/evidence/street-lighting.json');
    const {evidence}=await read('public/data/world.json');
    const sources=Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,g.references.map(r=>[
      r.url.includes('trv.trovant.ru')?r.title:r.yearNote?'Commons · загружено в 2013':(r.url.includes('pastvu')?'PastVu':'Панорама')+' · '+r.year+(r.year2&&r.year2!==r.year?'–'+r.year2:''),r.url])]));
    for(const id of ['october-panorama-2025','expansion-panorama-2025'])sources[id]=[['Панорама · 2025',evidence.find(e=>e.id===id).url]];
    for(const f of Object.values(frames))for(const [,basis] of f.lights)assert.ok(sources[basis],basis);
    const template=await fs.readFile('scripts/generators/street-lighting.template.html','utf8');
    await fs.writeFile(target,template.replace('/*MODEL*/',()=>JSON.stringify({frames,sources}).replaceAll('<','\\u003c')));
    await page.goto(pathToFileURL(resolve(target)).href);
    for(const y of years){
      await page.locator('[data-year="'+y+'"]').click();
      assert.equal(await page.locator('#lamps circle').count(),frames[y].total);
      await page.locator('#styles button').first().click();
      assert.equal(await page.locator('#styles button[aria-pressed=true]').count(),1);
      assert.ok(await page.locator('#lamps circle').evaluateAll(els=>els.some(e=>+e.style.opacity<1)&&els.some(e=>+e.style.opacity===1)));
      await page.locator('#lamps circle').last().dispatchEvent('click');
      assert.ok(await page.locator('#refs a').count()>0);
      await page.locator('[data-year="'+y+'"]').click();
      await page.screenshot({path:dir+'/map-'+y+'.png',fullPage:true});
    }
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
    assert.deepEqual(errors,[]);
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{await renderMap(browser,process.argv[2]??'.local/lighting/after');}finally{await browser.close();}
}

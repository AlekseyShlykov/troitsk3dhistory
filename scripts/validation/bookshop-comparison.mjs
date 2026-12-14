/** A local, portable comparison of actual WebGL renders. No source photographs. */
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

export async function renderComparison(browser,dir){
  const years=[1985,2005,2025],views={overview:'Сверху',court:'С площади',stage:'У сцены',west:'К амфитеатру',shop:'К переходу'};
  const images={};
  for(const key of Object.keys(views))for(const year of years){
    const id=key+'-'+year;
    images[id]='data:image/jpeg;base64,'+await fs.readFile(dir+'/'+id+'.jpg','base64');
  }
  const file='reports/screenshots/bookshop-square.html';
  await fs.mkdir('reports/screenshots',{recursive:true});
  await fs.writeFile(file,`<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Троицк · Площадь у Книжника</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#11201f;color:#f5efdf;font:16px/1.48 system-ui,sans-serif}
main{width:min(1160px,96%);margin:2vh auto}header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
small{font-size:11px;color:#c5d6c6;letter-spacing:2px;text-transform:uppercase}h1{font:500 clamp(26px,3.8vw,46px) Georgia,serif;margin:3px 0}
nav{margin:12px 0;justify-content:start;gap:5px}label,button,select{font:inherit;font-size:14px;color:inherit}select,button{padding:7px 12px;border:1px solid #536963;background:#1a302c;border-radius:6px;cursor:pointer}
button[aria-pressed=true]{color:#102320;background:#e6c58e;border-color:#e6c58e}select{font-weight:bold;font-variant-numeric:tabular-nums}label select{margin-left:5px}
figure{margin:0;position:relative;overflow:hidden;border-radius:8px;aspect-ratio:8/5;width:100%;background:#213533;--x:50%}
figure img,input{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#left{clip-path:inset(0 calc(100% - var(--x)) 0 0)}
input{margin:0;opacity:0;cursor:ew-resize;pointer-events:auto;touch-action:pan-y}
figure:focus-within{outline:2px solid #efcc84;outline-offset:3px}
i{position:absolute;left:var(--x);height:100%;width:2px;background:#fff2cf;box-shadow:0 0 5px #122a28}
i:after{content:'↔';position:absolute;top:50%;transform:translate(-50%,-50%);border-radius:100%;font:24px/42px sans-serif;text-align:center;width:42px;background:#fff2cf;color:#132625}
b{position:absolute;top:12%;border-radius:4px;padding:4px 11px;background:#0e1e1be6;font-size:clamp(14px,2vw,24px)}
#a{left:3%}#b{right:3%}footer{margin-top:12px;font-size:13px;color:#c3d6c8}p{margin:0}a{color:#e6c58e}
@media(min-width:1000px){main{width:min(1160px,96%,max(900px,120vh))}}@media(max-width:600px){button,select{padding:6px 8px}main{width:94%}label{font-size:13px}i:after{font:20px/32px sans-serif;width:32px}}
</style>
<main><header><div><small>Троицк · Сиреневый бульвар</small><h1>Площадь у Книжника</h1></div>
<div><label>Слева<select id="first"></select></label> <label>Справа<select id="second"></select></label></div></header>
<nav aria-label="Ракурс"></nav>
<figure><img id="right" alt=""><img id="left" alt=""><i></i><b id="a"></b><b id="b"></b><input type="range" min="0" max="100" value="50" aria-label="Граница сравнения"></figure>
<footer><p>Перетаскивайте границу или нажимайте стрелки. Можно выбрать два года и ракурс.</p>
<p>Кадры 3D-реконструкции. Размеры и расположение деталей приблизительные.</p></footer>
</main>
<script>
const views=${JSON.stringify(views)},images=${JSON.stringify(images)},years=${JSON.stringify(years)};
const get=s=>document.querySelector(s),first=get('#first'),second=get('#second'),slider=get('input');
let camera='overview';
function draw(){
  for(const [side,label,year] of [['#left','#a',first.value],['#right','#b',second.value]]){
    get(side).src=images[camera+'-'+year];get(side).alt=views[camera]+' · '+year;get(label).textContent=year;
  }
  for(const btn of document.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.value===camera));
  slider.oninput();
}
for(const [select,initial] of [[first,2005],[second,2025]]){
  for(const y of years)select.add(new Option(y,y,false,y===initial));
  select.onchange=()=>{
    if(first.value===second.value)(select===first?second:first).value=select.dataset.old;
    first.dataset.old=first.value;second.dataset.old=second.value;draw();
  };
  select.dataset.old=select.value;
}
for(const [id,title] of Object.entries(views)){
  const b=document.createElement('button');b.value=id;b.textContent=title;b.onclick=()=>{camera=id;draw()};get('nav').append(b);
}
slider.oninput=()=>{
  get('figure').style.setProperty('--x',slider.value+'%');
  get('#a').hidden=+slider.value<16;get('#b').hidden=+slider.value>84;
};
draw();
</script></html>`);
  const page=await browser.newPage({viewport:{width:1280,height:940}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.screenshot({path:dir+'/comparison.jpg',quality:90});
  for(const y of years){
    await page.selectOption('#first',String(y));
    for(const key of Object.keys(views)){
      await page.locator('button[value="'+key+'"]').click();
      await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
      assert.equal(await page.textContent('#a'),String(y));
      assert.notEqual(await page.textContent('#b'),String(y));
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.focus('input');await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('input'),'51');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();
}

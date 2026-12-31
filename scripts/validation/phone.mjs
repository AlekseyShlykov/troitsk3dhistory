// The page on a phone: touches, the joystick, the ways of moving, the years, the menu. Chrome plays the phone.
//   node scripts/validation/phone.mjs [address] [--out report.json]
// `address`: the folder of the site, by default a local copy of dist on port 4323. SHOTS: a folder for pictures.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)('@playwright/test');
const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:undefined,shots=process.env.SHOTS;
const site=(args.find(a=>a.startsWith('http'))??'http://127.0.0.1:4323/').replace(/\/?$/,'/');
const results=[],trouble=[];
const check=(name,ok,seen)=>{results.push({name,ok:!!ok,seen});console.log(ok?'✓':'✗',name,seen===undefined?'':JSON.stringify(seen));};
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:390,height:760},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'ru-RU',
  userAgent:'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36'});
const page=await context.newPage();page.setDefaultTimeout(60000);const wire=await context.newCDPSession(page);await wire.send('Network.enable');
let bytes=0;wire.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength;});
page.on('pageerror',e=>trouble.push('error '+e.message.slice(0,300)));
// Comments live on a server that a static site does not have.
page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))trouble.push(r.status()+' '+r.url());});
const shot=name=>shots?page.screenshot({path:path.join(shots,name+'.jpg'),type:'jpeg',quality:80,scale:'css'}):undefined;
const fingers=(type,...points)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id=1])=>({x,y,id}))});
const now=()=>page.evaluate(()=>{const s=__SOLNECHNAYA__.state();return {at:s.position,y:s.y,speed:s.speed,yaw:s.camera.yaw,walk:s.animation.state,riding:s.riding,flight:s.flight.mode,year:s.year,sight:s.sight};});
const wait=ms=>page.waitForTimeout(ms),settled=()=>page.waitForFunction(()=>__SOLNECHNAYA__.state().settled);
const apart=(a,b)=>Math.hypot(a.at[0]-b.at[0],a.at[1]-b.at[1]);
const middle=async selector=>{const b=await page.locator(selector).boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
const inside=()=>page.evaluate(()=>{const [w,h]=[innerWidth,innerHeight],all=['.timeline','#radio-toggle','#phone-menu-toggle','#joystick','#modes','#current-street'].map(q=>document.querySelector(q).getBoundingClientRect());
  return all.every(r=>r.width&&r.left>=0&&r.top>=0&&r.right<=w+.5&&r.bottom<=h+.5)&&!all.some((a,i)=>all.some((b,j)=>j>i&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))&&document.documentElement.scrollWidth<=w;});

const begun=Date.now();await page.goto(site);
await page.waitForFunction(()=>window.__SOLNECHNAYA__&&!document.querySelector('#loading'));
const start={seconds:+((Date.now()-begun)/1000).toFixed(1),megabytes:+(bytes/1e6).toFixed(1)};
const picture=await page.evaluate(()=>{const s=__SOLNECHNAYA__.state(),e=__SOLNECHNAYA__.scene.getEngine(),big=e.getLoadedTexturesCache();
  // A picture that was given up before it reached the graphics card would be black.
  const send=e.updateDynamicTexture;window.__EMPTY__=0;e.updateDynamicTexture=function(t,source,...rest){if(source.width<2)window.__EMPTY__++;return send.call(this,t,source,...rest);};
  return {dots:e.getRenderWidth()*e.getRenderHeight(),shadows:s.settings.shadows,metres:s.settings.renderDistance,textures:big.length};});
check('opens for fingers, with a picture that a phone can fill',picture.dots<.85e6&&picture.dots>.4e6&&!picture.shadows&&picture.metres<=220,{...start,...picture});
await shot('intro');await page.tap('#onboarding-next');await settled();
check('only the years, the radio, the street, the joystick, the ways of moving and the menu are on the screen',await inside()&&!await page.isVisible('#map-panel')&&!await page.isVisible('.tools'));
await shot('street');
const [x,y]=await middle('#joystick');let was=await now(),is;
// First of all, along the open street: later a parked car may stand in the way.
await page.tap('[data-mode=bike]');was=await now();await fingers('touchStart',[x,y]);await fingers('touchMove',[x,y-60]);await wait(1300);is=await now();await shot('bike');
check('the bicycle rides',is.riding&&is.speed>15,{speed:+is.speed.toFixed(1)});await fingers('touchEnd');
await page.tap('[data-mode=run]');await wait(700);was=await now();
await fingers('touchStart',[x,y]);await fingers('touchMove',[x,y-60]);await wait(1300);is=await now();
check('the joystick pushed forward runs',is.speed>6.5&&is.walk==='run'&&apart(was,is)>4,{speed:+is.speed.toFixed(1)});
await fingers('touchMove',[x,y-24]);await wait(900);is=await now();check('pushed half as far it walks',is.speed>1.5&&is.speed<4.6&&is.walk==='walk',{speed:+is.speed.toFixed(1)});
was=is;await fingers('touchMove',[x+60,y]);await wait(700);is=await now();check('pushed to the side it turns on the spot',is.yaw-was.yaw>.7&&is.speed<.4,{turned:+(is.yaw-was.yaw).toFixed(2)});
await fingers('touchMove',[x,y-60]);await wait(700);was=await now();
await fingers('touchStart',[x,y-60],[300,300,2]);for(let i=1;i<=8;i++)await fingers('touchMove',[x,y-60],[300-i*14,300,2]);is=await now();
check('another finger looks around without stopping the run',is.yaw-was.yaw<-.3&&is.speed>5,{turned:+(is.yaw-was.yaw).toFixed(2),speed:+is.speed.toFixed(1)});
await fingers('touchEnd');await wait(500);is=await now();check('letting go stops',is.speed<.3);
await page.tap('[data-mode=fly]');await fingers('touchStart',[x,y]);await fingers('touchMove',[x,y-60]);
await page.waitForFunction(()=>__SOLNECHNAYA__.state().flight.mode==='flying');await wait(4500);is=await now();await shot('fly');
const high=is.y-await page.evaluate(([x,z])=>__SOLNECHNAYA__.groundAt(x,z),is.at);
check('the flight takes its height by itself and keeps it',is.flight==='flying'&&is.speed>20&&high>22&&high<60,{speed:+is.speed.toFixed(1),height:Math.round(high)});await fingers('touchEnd');
await page.tap('[data-mode=bike]');await page.waitForFunction(()=>__SOLNECHNAYA__.state().riding,undefined,{timeout:25000});check('choosing the bicycle in the air lands first',(await now()).flight==='ground');
await page.tap('[data-mode=run]');check('and on foot again',!(await now()).riding&&await page.getAttribute('[data-mode=run]','aria-checked')==='true');
for(const year of [1985,2005,2025]){
  was=await now();const from=Date.now();await page.tap(`[data-year="${year}"]`);await page.waitForFunction(y=>__SOLNECHNAYA__.state().year===y&&__SOLNECHNAYA__.state().ready,year);await wait(150);is=await now();
  check('a touch opens '+year+' in the same place',is.year===year&&apart(was,is)<25,{seconds:+((Date.now()-from)/1000).toFixed(1)});await shot(String(year));
}
await settled();check('no picture was lost on the way through the years',await page.evaluate(()=>window.__EMPTY__===0));
const radio=()=>page.evaluate(()=>[__SOLNECHNAYA__.state().radio.on,document.querySelector('#radio-toggle').getAttribute('aria-pressed')].join());
await page.tap('#radio-toggle');await page.waitForFunction(()=>document.querySelector('#toast').textContent.startsWith('Радио · '));const on=await radio();await shot('radio');await page.tap('#radio-toggle');await wait(200);
check('the radio plays at a touch and stops at another',on==='true,true'&&await radio()==='false,false',await page.evaluate(()=>__SOLNECHNAYA__.state().radio.current));
await page.tap('#phone-menu-toggle');await wait(200);await shot('menu');
const menu=await page.evaluate(()=>{const r=document.querySelector('#phone-menu').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight+.5;});
await page.tap('#phone-menu button:text-is("Карта")');await wait(400);await shot('map');check('the menu opens the map over the whole screen',menu&&await page.isVisible('#minimap')&&!await page.isVisible('#joystick'));
was=await now();const map=await page.locator('#minimap').boundingBox();await page.touchscreen.tap(map.x+map.width*.55,map.y+map.height*.5);await wait(300);await settled();is=await now();
check('a touch of the map leads there',apart(was,is)>200&&!await page.isVisible('#map-panel'),{metres:Math.round(apart(was,is))});
for(const [name,box] of [['Время и погода','#climate-dialog'],['Добавить фото','#photo-dialog'],['Настройки','#settings-dialog'],['О проекте','#help-dialog']]){
  await page.tap('#phone-menu-toggle');await page.tap(`#phone-menu button:text-is("${name}")`);await wait(150);
  const fits=await page.evaluate(q=>{const d=document.querySelector(q),r=d.getBoundingClientRect();return d.open&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth;},box);
  await shot(box.slice(1));check('«'+name+'» opens and fits',fits);await page.locator(box+' [data-close]').tap();
}
await page.tap('#phone-menu-toggle');await page.tap('#phone-menu button:has-text("Дом рядом")');await wait(300);await shot('house');check('the card of a house opens',await page.isVisible('#inspector'));await page.tap('#inspector-close');
await page.setViewportSize({width:760,height:340});await wait(700);await shot('side');
const wide=await page.evaluate(()=>{const e=__SOLNECHNAYA__.scene.getEngine();return +(e.getRenderWidth()/e.getRenderHeight()).toFixed(2);});
check('turned on its side everything finds its place',await inside()&&Math.abs(wide-760/340)<.03,{wide});
await page.tap('#phone-menu-toggle');await wait(150);await shot('side-menu');await page.keyboard.press('Escape');
check('nothing is wrong on the graphics card',await page.evaluate(()=>__SOLNECHNAYA__.scene.getEngine()._gl.getError()===0));
// A phone takes the graphics card away from a page that is left for another application.
await page.evaluate(()=>{const e=__SOLNECHNAYA__.scene.getEngine(),lose=e._gl.getExtension('WEBGL_lose_context');window.__EMPTY__=0;lose.loseContext();setTimeout(()=>lose.restoreContext(),400);});
await wait(1500);await settled();await wait(500);await shot('again');
const colours=await page.evaluate(async data=>{const image=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+data)).blob()),c=new OffscreenCanvas(image.width,image.height).getContext('2d');c.drawImage(image,0,0);const d=c.getImageData(0,0,image.width,image.height).data;let black=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]<24)black++;return +(black/(d.length/4)).toFixed(3);},(await page.screenshot({type:'jpeg',scale:'css'})).toString('base64'));
check('the city comes back after the graphics card was taken away',colours<.05,{black:colours});
{
  const mouse=await browser.newPage({viewport:{width:1280,height:720}});await mouse.goto(site);await mouse.waitForFunction(()=>window.__SOLNECHNAYA__&&!document.querySelector('#loading'),undefined,{timeout:60000});
  const usual=await mouse.evaluate(()=>({joystick:!!document.querySelector('#joystick'),map:document.querySelector('#map-panel').getBoundingClientRect().width>100,metres:__SOLNECHNAYA__.state().settings.renderDistance,shadows:__SOLNECHNAYA__.state().settings.shadows}));
  check('with a mouse the page is as before',!usual.joystick&&usual.map&&usual.metres===500&&usual.shadows,usual);await mouse.close();
}
check('no errors in the browser',!trouble.length,trouble.length?[...new Set(trouble)].slice(0,8):undefined);
const failed=results.filter(r=>!r.ok).length;
if(out)fs.writeFileSync(out,JSON.stringify({date:new Date().toISOString().slice(0,10),site,browser:'Chrome '+browser.version(),screen:'390 × 760 and 760 × 340, three dots a point, touches',note:'Chrome plays the phone. No real phone has been tried.',results},null,1)+'\n');
console.log(failed?failed+' failed':'all '+results.length+' passed');
await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(failed?1:0);

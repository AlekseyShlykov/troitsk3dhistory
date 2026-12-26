// The VR page in a real browser, with a headset made of JavaScript (headset.js) and without one.
//   node scripts/validation/vr.mjs [address] [--one-pass] [--out report.json]
// `address`: the folder of the site, by default a local copy of dist on port 4323.
// `--one-pass`: both eyes in one pass, as in a Quest; drawn by the processor and therefore slow.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('@playwright/test');
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),onePass=args.includes('--one-pass'),out=args.includes('--out')?args[args.indexOf('--out')+1]:undefined;
const site=(args.find(a=>a.startsWith('http'))??'http://127.0.0.1:4323/').replace(/\/?$/,'/'),shots=process.env.SHOTS;
const results=[],trouble=[];
const check=(name,ok,seen)=>{results.push({name,ok:!!ok,seen});console.log(ok?'✓':'✗',name,seen===undefined?'':JSON.stringify(seen));};
const browser=await chromium.launch({channel:'chrome',headless:true,args:onePass?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
// Babylon keeps matrices out of uniform buffers in Chrome on a Mac; a Quest is not a Mac.
const QUEST='Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/40.0 Chrome/138.0.0.0 VR Safari/537.36';
async function open(address,{headset}={}){
  const page=await browser.newPage({viewport:onePass?{width:720,height:400}:{width:1200,height:680},...(onePass?{userAgent:QUEST}:{})});page.setDefaultTimeout(110000);
  page.files=new Set();
  page.on('pageerror',e=>trouble.push('error '+e.message.slice(0,300)));
  page.on('console',m=>{if(m.type()==='error')trouble.push('console '+m.text().slice(0,300));});
  page.on('response',r=>{const u=r.url();if(r.status()>=400)trouble.push(r.status()+' '+u);if(u.startsWith(site))page.files.add(u.slice(site.length).split(/[?#]/)[0]);});
  if(headset)await page.addInitScript({content:fs.readFileSync(path.join(here,'headset.js'),'utf8')+`;makeHeadset(${JSON.stringify(headset)});`});
  await page.goto(site+address);return page;
}
const state=(page,name)=>page.waitForFunction(name=>document.body.dataset.state===name,name);
/** The city is there and the curtain before it is open. */
const still=page=>page.waitForFunction(()=>{const w=window.__SOLNECHNAYA_VR__.walk;return !w.switching&&!w.opening&&!w.curtain.seen;});
const frames=(page,n)=>page.evaluate(n=>new Promise(done=>{const {walk}=window.__SOLNECHNAYA_VR__,to=walk.frames+n,t=setInterval(()=>{if(walk.frames>=to){clearInterval(t);done();}},8);}),n);
const now=page=>page.evaluate(()=>{const {walk}=window.__SOLNECHNAYA_VR__;return {at:walk.where.at,floor:walk.walker.room.y,heading:walk.where.heading,menu:walk.panel.open,year:walk.year};});
const hold=(page,run,arg)=>page.evaluate(`(${run})(window.__HEADSET__,${JSON.stringify(arg)})`);
const apart=(a,b)=>Math.hypot(a.at[0]-b.at[0],a.at[1]-b.at[1]);
/** Mean colours of the picture of each eye, and how much they differ, 0–255. */
async function eyes(page,name){
  const png=await page.screenshot(shots?{path:path.join(shots,name+'.png')}:{});
  return page.evaluate(async data=>{
    const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob()),w=image.width>>1,h=image.height,c=new OffscreenCanvas(w*2,h).getContext('2d');c.drawImage(image,0,0);
    const half=x=>c.getImageData(x,0,w,h).data,[a,b]=[half(0),half(w)],mean=d=>{let s=0,q=0;for(let i=0;i<d.length;i+=16){s+=d[i];q+=d[i]*d[i];}const n=d.length/16;s/=n;return {mean:Math.round(s),spread:Math.round(Math.sqrt(q/n-s*s))};};
    let apart=0;for(let i=0;i<a.length;i+=16)apart+=Math.abs(a[i]-b[i]);return {left:mean(a),right:mean(b),apart:+(apart/(a.length/16)).toFixed(1)};
  },png.toString('base64'));
}
const both=e=>e.left.spread>12&&e.right.spread>12&&Math.abs(e.left.mean-e.right.mean)<14&&e.apart>.5;

{
  const page=await open('vr/'+(onePass?'?one':''),{headset:onePass?{layers:true,width:360,height:400}:{}}),begun=Date.now();
  await state(page,'ready');const loaded=(Date.now()-begun)/1000;
  await page.click('#vr-enter');await state(page,'walking');await still(page);await frames(page,3);
  const drawing=await page.evaluate(()=>window.__SOLNECHNAYA_VR__.walk.view.drawing);
  check('enters the headset, eyes drawn in '+(onePass?'one pass':'two passes'),drawing===(onePass?'one pass':'two passes'),{loaded,drawing});
  check('begins with the menu open',(await now(page)).menu);
  check('asks for the floor and for 72 frames a second',await hold(page,"k=>k.asked.optionalFeatures.includes('local-floor')&&k.rate===72&&k.foveation===1"));
  await hold(page,'k=>{k.right.gamepad.buttons[4].pressed=true}');await frames(page,2);await hold(page,'k=>{k.right.gamepad.buttons[4].pressed=false}');await frames(page,2);
  check('a button closes the menu',!(await now(page)).menu);
  const street=await eyes(page,'street');check('both eyes see the street, each from its own place',both(street),street);
  let was=await now(page);
  await hold(page,"k=>{k.real.right.pitch=.1;k.session.say('selectstart',k.right)}");await frames(page,3);
  const aimed=await page.evaluate(()=>window.__SOLNECHNAYA_VR__.walk.aimed);await hold(page,"k=>k.session.say('selectend',k.right)");await frames(page,3);
  let is=await now(page);check('a jump ends where it was aimed',aimed?.free&&Math.hypot(is.at[0]-aimed.end[0],is.at[1]-aimed.end[2])<.05&&apart(was,is)>3,{metres:+apart(was,is).toFixed(2)});
  was=is;await hold(page,'k=>{k.left.gamepad.axes[3]=-1}');await frames(page,onePass?6:60);const speed=await page.evaluate(()=>window.__SOLNECHNAYA_VR__.walk.walker.speed);await hold(page,'k=>{k.left.gamepad.axes[3]=0}');await frames(page,onePass?6:30);
  is=await now(page);check('the left stick walks',apart(was,is)>.2&&speed>2&&speed<2.7,{speed:+speed.toFixed(2),metres:+apart(was,is).toFixed(2)});
  was=is;await hold(page,'k=>{k.right.gamepad.axes[2]=1}');await frames(page,3);await hold(page,'k=>{k.right.gamepad.axes[2]=0}');await frames(page,3);
  is=await now(page);check('the right stick turns by 30° on the spot',Math.abs(Math.atan2(Math.sin(is.heading-was.heading),Math.cos(is.heading-was.heading))-Math.PI/6)<.01&&apart(was,is)<.05);
  const begin=Date.now();await page.evaluate(()=>{window.__SOLNECHNAYA_VR__.walk.grant({do:'year',year:1985});});await page.waitForFunction(()=>window.__SOLNECHNAYA_VR__.walk.year===1985);await still(page);await frames(page,4);
  was=is;is=await now(page);const old=await eyes(page,'1985');check('another year opens on the same spot',is.year===1985&&apart(was,is)<.6&&both(old),{seconds:+((Date.now()-begin)/1000).toFixed(1),...old});
  if(!onePass){
    await page.evaluate(()=>{const {walk}=window.__SOLNECHNAYA_VR__;walk.grant({do:'hour',hour:23});walk.grant({do:'weather',weather:'rain'});});await frames(page,12);
    const night=await eyes(page,'night');check('night and rain',night.left.mean<70&&night.left.mean>5&&Math.abs(night.left.mean-night.right.mean)<8,night);
    await page.evaluate(()=>{const {walk}=window.__SOLNECHNAYA_VR__;walk.grant({do:'hour',hour:12});walk.grant({do:'weather',weather:'sunny'});void walk.travel([walk.where.at[0]+900,walk.where.at[1]+900]);});await page.waitForTimeout(300);await still(page);await frames(page,4);
    was=is;is=await now(page);check('the map leads to a far place',apart(was,is)>600,{metres:Math.round(apart(was,is))});
  }
  check('nothing is wrong on the graphics card',await page.evaluate(()=>window.__SOLNECHNAYA_VR__.engine._gl.getError()===0));
  await page.evaluate(()=>window.__SOLNECHNAYA_VR__.walk.grant({do:'leave'}));await state(page,'ready');await frames(page,3);
  was=is;is=await now(page);check('leaving returns to the page and keeps the place',apart(was,is)<.1&&was.year===is.year);
  if(!onePass){
    const link=await page.evaluate(()=>{const a=document.querySelector('#vr-back');a.addEventListener('click',e=>e.preventDefault());a.click();return a.href;});
    check('the ordinary walk goes on from here',link.startsWith(site+'#'+is.year+'/'),link);
    const vr=page.files;await page.close();
    // The same files, whatever has been changed on the map: there is no second city to bring up to date.
    const usual=await open('',{});await usual.waitForFunction(()=>window.__SOLNECHNAYA__&&!document.querySelector('#loading'));
    const city=f=>/^data\//.test(f)&&!/\/(cells?|parts?|sectors?)\//.test(f),of=files=>new Set([...files].filter(city).map(f=>f.split('/').slice(0,-1).join('/')));
    const [a,b]=[of(vr),of(usual.files)];check('both pages take the city from the same files',b.size&&[...b].filter(f=>/[0-9a-f]{16}/.test(f)).every(f=>a.has(f)),[...b]);
    await usual.close();
    const plain=await open('vr/');await state(plain,'absent');check('without a headset the page says where to open it',await plain.isVisible('.vr-address'));
    await plain.click('#vr-look');await state(plain,'ready');await plain.click('#vr-screen');await frames(plain,4);check('the walk can be tried on the screen, with the menu open',(await now(plain)).menu);
    await plain.keyboard.press('m');await frames(plain,3);const from=await now(plain);await plain.mouse.click(600,520);await frames(plain,5);check('a click on the ground jumps there',apart(from,await now(plain))>1,{metres:+apart(from,await now(plain)).toFixed(2)});
    if(shots)await plain.screenshot({path:path.join(shots,'screen.png')});
  }
}
check('no errors in the browser',!trouble.length,trouble.length?[...new Set(trouble)].slice(0,8):undefined);
const failed=results.filter(r=>!r.ok).length;
if(out)fs.writeFileSync(out,JSON.stringify({date:new Date().toISOString().slice(0,10),site,drawing:onePass?'one pass, drawn by the processor':'two passes',note:'A headset made of JavaScript. No real headset has been tried.',results},null,1)+'\n');
console.log(failed?failed+' failed':'all '+results.length+' passed');
await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(failed?1:0);

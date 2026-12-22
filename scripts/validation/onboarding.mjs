import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
const base=process.env.QA_URL??'http://127.0.0.1:4173',out={date:new Date().toISOString(),checks:[],errors:[],success:false},browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});const check=(name,v)=>{assert.ok(v,name);out.checks.push(name);console.log('PASS '+name);};
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(180000);page.on('pageerror',e=>out.errors.push(e.message));
 if(process.env.QA_LOW==='1'){
   const settings={quality:'low',renderDistance:180,shadows:false,vegetation:.2};
   await page.addInitScript(s=>localStorage.setItem('solnechnaya-settings-v1',JSON.stringify(s)),settings);
   out.settings=settings;
 }
 await page.goto(base);check('Loading welcomes visitors to Troitsk',(await page.locator('.loading-word').textContent()).includes('Добро пожаловать в Троицк!'));
 await page.waitForSelector('#onboarding:not([hidden])',{timeout:Number(process.env.QA_START_TIMEOUT??90000)});
 out.readyMs=await page.evaluate(()=>Math.round(performance.now()));
 console.log('Intro ready in ms',out.readyMs);
 await page.waitForFunction(()=>window.__SOLNECHNAYA__?.state().frames>25);await mkdir('reports/screenshots',{recursive:true});
 check('Introduction explains the different years',(await page.locator('#onboarding-text').textContent()).includes('1985, 2005 или 2025'));
 const cursorHidden=()=>page.locator('#game').evaluate(el=>getComputedStyle(el).cursor==='none');
 const yaw=()=>page.evaluate(()=>window.__SOLNECHNAYA__.state().camera.yaw);
 const hintFits=()=>page.locator('.year-hint').evaluate(el=>{
   const r=el.getBoundingClientRect(),years=document.querySelector('.years').getBoundingClientRect();
   return r.top>=years.bottom&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&r.height>0;
 });
 check('Intro leaves the cursor visible',!await cursorHidden());
 const start=await page.evaluate(()=>window.__SOLNECHNAYA__.state());await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w');const paused=await page.evaluate(()=>window.__SOLNECHNAYA__.state());check('Intro pauses movement',Math.hypot(paused.position[0]-start.position[0],paused.position[1]-start.position[1])<.01);
 check('Year selector is highlighted in the first step',await page.locator('.timeline.tour-highlight').count()===1);await page.screenshot({path:'reports/screenshots/onboarding-years.png'});await page.locator('[data-year="2025"]').click();await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().year===2025,null,{timeout:180000});check('Highlighted years remain usable',await page.locator('#city-label').textContent()==='Троицк, Москва');
 await page.locator('#onboarding-next').click();check('Controls explain turning, dragging and cycling',await page.locator('#onboarding-text').evaluate(p=>['W и S','A и D','кнопку мыши','X'].every(s=>p.textContent.includes(s))));await page.locator('#onboarding-next').click();
 check('Photo step explains matching the view and choosing the era',await page.locator('#onboarding-text').evaluate(p=>['ракурс','фотографию','эпоху'].every(s=>p.textContent.includes(s))));await page.locator('#onboarding-next').click();
 await page.locator('#game').focus();await page.keyboard.press('f');await page.locator('#photo-form').waitFor();
 check('F opens a photo form with all three eras',(await page.locator('#reference-year option').allTextContents()).join(',')==='1985,2005,2025');
 await page.keyboard.press('Escape');await page.locator('#photo-form').waitFor({state:'hidden'});
 check('Year buttons retain the three year numbers',(await page.locator('.years').innerText()).replace(/\s/g,'')==='198520052025');
 check('Keyboard hint fits below the years',await hintFits()&&(await page.locator('.year-hint kbd').allTextContents()).join('')==='123');
 check('Terrain technical HUD removed',await page.locator('#elevation-readout,.data-status').count()===0);
 await page.mouse.move(600,400);
 const before=await yaw();
 await page.mouse.move(750,400,{steps:5});
 check('Free pointer movement leaves the camera still',!await cursorHidden()&&Math.abs(await yaw()-before)<.001);
 await page.mouse.down();
 await page.mouse.move(880,400,{steps:5});
 await page.waitForSelector('#game.mouse-look',{timeout:8000});
 await page.waitForFunction(a=>Math.abs(window.__SOLNECHNAYA__.state().camera.yaw-a)>.1,before,{timeout:8000});
 check('Drag turns the camera and hides the cursor',await cursorHidden()&&Math.abs(await yaw()-before)>.1);
 await page.mouse.up();
 await page.waitForSelector('#game:not(.mouse-look)',{timeout:8000});
 const released=await yaw();
 await page.mouse.move(640,400,{steps:5});
 check('Releasing the button stops the camera',!await cursorHidden()&&Math.abs(await yaw()-released)<.001);
 for(const [key,sign] of [['a',-1],['d',1]]){
   const start=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   await page.keyboard.down(key);
   await page.waitForFunction(([initial,direction])=>(window.__SOLNECHNAYA__.state().camera.yaw-initial)*direction>.2,[start.camera.yaw,sign],{timeout:8000});
   await page.keyboard.up(key);
   await page.waitForFunction(()=>{const s=window.__SOLNECHNAYA__.state();return Math.abs(s.heading-s.camera.yaw)<.001;},null,{timeout:5000});
   const end=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   check(key+' turns on the spot',Math.abs(end.heading-end.camera.yaw)<.001&&Math.hypot(end.position[0]-start.position[0],end.position[1]-start.position[1])<.03);
 }
 const perf=await page.evaluate(async()=>{
   const api=window.__SOLNECHNAYA__,frames=api.state().frames,start=performance.now();
   await new Promise(resolve=>setTimeout(resolve,1500));
   return {fps:Math.round(10000*(api.state().frames-frames)/(performance.now()-start))/10,renderer:api.diagnostics().renderer.renderer,quality:api.state().settings.quality};
 });
 out.performance={...perf,browser:browser.version(),viewport:page.viewportSize()};
 console.log('Performance',out.performance);
 await page.locator('[data-year="2025"]').hover();
 check('Year buttons show a pointer',await page.locator('[data-year="2025"]').evaluate(el=>getComputedStyle(el).cursor==='pointer'));
 await page.locator('#map-toggle').click();
 await page.waitForSelector('#game:not(.mouse-look)');
 check('Expanded map leaves the cursor visible',!await cursorHidden());
 await page.keyboard.press('Escape');
 await page.waitForSelector('#map-panel:not(.expanded)');
 const layout=await page.evaluate(()=>{const a=document.querySelector('#map-panel').getBoundingClientRect(),b=document.querySelector('.timeline').getBoundingClientRect();return {x:a.x,y:a.y,bottom:a.bottom,yearX:b.x,width:innerWidth,height:innerHeight,font:getComputedStyle(document.body).fontFamily,ready:document.fonts.check('16px "PT Sans"')};});check('Map is lower left and separate from the year selector',layout.x<60&&layout.y>layout.height/2&&layout.bottom<layout.height&&layout.yearX>250);check('Local PT Sans is loaded',layout.font.includes('PT Sans')&&layout.ready);
 const footway=await page.evaluate(()=>window.__SOLNECHNAYA__.data.environment.paths.find(r=>r.name.includes('Восточный тротуар')).points[1]);await page.evaluate(p=>window.__SOLNECHNAYA__.teleport(p),footway);await page.waitForFunction(()=>document.querySelector('#current-street').textContent==='улица Солнечная',undefined,{timeout:20000});check('Header shows a single street name',await page.locator('#current-street').textContent()==='улица Солнечная');
 for(const [key,year] of [['1',1985],['2',2005],['3',2025]]){
   check('Year '+year+' identifies its shortcut',await page.locator('[data-year="'+year+'"]').getAttribute('aria-keyshortcuts')===key);
 }
 await page.keyboard.press('2');
 await page.waitForFunction(()=>window.__SOLNECHNAYA__.state().year===2005&&!document.querySelector('#time-transition').classList.contains('traveling'));
 check('Historical region is Moscow Oblast',await page.locator('#city-label').textContent()==='Троицк, Московская область');
 await page.screenshot({path:'reports/screenshots/russian-hud.png'});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);const mobile=await page.evaluate(()=>{const rects=[...document.querySelectorAll('.tools button')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect());return {width:innerWidth,rects:rects.map(r=>({left:r.left,right:r.right})),map:document.querySelector('#map-panel').getBoundingClientRect().bottom};});check('Phone header fits the viewport',mobile.rects.every(r=>r.left>=0&&r.right<=mobile.width));await page.screenshot({path:'reports/screenshots/russian-hud-mobile.png'});
 check('Phone keyboard hint fits below the years',await hintFits());
 check('No runtime errors',out.errors.length===0);out.success=true;
}catch(e){out.failure=String(e);process.exitCode=1;console.error(e);}finally{await browser.close();await writeFile('reports/onboarding-results.json',JSON.stringify(out,null,2)+'\n');}

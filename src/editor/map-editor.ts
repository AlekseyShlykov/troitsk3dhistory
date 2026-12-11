import type {Point,WorldData,Year} from '../world/types';
import {roadsAt,landAt,hedgesAt} from '../timeline/environment';
import {snapshot} from '../timeline/snapshot';
import {inPolygon} from '../world/math';
import {applyMapEdits,saveMapEdits,submitSuggestion,type EditKind,type EraseEdit,type EraseTarget,type MapEdits,type Pristine} from './map-edits';

type Tool='pan'|'erase'|'model'|EditKind;
const TOOLS:[Tool,string][]=[['pan','✋ Рука'],['erase','⌫ Ластик'],['road','Дорога'],['footway','Дорожка'],['trail','Тропинка'],['forest','Лес'],['hedge','Кусты'],['model','3D-модель дома']];
const YEARS:Year[]=[1985,2005,2025];

/** Debug top-down editor (M): erase or draw roads, paths and woodland per era.
 * Shows the generated world plus all edits; the 3D scene is rebuilt on demand. */
export class MapEditor{
  readonly root:HTMLElement;open=false;
  private canvas:HTMLCanvasElement;private ctx:CanvasRenderingContext2D;
  private tool:Tool='pan';private target:EraseTarget='all';private brush=6;private allYears=false;year:Year=2025;
  private scale=1;private cx=0;private cz=0;private draft:Point[]=[];private stroke?:EraseEdit;private drag?:{x:number;y:number;cx:number;cz:number};
  private view?:WorldData;private dirty=false;private cursor:Point=[0,0];private status:HTMLElement;
  player:Point=[0,0];
  private official:Set<string>;
  private selectedBuilding?:string;
  constructor(private data:WorldData,private pristine:Pristine,private edits:MapEdits,private onApply:()=>void,private onProposeModel:(buildingId:string,year:Year)=>void){
    this.official=new Set(edits.edits.map(e=>e.id));
    this.root=document.createElement('section');this.root.id='map-editor';this.root.hidden=true;
    this.root.innerHTML=`<div class="me-bar"><strong>Редактор карты · отладка</strong>
      <span class="me-group" data-group="year">${YEARS.map(y=>`<button data-edit-year="${y}">${y}</button>`).join('')}</span>
      <label><input type="checkbox" data-all> во все годы</label>
      <span class="me-group" data-group="tool">${TOOLS.map(([t,l])=>`<button data-tool="${t}">${l}</button>`).join('')}</span>
      <label>Стирать <select data-target><option value="all">всё</option><option value="roads">дороги</option><option value="paths">дорожки и тропинки</option><option value="forest">лес</option></select></label>
      <label>Кисть <input type="range" min="1" max="40" value="6" data-brush> <span data-brush-label>6 м</span></label>
      <button data-undo>↶ Отменить</button><button data-save>💾 Сохранить</button><button data-suggest title="Отправить свои правки владельцу на рассмотрение">📨 Предложить</button><button data-apply>Применить в 3D</button><button data-download>JSON</button><button data-close>✕ (M)</button></div>
      <canvas></canvas><div class="me-status"></div>`;
    this.canvas=this.root.querySelector('canvas')!;this.ctx=this.canvas.getContext('2d')!;this.status=this.root.querySelector('.me-status')!;
    const q=<T extends HTMLElement>(s:string)=>this.root.querySelector<T>(s)!;
    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-year]').forEach(b=>b.onclick=()=>{this.year=Number(b.dataset.editYear) as Year;this.refresh();});
    this.root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>b.onclick=()=>{this.finishDraft();this.tool=b.dataset.tool as Tool;this.refresh(false);});
    q<HTMLInputElement>('[data-all]').onchange=e=>{this.allYears=(e.target as HTMLInputElement).checked;};
    q<HTMLSelectElement>('[data-target]').onchange=e=>{this.target=(e.target as HTMLSelectElement).value as EraseTarget;};
    q<HTMLInputElement>('[data-brush]').oninput=e=>{this.brush=Number((e.target as HTMLInputElement).value);q('[data-brush-label]').textContent=this.brush+' м';this.draw();};
    q<HTMLButtonElement>('[data-undo]').onclick=()=>this.undo();
    q<HTMLButtonElement>('[data-suggest]').onclick=()=>void this.suggest();
    q<HTMLButtonElement>('[data-save]').onclick=()=>void this.save();
    q<HTMLButtonElement>('[data-apply]').onclick=()=>{void saveMapEdits(this.edits).then(()=>{this.dirty=false;this.onApply();});};
    q<HTMLButtonElement>('[data-download]').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(this.edits,null,1)],{type:'application/json'}));a.download='owner-map-edits.json';a.click();URL.revokeObjectURL(a.href);};
    q<HTMLButtonElement>('[data-close]').onclick=()=>this.toggle(false);
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();const before=this.world(e.offsetX,e.offsetY);this.scale*=Math.exp(-e.deltaY*.0015);this.scale=Math.max(.15,Math.min(40,this.scale));const after=this.world(e.offsetX,e.offsetY);this.cx+=before[0]-after[0];this.cz+=before[1]-after[1];this.draw();},{passive:false});
    this.canvas.addEventListener('pointerdown',e=>this.down(e));
    this.canvas.addEventListener('pointermove',e=>this.move(e));
    this.canvas.addEventListener('pointerup',()=>this.up());
    this.canvas.addEventListener('dblclick',e=>{e.preventDefault();this.finishDraft();});
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    this.root.addEventListener('keydown',e=>this.key(e));
    window.addEventListener('resize',()=>{if(this.open)this.draw();});
  }
  toggle(force=!this.open,year?:Year){
    this.open=force;this.root.hidden=!force;
    if(force){if(year)this.year=year;document.exitPointerLock?.();this.root.tabIndex=-1;this.root.focus();if(!this.scale||this.scale===1)this.fit();this.refresh();}
    else this.finishDraft();
  }
  private fit(){const b=this.data.meta.bounds,r=this.canvas.getBoundingClientRect();this.scale=Math.min((r.width||1200)/(b[2]-b[0]),(r.height||800)/(b[3]-b[1]))*.95;this.cx=this.player[0]||(b[0]+b[2])/2;this.cz=this.player[1]||(b[1]+b[3])/2;this.scale*=2.2;}
  private refresh(recompute=true){
    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-year]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.editYear)===this.year)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===this.tool)));
    this.root.querySelector<HTMLInputElement>('[data-all]')!.disabled=this.tool==='model';
    this.root.querySelector<HTMLInputElement>('[data-all]')!.checked=this.tool!=='model'&&this.allYears;
    if(recompute||!this.view){const view={...this.data,environment:this.data.environment?{...this.data.environment}:undefined} as WorldData;applyMapEdits(view,this.pristine,this.edits);this.view=view;}
    this.draw();
  }
  private years():Year[]{return this.allYears?[...YEARS]:[this.year];}
  private project(p:Point):[number,number]{const r=this.canvas;return [r.width/2+(p[0]-this.cx)*this.scale,r.height/2-(p[1]-this.cz)*this.scale];}
  private world(x:number,y:number):Point{const r=this.canvas,k=devicePixelRatio;return [this.cx+(x*k-r.width/2)/this.scale,this.cz-(y*k-r.height/2)/this.scale];}
  private down(e:PointerEvent){
    this.canvas.setPointerCapture(e.pointerId);const p=this.world(e.offsetX,e.offsetY);
    if(this.tool==='pan'||e.button!==0){this.drag={x:e.offsetX,y:e.offsetY,cx:this.cx,cz:this.cz};return;}
    if(this.tool==='model'){
      const b=this.view&&snapshot(this.view,this.year).reverse().find(b=>inPolygon(p,b.footprint));
      if(!b){this.say('Нажмите на контур дома, для которого хотите предложить модель.');return;}
      this.selectedBuilding=b.id;this.draw();this.onProposeModel(b.id,this.year);return;
    }
    if(this.tool==='erase'){this.stroke={id:uid(),op:'erase',target:this.target,years:this.years(),circles:[[...p,this.brush]],created:new Date().toISOString()};this.draw();return;}
    this.draft.push(p);this.draw();
  }
  private move(e:PointerEvent){
    this.cursor=this.world(e.offsetX,e.offsetY);
    if(this.drag){const k=devicePixelRatio;this.cx=this.drag.cx-(e.offsetX-this.drag.x)*k/this.scale;this.cz=this.drag.cz+(e.offsetY-this.drag.y)*k/this.scale;}
    else if(this.stroke){const last=this.stroke.circles.at(-1)!;if(Math.hypot(this.cursor[0]-last[0],this.cursor[1]-last[1])>this.brush*.35)this.stroke.circles.push([...this.cursor,this.brush]);}
    this.draw();
  }
  private up(){
    this.drag=undefined;
    if(this.stroke){this.edits.edits.push(this.stroke);this.stroke=undefined;this.changed();}
  }
  private finishDraft(){
    // Double-click also lands as clicks: drop repeated vertices.
    this.draft=this.draft.filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.3);
    if(this.tool!=='pan'&&this.tool!=='erase'&&this.tool!=='model'&&this.draft.length>=(this.tool==='forest'?3:2)){
      this.edits.edits.push({id:uid(),op:'add',kind:this.tool,years:this.years(),points:this.draft.map(p=>[Math.round(p[0]*100)/100,Math.round(p[1]*100)/100]),created:new Date().toISOString()});this.changed();
    }
    this.draft=[];this.draw();
  }
  private undo(){if(this.draft.length){this.draft.pop();this.draw();return;}if(this.edits.edits.pop())this.changed();}
  private key(e:KeyboardEvent){
    e.stopPropagation();
    if(e.code==='KeyM'||e.key==='Escape'){if(this.draft.length&&e.key==='Escape'){this.draft=[];this.draw();}else this.toggle(false);e.preventDefault();}
    else if(e.key==='Enter')this.finishDraft();
    else if(e.key==='Backspace'){this.draft.pop();this.draw();}
    else if(e.code==='KeyZ'&&(e.ctrlKey||e.metaKey)){this.undo();e.preventDefault();}
  }
  private changed(){this.dirty=true;this.refresh();}
  /** Send the visitor's own edits (not the owner's accepted ones) as a suggestion. */
  async suggest(){
    const mine=this.edits.edits.filter(e=>!this.official.has(e.id));
    if(!mine.length){this.say('Черновик сохранён в браузере. Новых правок для отправки нет.');return;}
    const author=prompt('Ваше имя (необязательно). Отправляя правку, вы разрешаете использовать её в проекте и проектах на его основе (правила — в README на GitHub):','')??null;if(author===null)return;
    const note=prompt('Что исправлено? Коротко опишите (необязательно):','')??'';
    try{await submitSuggestion(mine,author,note);for(const e of mine)this.official.add(e.id);this.say(`Спасибо! Отправлено правок: ${mine.length}. Владелец рассмотрит их, карта пока не изменится.`);}
    catch(error){this.say(error instanceof Error?error.message:'Не удалось отправить');}
  }
  async save(){
    const where=await saveMapEdits(this.edits);this.dirty=false;
    // On the published site there is no repository file: saving sends the visitor's edits as a suggestion.
    if(where==='file')this.say('Сохранено в data/overrides/owner-map-edits.json');else await this.suggest();
  }
  private say(text:string){this.status.dataset.flash=text;setTimeout(()=>{if(this.status.dataset.flash===text)delete this.status.dataset.flash;this.draw();},3500);this.draw();}
  draw(){
    if(!this.open||!this.view)return;
    const rect=this.canvas.getBoundingClientRect(),k=devicePixelRatio;
    if(this.canvas.width!==Math.round(rect.width*k)||this.canvas.height!==Math.round(rect.height*k)){this.canvas.width=Math.round(rect.width*k);this.canvas.height=Math.round(rect.height*k);}
    const c=this.ctx,at=(p:Point)=>this.project(p),poly=(pts:Point[])=>{pts.forEach((p,i)=>{const q=at(p);i?c.lineTo(...q):c.moveTo(...q);});c.closePath();};
    c.fillStyle='#2b3a30';c.fillRect(0,0,this.canvas.width,this.canvas.height);
    for(const l of landAt(this.view,this.year)){
      if(!['wood','forest','grass','park'].includes(l.kind))continue;
      c.beginPath();poly(l.points);for(const h of l.holes??[])poly(h);
      c.fillStyle=['wood','forest'].includes(l.kind)?(l.id.startsWith('owner-edit-')?'#2f7a3c':'#2f5e36'):'#3a4c3a';c.fill('evenodd');
    }
    for(const b of snapshot(this.view,this.year)){c.beginPath();poly(b.footprint);c.fillStyle=this.tool==='model'&&b.id===this.selectedBuilding?'#e1ac59':'#8c8578';c.fill();}
    for(const r of roadsAt(this.view,this.year)){
      c.beginPath();r.points.forEach((p,i)=>{const q=at(p);i?c.lineTo(...q):c.moveTo(...q);});
      const path=['footway','path','pedestrian','cycleway','steps','track'].includes(r.kind),own=r.id.startsWith('owner-edit-');
      c.strokeStyle=own?'#ffb347':r.surface==='ground'||r.surface==='dirt'||r.kind==='path'?'#c9a46a':path?'#eadcc0':'#9aa6ad';
      c.lineWidth=Math.max(path?1.2:2,r.width*this.scale);c.lineCap='round';c.lineJoin='round';c.setLineDash(r.kind==='path'?[4*k,3*k]:[]);c.stroke();c.setLineDash([]);
    }
    for(const h of hedgesAt(this.view,this.year)){c.beginPath();h.points.forEach((p,i)=>{const q=at(p);i?c.lineTo(...q):c.moveTo(...q);});c.strokeStyle=h.id.startsWith('owner-edit-')?'#9be37a':'#5fae4a';c.lineWidth=Math.max(2,h.width*this.scale);c.setLineDash([2*k,1.5*k]);c.stroke();c.setLineDash([]);}
    if(this.stroke){c.fillStyle='rgba(255,80,80,.35)';for(const [x,z,r] of this.stroke.circles){const q=at([x,z]);c.beginPath();c.arc(q[0],q[1],r*this.scale,0,Math.PI*2);c.fill();}}
    if(this.draft.length){
      c.beginPath();this.draft.forEach((p,i)=>{const q=at(p);i?c.lineTo(...q):c.moveTo(...q);});c.lineTo(...at(this.cursor));
      if(this.tool==='forest'){c.closePath();c.fillStyle='rgba(60,170,80,.35)';c.fill();}
      c.strokeStyle='#ffd27a';c.lineWidth=2*k;c.stroke();
    }
    if(this.tool==='erase'){const q=at(this.cursor);c.beginPath();c.arc(q[0],q[1],this.brush*this.scale,0,Math.PI*2);c.strokeStyle='#ff6b6b';c.lineWidth=1.5*k;c.stroke();}
    const p=at(this.player);c.beginPath();c.arc(p[0],p[1],5*k,0,Math.PI*2);c.fillStyle='#ffe15a';c.fill();
    const n=this.edits.edits.length,hint=this.tool==='model'?'Нажмите на дом — предложить свою 3D-модель':this.tool==='erase'?'Тяните мышью, чтобы стереть':this.tool==='pan'?'Тяните — перемещение, колесо — масштаб':this.tool==='forest'?'Клики — вершины леса, двойной клик/Enter — замкнуть':'Клики — точки линии, двойной клик/Enter — закончить';
    this.status.textContent=`${this.status.dataset.flash??hint} · правок: ${n}${this.dirty?' (не сохранено)':''} · ${this.year}${this.allYears&&this.tool!=='model'?' (+все годы)':''} · x ${this.cursor[0].toFixed(1)} z ${this.cursor[1].toFixed(1)}`;
  }
}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

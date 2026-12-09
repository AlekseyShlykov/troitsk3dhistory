import {photosRequest,readImage,type Capture} from './client';
import type {Year} from '../world/types';
export class PhotoPanel {
 private capture?:Capture;private gameView='';private photo='';private requestId='';private busy=false;private version=0;
 private form:HTMLFormElement;private file:HTMLInputElement;private era:HTMLSelectElement;private note:HTMLTextAreaElement;private status:HTMLElement;private submit:HTMLButtonElement;
 constructor(readonly dialog:HTMLDialogElement){
  dialog.innerHTML=`<button class="close-button" data-close aria-label="Закрыть загрузку">×</button><div class="eyebrow">ПОМОЧЬ ВОССТАНОВИТЬ ГОРОД</div><h2>Фото этого места</h2><p>Игровой вид уже зафиксирован. Выбери фотографию и её период — сохраним оба изображения и ракурс в общую коллекцию проекта.</p><form id="photo-form"><label for="reference-file">Фотография · JPG, PNG или WebP, до 60 МБ — сожмём автоматически</label><input id="reference-file" type="file" accept="image/jpeg,image/png,image/webp" required><label for="reference-year">Период фотографии</label><select id="reference-year"><option value="1985">1985</option><option value="2005">2005</option><option value="2025">2025</option></select><label for="reference-note">Что здесь нужно уточнить (необязательно)</label><textarea id="reference-note" rows="2" maxlength="1500" placeholder="Дом, дорожка, забор… Можно указать точный год и источник фото."></textarea><div class="photo-pair"><figure><img id="reference-preview" alt="Выбранная фотография" hidden><figcaption>Фотография</figcaption></figure><figure><img id="game-view-preview" alt="Зафиксированный вид в игре"><figcaption id="capture-caption"></figcaption></figure></div><p id="photo-status" role="status" aria-live="polite"></p><p class="photo-consent">Отправляя фото, вы подтверждаете, что сняли его сами или имеете на него права, и разрешаете использовать его в проекте и проектах на его основе (<a href="https://github.com/AlekseyShlykov/troitsk3dhistory#как-внести-вклад-в-карту" target="_blank" rel="noreferrer">правила</a>).</p><button id="photo-submit" type="submit">Сохранить фото и ракурс</button></form><p class="photo-links"><a href="photos.html" target="_blank" rel="noreferrer">Открыть коллекцию ↗</a><button type="button" id="download-capture" class="text-button">Скачать ракурс и данные</button></p>`;
  const $=<T extends HTMLElement>(s:string)=>dialog.querySelector<T>(s)!;this.form=$('#photo-form');this.file=$('#reference-file');this.era=$('#reference-year');this.note=$('#reference-note');this.status=$('#photo-status');this.submit=$('#photo-submit');
  this.file.onchange=()=>void this.selectFile();this.form.onsubmit=e=>{e.preventDefault();void this.save();};this.era.onchange=this.note.oninput=()=>{this.requestId=crypto.randomUUID();};$('#download-capture').onclick=()=>this.download();
  // Native Escape dismissal also works when a form field has focus. Treat only
  // a full backdrop click as dismissal, preserving clicks and drags in the form.
  const outside=(e:MouseEvent)=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  let backdropPress=false;
  dialog.addEventListener('pointerdown',e=>{backdropPress=e.button===0&&e.target===dialog&&outside(e);});
  dialog.addEventListener('click',e=>{if(backdropPress&&e.target===dialog&&outside(e))dialog.close();backdropPress=false;});
  dialog.addEventListener('close',()=>{this.version++;backdropPress=false;});
 }
 open(capture:Capture,gameView:string){
  if(this.busy){this.dialog.showModal();return;}this.version++;this.capture=capture;this.gameView=gameView;this.photo='';this.requestId=crypto.randomUUID();this.form.reset();this.era.value=String(capture.gameYear);this.submit.disabled=false;this.submit.textContent='Сохранить фото и ракурс';this.status.textContent='';this.file.disabled=this.era.disabled=this.note.disabled=false;
  const p=this.dialog.querySelector<HTMLImageElement>('#reference-preview')!;p.hidden=true;p.removeAttribute('src');this.dialog.querySelector<HTMLImageElement>('#game-view-preview')!.src=gameView;
  this.dialog.querySelector('#capture-caption')!.textContent=`Игра · ${capture.gameYear} · ${capture.position[0].toFixed(1)}, ${capture.position[2].toFixed(1)} м`;this.dialog.showModal();
 }
 private async selectFile(){
  const file=this.file.files?.[0],version=++this.version;this.photo='';this.requestId=crypto.randomUUID();const preview=this.dialog.querySelector<HTMLImageElement>('#reference-preview')!;preview.hidden=true;this.status.textContent='';if(!file)return;
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>60*1024**2)throw new Error('Выбери JPG, PNG или WebP размером до 60 МБ.');
   // Decode before upload so malformed files never look like a successful choice.
   const bitmap=await createImageBitmap(file);if(bitmap.width*bitmap.height>60_000_000||bitmap.width<1||bitmap.height<1){bitmap.close();throw new Error('Фотография слишком большая: максимум 60 мегапикселей.');}
   this.status.textContent='Сжимаю фотографию…';
   const image=await compressPhoto(bitmap,file);bitmap.close();if(version!==this.version)return;
   this.photo=image.data;preview.src=image.data;preview.hidden=false;
   this.status.textContent=`Фото сжато: ${(file.size/1048576).toFixed(1)} → ${(image.bytes/1048576).toFixed(2)} МБ (${image.width}×${image.height}).`;
  }catch(e){if(version===this.version){this.file.value='';this.status.textContent=e instanceof Error?e.message:'Не удалось открыть фотографию.';}}
 }
 private async save(){
  if(this.busy||!this.capture||!this.form.reportValidity())return;if(!this.photo){this.status.textContent='Подожди, пока фотография загрузится, или выбери файл ещё раз.';return;}
  this.busy=true;this.submit.disabled=true;this.file.disabled=this.era.disabled=this.note.disabled=true;this.status.textContent='Сохраняю фото и игровой вид…';
  try{
   await photosRequest('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:this.requestId,photoYear:Number(this.era.value) as Year,note:this.note.value,photo:this.photo,gameView:this.gameView,capture:this.capture})});
   this.status.textContent='Сохранено. Фото, игровой снимок и параметры ракурса доступны в коллекции проекта.';this.submit.textContent='Сохранено';
  }catch(e){this.status.textContent=e instanceof Error&&!['TypeError','TimeoutError'].includes(e.name)?e.message:'Сервер недоступен. Фото и ракурс остаются в форме — попробуй сохранить ещё раз.';this.submit.disabled=false;this.file.disabled=this.era.disabled=this.note.disabled=false;}
  finally{this.busy=false;}
 }
 private download(){if(!this.capture)return;for(const [name,href] of [['game-view.jpg',this.gameView],['capture.json',URL.createObjectURL(new Blob([JSON.stringify(this.capture,null,2)],{type:'application/json'}))]]){const a=document.createElement('a');a.href=href;a.download=name;a.click();if(href.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(href),1000);}}
}

/** Automatic upload compression: longest side ≤ 2560 px, WebP q0.85 (JPEG
 * where the browser cannot encode WebP). The original is kept only if the
 * re-encode is not smaller. Keeps the server store ~10× smaller per photo. */
export async function compressPhoto(bitmap:ImageBitmap,file:File,maxSide=2560,quality=.85){
 const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height)),width=Math.round(bitmap.width*scale),height=Math.round(bitmap.height*scale);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,width,height);
 let data=canvas.toDataURL('image/webp',quality);
 if(!data.startsWith('data:image/webp'))data=canvas.toDataURL('image/jpeg',quality);
 const bytes=Math.floor((data.length-data.indexOf(',')-1)*3/4);
 if(scale===1&&bytes>=file.size){const original=await readImage(file);return {data:original,bytes:file.size,width:bitmap.width,height:bitmap.height};}
 return {data,bytes,width,height};
}

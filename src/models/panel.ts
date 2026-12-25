import type {WorldData,Year} from '../world/types';
import {readModel,submitModel} from './client';

export class ModelProposalPanel{
 private form:HTMLFormElement;private file:HTMLInputElement;private house:HTMLSelectElement;private year:HTMLSelectElement;private status:HTMLElement;private submit:HTMLButtonElement;
 private model='';private filename='';private requestId='';private busy=false;private saved=false;private reading=false;private version=0;
 constructor(readonly dialog:HTMLDialogElement,private data:WorldData){
  dialog.innerHTML=`<button class="close-button" data-close aria-label="Закрыть предложение модели">×</button>
   <div class="eyebrow">ПОМОЧЬ ВОССТАНОВИТЬ ГОРОД</div><h2>Предложить 3D-модель дома</h2>
   <p>Загрузите свою версию дома. Владелец проверит модель, прежде чем добавить её на общую карту.</p>
   <form id="model-form">
    <label for="model-building">Дом</label><select id="model-building" required></select>
    <label for="model-year">Для какого года</label><select id="model-year"><option>1985</option><option>2005</option><option>2025</option></select>
    <label for="model-file">Модель · GLB до 25 МБ</label><input id="model-file" type="file" accept=".glb,model/gltf-binary" required aria-describedby="model-file-help">
    <p id="model-file-help" class="model-help">Экспортируйте в GLB 2.0, включив текстуры внутрь файла. Размеры задайте в метрах.</p>
    <label for="model-author">Автор модели</label><input id="model-author" required maxlength="80" autocomplete="name">
    <label for="model-source">Ссылка на источник (если есть)</label><input id="model-source" type="url" maxlength="2000" placeholder="https://…">
    <label for="model-license">Условия использования</label><select id="model-license" required>
     <option value="project-permission">Моя модель — разрешаю использовать с указанием авторства</option><option value="CC0-1.0">CC0 1.0</option><option value="CC-BY-4.0">CC BY 4.0</option><option value="MIT">MIT</option>
    </select>
    <p class="model-help">Для своей модели вы разрешаете использование, изменение и распространение в этом проекте и проектах на его основе с указанием авторства.</p>
    <label for="model-note">Что исправлено, источники и атрибуция (необязательно)</label><textarea id="model-note" rows="3" maxlength="1500" placeholder="Фасад, крыша, входы, точный год. Для сторонней модели сохраните сведения об авторстве и лицензии."></textarea>
    <label class="model-rights"><input id="model-rights" type="checkbox" required> У меня есть права на модель и текстуры, позволяющие использовать их на выбранных условиях.</label>
    <p id="model-status" role="status" aria-live="polite"></p><button id="model-submit" type="submit">Отправить модель на проверку</button>
   </form>`;
  const q=<T extends HTMLElement>(s:string)=>dialog.querySelector<T>(s)!;
  this.form=q('#model-form');this.file=q('#model-file');this.house=q('#model-building');this.year=q('#model-year');this.status=q('#model-status');this.submit=q('#model-submit');
  this.file.onchange=()=>void this.chooseFile();
  this.form.addEventListener('input',()=>{if(!this.busy){this.requestId=crypto.randomUUID();this.saved=false;this.submit.disabled=this.reading;this.submit.textContent='Отправить модель на проверку';}});
  this.form.onsubmit=e=>{e.preventDefault();void this.save();};
  q('[data-close]').onclick=()=>dialog.close();
  let pressedOutside=false;const outside=(e:MouseEvent)=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  dialog.addEventListener('pointerdown',e=>{pressedOutside=e.target===dialog&&e.button===0&&outside(e);});
  dialog.addEventListener('click',e=>{if(pressedOutside&&e.target===dialog&&outside(e))dialog.close();pressedOutside=false;});
 }
 /** Thousands of houses: sorted and listed when somebody asks for them, not while the game starts. */
 private list(){
  if(this.house.options.length)return;
  const called=(b:WorldData['buildings'][number])=>b.address||b.name||b.id,inOrder=new Intl.Collator('ru',{numeric:true}).compare;
  this.house.append(...this.data.buildings.map(b=>new Option(called(b),b.id)).sort((a,b)=>inOrder(a.text,b.text)));
 }
 open(buildingId:string,year:Year){
  this.list();
  // Reopening retains the file and request ID on a failed/in-flight upload.
  // A different house/year starts a distinct suggestion once sending ends.
  if(!this.busy&&(this.saved||this.house.value!==buildingId||Number(this.year.value)!==year||!this.requestId)){
   this.version++;this.form.reset();this.model='';this.filename='';this.house.value=buildingId;this.year.value=String(year);this.requestId=crypto.randomUUID();this.saved=false;this.reading=false;this.setBusy(false);this.status.textContent='';this.submit.textContent='Отправить модель на проверку';
  }
  this.dialog.showModal();
 }
 private setBusy(busy:boolean){this.busy=busy;for(const field of this.form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement|HTMLButtonElement>('input,select,textarea,button'))field.disabled=busy;}
 private async chooseFile(){
  const file=this.file.files?.[0],version=++this.version;this.model='';this.filename='';this.requestId=crypto.randomUUID();this.saved=false;this.reading=!!file;this.submit.disabled=!!file;this.status.textContent=file?'Читаю модель…':'';
  if(!file)return;
  try{const model=await readModel(file);if(version!==this.version)return;this.model=model;this.filename=file.name;this.status.textContent=`${file.name} · ${(file.size/1048576).toFixed(2)} МБ. Готово к отправке.`;}
  catch(error){if(version===this.version){this.file.value='';this.status.textContent=error instanceof Error?error.message:'Не удалось прочитать модель.';}}
  finally{if(version===this.version){this.reading=false;this.submit.disabled=false;}}
 }
 private async save(){
  if(this.busy||this.saved||this.reading||!this.form.reportValidity())return;
  if(!this.model){this.status.textContent='Выберите модель и дождитесь чтения файла.';return;}
  const value={requestId:this.requestId,buildingId:this.house.value,year:Number(this.year.value),author:(this.form.querySelector<HTMLInputElement>('#model-author')!).value,note:(this.form.querySelector<HTMLTextAreaElement>('#model-note')!).value,sourceUrl:(this.form.querySelector<HTMLInputElement>('#model-source')!).value,license:(this.form.querySelector<HTMLSelectElement>('#model-license')!).value,rightsConfirmed:(this.form.querySelector<HTMLInputElement>('#model-rights')!).checked,filename:this.filename,model:this.model};
  this.setBusy(true);this.status.textContent='Загружаю модель на сервер…';
  try{const proposal=await submitModel(value);this.saved=true;this.status.textContent=`Модель сохранена на сервере и ожидает проверки. Номер предложения: ${proposal.id}.`;this.submit.textContent='Отправлено на проверку';}
  catch(error){this.status.textContent=error instanceof Error&&!['TypeError','TimeoutError'].includes(error.name)?error.message:'Сервер недоступен. Файл и описание остались в форме — повторите отправку.';}
  finally{this.setBusy(false);this.submit.disabled=this.saved;if(this.dialog.open)this.status.scrollIntoView({block:'nearest'});}
 }
}

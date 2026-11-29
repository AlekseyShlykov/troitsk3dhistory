import {CommentsClient} from './client';
import {AUTHOR_LIMIT,BODY_LIMIT,validateComment,type CommentPlace,type CommentDraft,type PlaceComment} from './place';
import type {Year} from '../world/types';
import {DEFAULT_YEAR} from '../world/types';

export class CommentsPanel {
  private place?:CommentPlace;private year:Year=DEFAULT_YEAR;private generation=0;private controller?:AbortController;
  private polling?:ReturnType<typeof setInterval>;private busy=false;private nextBefore:number|null=null;
  private client=new CommentsClient();private drafts=new Map<string,CommentDraft&{requestId:string}>();
  private form:HTMLFormElement;private author:HTMLInputElement;private body:HTMLTextAreaElement;private era:HTMLSelectElement;
  private list:HTMLElement;private status:HTMLElement;private submit:HTMLButtonElement;private more:HTMLButtonElement;
  constructor(readonly root:HTMLElement) {
    root.innerHTML=`<p class="discussion-intro">Воспоминания, уточнения и истории об этом месте. Опубликованные комментарии видны всем посетителям.</p>
      <form id="comment-form"><label for="comment-author">Твоё имя</label><input id="comment-author" name="author" autocomplete="nickname" maxlength="${AUTHOR_LIMIT}" required placeholder="Как подписать комментарий">
      <label for="comment-year">О каком времени</label><select id="comment-year" name="year"><option>1985</option><option>2005</option><option>2025</option></select>
      <label for="comment-body">Комментарий</label><textarea id="comment-body" name="body" rows="4" maxlength="${BODY_LIMIT}" required placeholder="Что ты помнишь об этом месте? Есть уточнение к карте?"></textarea>
      <div class="comment-form-bottom"><span id="comment-count">0 / ${BODY_LIMIT}</span><button type="submit" id="comment-submit">Опубликовать</button></div>
      <p class="comment-privacy">Имя — твоя подпись, без регистрации. Она не подтверждает личность автора.</p></form>
      <p id="comment-status" role="status" aria-live="polite"></p><button type="button" id="comment-refresh" class="comment-secondary">Обновить комментарии</button>
      <div class="discussion-heading"><h3>Истории этого места</h3><span id="comment-total">0</span></div><div id="comment-list"></div>
      <button type="button" id="comment-more" class="comment-secondary" hidden>Показать более ранние</button>`;
    const $=<T extends HTMLElement>(s:string)=>root.querySelector<T>(s)!;
    this.form=$('#comment-form');this.author=$('#comment-author');this.body=$('#comment-body');this.era=$('#comment-year');
    this.list=$('#comment-list');this.status=$('#comment-status');this.submit=$('#comment-submit');this.more=$('#comment-more');
    this.form.addEventListener('input',()=>this.saveDraft());this.form.addEventListener('change',()=>this.saveDraft());
    this.form.onsubmit=e=>{e.preventDefault();void this.post();};$('#comment-refresh').onclick=()=>void this.refresh();this.more.onclick=()=>void this.refresh(true);
    window.addEventListener('pagehide',()=>this.close());
  }
  private key(){return this.place?`${this.place.id}:${this.year}`:'';}
  private saveDraft() {
    if(!this.place)return;
    const previous=this.drafts.get(this.key());
    const author=this.author.value,body=this.body.value,year=Number(this.era.value) as Year;
    const requestId=previous&&previous.author.trim()===author.trim()&&previous.body.trim()===body.trim()&&previous.year===year?previous.requestId:crypto.randomUUID();
    const draft={author,body,year,requestId};
    this.drafts.set(this.key(),draft);
    try{localStorage.setItem('solnechnaya-comment-draft:'+this.key(),JSON.stringify(draft));localStorage.setItem('solnechnaya-comment-name',draft.author);}catch{/* In-memory draft remains available in this tab. */}
    this.root.querySelector('#comment-count')!.textContent=`${draft.body.length} / ${BODY_LIMIT}`;
  }
  open(place:CommentPlace,year:Year) {
    if(this.place)this.saveDraft();this.controller?.abort();clearInterval(this.polling);this.generation++;
    this.place=place;this.year=year;this.list.replaceChildren();this.nextBefore=null;this.more.hidden=true;this.submit.disabled=this.busy;
    let draft=this.drafts.get(this.key());let name='';
    try{draft??=JSON.parse(localStorage.getItem('solnechnaya-comment-draft:'+this.key())??'null');name=localStorage.getItem('solnechnaya-comment-name')??'';}catch{/* Malformed/blocked storage does not hide the server's comments. */}
    this.author.value=typeof draft?.author==='string'?draft.author.slice(0,AUTHOR_LIMIT):name.slice(0,AUTHOR_LIMIT);
    this.body.value=typeof draft?.body==='string'?draft.body.slice(0,BODY_LIMIT):'';this.era.value=String([1985,2005,2025].includes(draft?.year??0)?draft!.year:year);
    if(draft&&typeof draft.requestId==='string'&&/^[0-9a-f-]{36}$/i.test(draft.requestId))this.drafts.set(this.key(),draft);
    this.root.querySelector('#comment-count')!.textContent=`${this.body.value.length} / ${BODY_LIMIT}`;
    this.status.textContent='Загружаю общие комментарии…';void this.refresh();
    this.polling=setInterval(()=>{if(!document.hidden&&!this.busy)void this.refresh();},20000);
  }
  close(){if(this.place)this.saveDraft();this.place=undefined;this.generation++;this.controller?.abort();clearInterval(this.polling);}
  private message(error:unknown) {
    return error instanceof Error&&error.name!=='TypeError'&&error.name!=='TimeoutError'?error.message:'Сервер комментариев сейчас недоступен. Текст остаётся в черновике; попробуй обновить позже.';
  }
  private append(items:PlaceComment[]) {
    for(const item of items) {
      if(this.list.querySelector(`[data-comment-id="${CSS.escape(item.id)}"]`))continue;
      const article=document.createElement('article');article.className='place-comment';article.dataset.commentId=item.id;
      const header=document.createElement('div'),name=document.createElement('strong'),year=document.createElement('span'),text=document.createElement('p'),time=document.createElement('time');
      name.textContent=item.author;year.textContent=String(item.year);header.append(name,year);text.textContent=item.body;
      time.dateTime=item.createdAt;time.textContent=new Date(item.createdAt).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'});
      article.append(header,text,time);this.list.append(article);
    }
  }
  private async refresh(older=false) {
    if(!this.place)return;const generation=this.generation;
    this.controller?.abort();this.controller=new AbortController();const controller=this.controller;
    try {
      const page=await this.client.list(this.place.id,older?this.nextBefore??undefined:undefined,controller.signal);
      if(generation!==this.generation)return;
      if(!older)this.list.replaceChildren();this.append(page.comments);this.nextBefore=page.nextBefore;this.more.hidden=page.nextBefore===null;
      this.root.querySelector('#comment-total')!.textContent=String(page.total);
      this.status.textContent=page.total?'':'Здесь пока нет историй. Можно оставить первую.';
    }catch(error){if(generation===this.generation&&!controller.signal.aborted)this.status.textContent=this.message(error);}
  }
  private async post() {
    if(!this.place||this.busy||!this.form.reportValidity())return;
    let draft:CommentDraft;try{draft=validateComment({author:this.author.value,body:this.body.value,year:Number(this.era.value) as Year});}catch(e){this.status.textContent=this.message(e);return;}
    const placeId=this.place.id,key=this.key(),stored=this.drafts.get(key),requestId=stored?.requestId??crypto.randomUUID(),generation=this.generation;
    this.drafts.set(key,{...draft,requestId});this.busy=true;for(const el of [this.author,this.body,this.era,this.submit])el.disabled=true;this.status.textContent='Публикую…';
    try {
      await this.client.post(placeId,draft,requestId);
      this.drafts.delete(key);try{localStorage.removeItem('solnechnaya-comment-draft:'+key);}catch{/* Server publication already succeeded. */}
      if(generation===this.generation){this.body.value='';this.root.querySelector('#comment-count')!.textContent=`0 / ${BODY_LIMIT}`;await this.refresh();this.status.textContent='Комментарий опубликован и виден всем посетителям.';}
    }catch(error){if(generation===this.generation)this.status.textContent=this.message(error);}
    finally{this.busy=false;for(const el of [this.author,this.body,this.era,this.submit])el.disabled=false;}
  }
}

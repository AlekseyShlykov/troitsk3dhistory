import {loadingLine} from './loading-lines';
import {ProgressBar} from './progress-bar';
/** Give the loading screen a paint before the next CPU-heavy phase. The
 * timeout also lets startup proceed when a background tab suspends rAF. */
export const paint=()=>new Promise<void>(resolve=>{
  let done=false;
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);resolve();};
  const timer=setTimeout(finish,100);
  requestAnimationFrame(()=>requestAnimationFrame(finish));
});

export class LoadingScreen {
  private value=0;
  private failed=false;
  private root=document.querySelector<HTMLElement>('#loading')!;
  private native=document.querySelector<HTMLProgressElement>('#loading-progress')!;
  private message=document.querySelector<HTMLElement>('#loading-message')!;
  private bar=new ProgressBar(this.root);
  constructor(){this.bar.begin('start',0);}
  /** `value`: how much of the work is done, in percent. The bar itself moves evenly between the reports. */
  update(value:number,message:string){
    if(this.failed)return;
    this.value=Math.max(this.value,Math.min(100,Math.round(value)));
    this.bar.report(this.value/100);
    const line=loadingLine(message);if(this.message.textContent!==line)this.message.textContent=line;
    this.native.setAttribute('aria-valuetext',`${this.value}% · ${message}`);
  }
  async stage(value:number,message:string){this.update(value,message);await paint();}
  async complete(){
    this.update(100,'Всё готово. Начинаем прогулку!');this.bar.finish();await paint();
    this.root.setAttribute('aria-busy','false');
    this.root.classList.add('finished');
  }
  fail(error:unknown){
    this.failed=true;this.bar.halt();this.root.dataset.status='error';this.root.setAttribute('aria-busy','false');
    document.querySelector('#loading-label')!.textContent='Загрузка остановлена';
    this.message.textContent=error instanceof Error?error.message:String(error);
    this.native.setAttribute('aria-valuetext',`Загрузка остановлена на ${this.value}%`);
    const retry=document.querySelector<HTMLButtonElement>('#loading-retry')!;retry.hidden=false;retry.onclick=()=>location.reload();
  }
}

/** The cover over the last picture while another year or place is built. */
export class TransitionCover {
  private root=document.querySelector<HTMLElement>('#time-transition')!;
  private title=this.root.querySelector<HTMLElement>('.transition-title')!;
  private message=this.root.querySelector<HTMLElement>('.transition-message')!;
  private native=this.root.querySelector('progress')!;
  private bar=new ProgressBar(this.root);
  open(kind:'year'|'travel',title:string,message:string){
    this.title.textContent=title;this.message.textContent=message;this.native.setAttribute('aria-label',title);
    this.bar.begin(kind);this.root.classList.add('traveling');this.root.removeAttribute('aria-hidden');
  }
  update(share:number,message:string){
    this.bar.report(share);
    if(share<1&&this.message.textContent!==message)this.message.textContent=message;
  }
  close(done:boolean){
    if(done)this.bar.finish();else this.bar.halt();
    this.root.classList.remove('traveling');this.root.setAttribute('aria-hidden','true');
  }
}

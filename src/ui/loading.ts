import {loadingLine} from './loading-lines';
/** Give the loading screen a paint before the next CPU-heavy phase. The
 * timeout also lets startup proceed when a background tab suspends rAF. */
const paint=()=>new Promise<void>(resolve=>{
  let done=false;
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);resolve();};
  const timer=setTimeout(finish,100);
  requestAnimationFrame(()=>requestAnimationFrame(finish));
});

export class LoadingScreen {
  private value=0;
  private failed=false;
  private root=document.querySelector<HTMLElement>('#loading')!;
  private bar=document.querySelector<HTMLProgressElement>('#loading-progress')!;
  private percent=document.querySelector<HTMLOutputElement>('#loading-percent')!;
  private message=document.querySelector<HTMLElement>('#loading-message')!;
  update(value:number,message:string){
    if(this.failed)return;
    this.value=Math.max(this.value,Math.min(100,Math.round(value)));
    this.bar.value=this.value;this.percent.value=this.value+'%';
    this.message.textContent=loadingLine(message);
    this.bar.setAttribute('aria-valuetext',`${this.value}% · ${message}`);
  }
  async stage(value:number,message:string){this.update(value,message);await paint();}
  async complete(){
    await this.stage(100,'Всё готово. Начинаем прогулку!');
    this.root.setAttribute('aria-busy','false');
    this.root.classList.add('finished');
  }
  fail(error:unknown){
    this.failed=true;this.root.dataset.status='error';this.root.setAttribute('aria-busy','false');
    document.querySelector('#loading-label')!.textContent='Загрузка остановлена';
    this.message.textContent=error instanceof Error?error.message:String(error);
    this.bar.setAttribute('aria-valuetext',`Загрузка остановлена на ${this.value}%`);
  }
}

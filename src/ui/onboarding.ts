/** Short, skippable introduction. The highlighted timeline remains interactive. */
export class Onboarding {
 private step=-1;private dismissed=false;private panel:HTMLElement;
 get active(){return this.step>=0&&!this.dismissed;}
 constructor(private timeline:HTMLElement,private done:()=>void){
  this.panel=document.createElement('aside');this.panel.id='onboarding';this.panel.hidden=true;this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-label','Начало прогулки');
  this.panel.innerHTML='<button id="onboarding-skip" type="button">Пропустить</button><span id="onboarding-progress"></span><h2 id="onboarding-title"></h2><p id="onboarding-text"></p><button id="onboarding-next" type="button">Далее</button>';
  document.body.append(this.panel);this.panel.querySelector<HTMLButtonElement>('#onboarding-next')!.onclick=()=>this.next();this.panel.querySelector<HTMLButtonElement>('#onboarding-skip')!.onclick=()=>this.skip();
  document.addEventListener('keydown',e=>{if(this.active&&['Enter','Space','Escape'].includes(e.code)){e.preventDefault();e.stopPropagation();this.handleKey(e.code);}},true);
 }
 start(){if(this.dismissed)return;this.step=0;this.show();}
 restart(){this.dismissed=false;this.start();}
 skip(){this.dismissed=true;this.step=-1;this.panel.hidden=true;this.timeline.classList.remove('tour-highlight');document.body.classList.remove('onboarding-active');this.done();}
 private next(){if(++this.step>2)this.skip();else this.show();}
 handleKey(code:string){if(!this.active)return false;if(code==='Escape')this.skip();else if(code==='Enter'||code==='Space')this.next();else if(this.step===0&&['Digit1','Digit2','Digit3'].includes(code))return false;return true;}
 private show(){
  const titles=['Город в трёх эпохах','Как передвигаться','Помогите уточнить карту'],texts=['Выберите внизу 1985, 2005 или 2025 год. Переключайте годы, чтобы сравнить одно и то же место в Троицке.',
    'Идите вперёд и назад с помощью W и S, поворачивайте клавишами A и D. Чтобы осмотреться, удерживайте кнопку мыши и двигайте мышью. Нажмите X, чтобы сесть на велосипед, или Z, чтобы взлететь.',
    'Встаньте там, откуда сделан ваш снимок, и повторите ракурс. Нажмите «Фото» или F, прикрепите фотографию и выберите её эпоху. Так мы сможем точнее воссоздать город.'];
  this.panel.hidden=false;document.body.classList.add('onboarding-active');this.timeline.classList.toggle('tour-highlight',this.step===0);this.panel.dataset.step=String(this.step);
  this.panel.querySelector('#onboarding-progress')!.textContent=`${this.step+1} / 3`;this.panel.querySelector('#onboarding-title')!.textContent=titles[this.step];this.panel.querySelector('#onboarding-text')!.textContent=texts[this.step];const button=this.panel.querySelector<HTMLButtonElement>('#onboarding-next')!;button.textContent=this.step===2?'Начать прогулку':'Далее';button.focus();
 }
}

import {clockText,minutesOfDay,saveClimate,weatherTypes,type Climate} from '../environment/climate';

const labels={sunny:'Солнечно',cloudy:'Облачно',rain:'Дождь'};
export function climateControls(c:Climate,refresh:()=>void,release:()=>void){
  const button=document.querySelector<HTMLButtonElement>('#climate-toggle')!;
  const dialog=document.querySelector<HTMLDialogElement>('#climate-dialog')!;
  const slider=dialog.querySelector<HTMLInputElement>('#hour')!;
  const auto=dialog.querySelector<HTMLButtonElement>('#auto-time')!;
  const run=document.querySelector<HTMLButtonElement>('#clock-run')!;
  const title=button.querySelector('time')!,output=dialog.querySelector('output')!;
  const presets=dialog.querySelectorAll<HTMLButtonElement>('[data-hour]');
  const choices=dialog.querySelectorAll<HTMLButtonElement>('[data-weather]');
  const label=()=>c.weather==='sunny'&&(c.hour<5||c.hour>=20)?'Ясно':labels[c.weather];
  function syncClock(){
    const time=clockText(c.hour);
    if(title.textContent===time)return;
    const icon=c.weather==='sunny'&&(c.hour<5||c.hour>=20)?'moon':c.weather;
    if(button.dataset.icon!==icon){sync();return;}
    updateTime(time);
  }
  function updateTime(time:string){
    title.textContent=time;output.textContent=time;slider.setAttribute('aria-valuetext',time);
    slider.value=String(minutesOfDay(c.hour));
    button.title='Время и погода · '+time+' · '+label();
    button.setAttribute('aria-label',button.title);
  }
  function sync(){
    const night=c.hour<5||c.hour>=20;
    updateTime(clockText(c.hour));
    button.dataset.icon=c.weather==='sunny'&&night?'moon':c.weather;
    const action=c.cycle?'Остановить время':'Запустить время';
    if(auto.textContent!==action)auto.textContent=action;
    run.title=action+' · 10 игровых минут за секунду';
    run.setAttribute('aria-label',action);
    for(const control of [auto,run])control.setAttribute('aria-pressed',String(c.cycle));
    for(const b of choices){
      b.setAttribute('aria-pressed',String(b.dataset.weather===c.weather));
      if(b.dataset.weather==='sunny')b.textContent=night?'Ясно':labels.sunny;
    }
    for(const b of presets)b.setAttribute('aria-pressed',String(Number(b.dataset.hour)===c.hour&&!c.cycle));
  }
  function apply(){saveClimate(c);refresh();sync();}
  function setHour(hour:number){c.hour=hour;c.cycle=false;apply();}
  for(const b of choices)b.onclick=()=>{c.weather=b.dataset.weather as Climate['weather'];apply();};
  for(const b of presets)b.onclick=()=>setHour(Number(b.dataset.hour));
  slider.oninput=()=>setHour(Number(slider.value)/60);
  auto.onclick=run.onclick=()=>{c.cycle=!c.cycle;apply();};
  button.onclick=()=>{release();sync();dialog.showModal();};
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  };
  sync();
  return {syncClock,toggleNight:()=>setHour(c.hour>=5&&c.hour<20?23:10),
    nextWeather:()=>{c.weather=weatherTypes[(weatherTypes.indexOf(c.weather)+1)%weatherTypes.length];apply();return label();}};
}

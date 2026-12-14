import {clockText,minutesOfDay,saveClimate,weatherTypes,type Climate} from '../environment/climate';

const labels={sunny:'Солнечно',cloudy:'Облачно',rain:'Дождь'};
export function climateControls(c:Climate,refresh:()=>void,release:()=>void){
  const button=document.querySelector<HTMLButtonElement>('#climate-toggle')!;
  const dialog=document.querySelector<HTMLDialogElement>('#climate-dialog')!;
  const slider=dialog.querySelector<HTMLInputElement>('#hour')!;
  const auto=dialog.querySelector<HTMLInputElement>('#auto-time')!;
  const title=button.querySelector('time')!,output=dialog.querySelector('output')!;
  const presets=dialog.querySelectorAll<HTMLButtonElement>('[data-hour]');
  const choices=dialog.querySelectorAll<HTMLButtonElement>('[data-weather]');
  const label=()=>c.weather==='sunny'&&(c.hour<5||c.hour>=20)?'Ясно':labels[c.weather];
  function sync(){
    const time=clockText(c.hour),night=c.hour<5||c.hour>=20;
    title.textContent=time;output.textContent=time;slider.setAttribute('aria-valuetext',time);
    button.title='Время и погода · '+time+' · '+label();
    button.setAttribute('aria-label',button.title);
    button.dataset.icon=c.weather==='sunny'&&night?'moon':c.weather;
    auto.checked=c.cycle;slider.value=String(minutesOfDay(c.hour));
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
  auto.onchange=()=>{c.cycle=auto.checked;apply();};
  button.onclick=()=>{release();sync();dialog.showModal();};
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  };
  sync();
  return {sync,toggleNight:()=>setHour(c.hour>=5&&c.hour<20?23:10),
    nextWeather:()=>{c.weather=weatherTypes[(weatherTypes.indexOf(c.weather)+1)%weatherTypes.length];apply();return label();}};
}

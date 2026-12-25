import {expectedTime,rememberTime,SteadyProgress,type Journey} from './steady-progress';

/** How far ahead the movement is handed to the browser, in steps of so many milliseconds. It then
 * goes on by itself while the page is busy building and cannot draw. */
const STEP=500,STEPS=20,BEAT=90;
/** Height of a line of figures, in em. */
const LINE=1.25;
const percentOf=(share:number)=>Math.floor(share*100+1e-6);

/** A progress bar that moves evenly. The native element stays for screen readers and for tests; what is
 * seen is a strip and a column of figures. The browser moves both without the page's help, so the
 * figure always says what the strip shows. */
export class ProgressBar{
  private pace?:SteadyProgress;private kind:Journey='start';private timer=0;private motion?:Animation;
  private figures?:Animation;
  private strip:HTMLElement;private native:HTMLProgressElement;private column:HTMLElement;
  /** `root` holds a native progress bar, a strip `.bar-strip` and a column of figures `.bar-figures`. */
  constructor(root:HTMLElement){
    this.native=root.querySelector('progress')!;this.strip=root.querySelector('.bar-strip')!;this.column=root.querySelector('.bar-figures')!;
    this.column.textContent=Array.from({length:101},(_,i)=>i+'%').join('\n');
  }
  /** `started`: when the work began, if that was before the page could show it. */
  begin(kind:Journey,started=performance.now()){
    this.stop();this.kind=kind;
    // Until the program is here the strip creeps by a style rule: go on from where that is.
    const now=performance.now(),shown=started<now?Number(/matrix\(([\d.]+)/.exec(getComputedStyle(this.strip).transform)?.[1]??0):0;
    this.strip.style.animation=this.column.style.animation='none';this.native.value=0;this.write(shown);
    this.pace=new SteadyProgress(expectedTime(kind),now,started,shown);
    this.move();
    this.timer=window.setInterval(()=>{this.pace!.adjust(performance.now());this.move();},BEAT);
  }
  /** `share`: work done, 0…1. */
  report(share:number){this.pace?.report(share,performance.now());}
  /** The rest of the way in one short run. The time is remembered for the next loading. */
  finish(){
    const pace=this.pace;if(!pace)return;
    const now=performance.now(),from=pace.value(now);rememberTime(this.kind,pace.spent(now));
    pace.finish();this.stop();this.play([from,from+(1-from)*.75,1],130);this.write(1);
  }
  /** Leave the bar where it is, after a failure. */
  halt(){if(!this.pace)return;const at=this.pace.value(performance.now());this.stop();this.stand(at);this.write(at);}
  private stop(){clearInterval(this.timer);this.timer=0;this.motion?.cancel();this.figures?.cancel();this.motion=this.figures=undefined;this.pace=undefined;}
  private move(){
    const path=this.pace!.path(performance.now(),STEP,STEPS);
    this.play(path,STEP);this.write(path[0]);
  }
  private play(path:number[],step:number){
    const duration=step*(path.length-1),timing={duration,fill:'forwards' as const};
    const next=this.strip.animate?.(path.map(v=>({transform:`scaleX(${v})`})),timing);
    if(!next){this.stand(path[0]);return;}
    const figures=this.column.animate(turns(path).map(({at,percent})=>({offset:at,transform:line(percent),easing:'step-end'})),timing);
    this.motion?.cancel();this.figures?.cancel();this.motion=next;this.figures=figures;
  }
  private stand(at:number){this.strip.style.transform=`scaleX(${at})`;this.column.style.transform=line(percentOf(at));}
  private write(share:number){
    const percent=percentOf(share);
    if(this.native.value!==percent||!percent)this.native.value=percent;
  }
}
const line=(percent:number)=>`translateY(${-percent*LINE}em)`;
/** When the figure changes along the way of the strip: parts of the whole time, 0…1. */
export function turns(path:number[]){
  const list=[{at:0,percent:percentOf(path[0])}],parts=path.length-1;
  for(let i=0;i<parts;i++)for(let p=percentOf(path[i])+1;p<=percentOf(path[i+1]);p++)
    list.push({at:Math.min(1,(i+Math.max(0,p/100-path[i])/(path[i+1]-path[i]))/parts),percent:p});
  list.push({at:1,percent:percentOf(path[parts])});
  return list;
}

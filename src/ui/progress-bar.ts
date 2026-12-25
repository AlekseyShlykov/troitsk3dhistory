import {expectedTime,rememberTime,SteadyProgress,type Journey} from './steady-progress';

/** How far ahead the movement is handed to the browser. It then goes on by itself
 * while the page is busy building and cannot draw. */
const AHEAD=5000,BEAT=90;

/** A progress bar that moves evenly. The native element stays for screen readers and for tests;
 * what is seen is a strip that the browser moves without the page's help. */
export class ProgressBar{
  private pace?:SteadyProgress;private kind:Journey='start';private timer=0;private motion?:Animation;
  private strip:HTMLElement;private native:HTMLProgressElement;private figure:HTMLElement|null;
  /** `root` holds a native progress bar, a strip `.bar-strip`, and maybe a place for the figure. */
  constructor(root:HTMLElement){
    this.native=root.querySelector('progress')!;this.strip=root.querySelector('.bar-strip')!;this.figure=root.querySelector('output');
  }
  /** `started`: when the work began, if that was before the page could show it. */
  begin(kind:Journey,started=performance.now()){
    this.stop();this.kind=kind;
    // Until the program is here the strip creeps by a style rule: go on from where that is.
    const now=performance.now(),shown=started<now?Number(/matrix\(([\d.]+)/.exec(getComputedStyle(this.strip).transform)?.[1]??0):0;
    this.strip.style.animation='none';this.native.value=0;this.write(shown);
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
    pace.finish();this.stop();this.play(from,1,260,'ease-out');this.write(1);
  }
  /** Leave the bar where it is, after a failure. */
  halt(){if(!this.pace)return;const at=this.pace.value(performance.now());this.stop();this.strip.style.transform=`scaleX(${at})`;this.write(at);}
  private stop(){clearInterval(this.timer);this.timer=0;this.motion?.cancel();this.motion=undefined;this.pace=undefined;}
  private move(){
    const now=performance.now(),pace=this.pace!,from=pace.value(now),to=pace.value(now+AHEAD);
    this.play(from,to,AHEAD,'linear');this.write(from);
  }
  private play(from:number,to:number,duration:number,easing:string){
    const next=this.strip.animate?.([{transform:`scaleX(${from})`},{transform:`scaleX(${to})`}],{duration,easing,fill:'forwards'});
    if(next){this.motion?.cancel();this.motion=next;}else this.strip.style.transform=`scaleX(${from})`;
  }
  private write(share:number){
    const percent=Math.floor(share*100+1e-6);
    if(this.native.value!==percent||!percent)this.native.value=percent;
    if(this.figure&&this.figure.textContent!==percent+'%')this.figure.textContent=percent+'%';
  }
}

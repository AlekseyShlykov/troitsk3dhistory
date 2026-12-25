/** Turns uneven reports of finished work into an even movement.
 *
 * The bar never waits for the next report: it moves at the speed at which the rest should be done,
 * judged by how long the same took before on this device and by what is done already. When the work
 * falls behind, the bar slows down instead of stopping; it reaches the end only with the work. */
export class SteadyProgress{
  private at=0;private speed=0;private since:number;private real=0;private done=false;
  private readonly started:number;
  /** `expected`: how long the whole is likely to take, in milliseconds; `started`: when it began;
   * `at`: what is shown already. */
  constructor(private expected:number,now:number,started=now,at=0){this.since=now;this.started=started;this.at=at;this.speed=(1-at)/Math.max(expected-(now-started),expected*.3);}
  /** Share to show at a moment, also a future one if nothing is reported until then. */
  value(now:number){return this.done?1:Math.min(LIMIT,this.at+this.speed*Math.max(0,now-this.since));}
  /** Work done so far, 0…1. Reports may come rarely, all at once, or go back: none of it shows. */
  report(real:number,now:number){this.real=Math.max(this.real,Math.min(1,real));this.adjust(now);}
  /** Choose the speed again. Called a few times a second; several calls in a row change little. */
  adjust(now:number){
    if(this.done)return;
    const was=this.since,shown=this.value(now),spent=now-this.started;
    // The more is done, the more its own pace counts against the memory of earlier times.
    const own=this.real>.02?spent/this.real:0,trust=Math.min(1,this.real*1.4);
    const whole=Math.max(this.expected*(1-trust)+own*trust,spent);
    const left=Math.max(whole-spent,this.expected*(1-this.real)*.3,150);
    let speed=(1-shown)/left;
    const ahead=shown-this.real;
    speed*=ahead>0?Math.max(.08,1-ahead/.32):Math.min(2,1-ahead*2);
    // Close to the end there must always be some way left.
    speed=Math.min(speed,Math.max(0,LIMIT-shown)/900,1/400);
    this.at=shown;this.since=now;
    this.speed+=(speed-this.speed)*(1-Math.exp(-(now-was)/260));
  }
  finish(){this.done=true;}
  /** Time the whole has taken so far. */
  spent(now:number){return now-this.started;}
}
/** Shown at most while anything is still to be done. */
const LIMIT=.985;

const KEY='troitsk-pace-v1';
const usual={start:8000,year:2600,travel:1500};
export type Journey=keyof typeof usual;
/** What to expect of a loading: how long it took the last times on this device. */
export function expectedTime(kind:Journey):number{
  try{const ms=JSON.parse(localStorage.getItem(KEY)??'{}')[kind];if(Number.isFinite(ms)&&ms>200&&ms<120000)return ms;}catch{/* Without memory the usual time does. */}
  return usual[kind];
}
export function rememberTime(kind:Journey,ms:number){
  try{
    const all=JSON.parse(localStorage.getItem(KEY)??'{}'),before=Number.isFinite(all[kind])?all[kind]:ms;
    all[kind]=Math.round(before*.4+ms*.6);localStorage.setItem(KEY,JSON.stringify(all));
  }catch{/* Optional memory. */}
}

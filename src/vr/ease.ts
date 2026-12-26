/** Shares of the chosen distance, from the best to the least. */
const STEPS=[1,.8,.64,.5];
/** Nearer than this the haze would hide the street itself. */
const LEAST=160;
/** Frames a second that must hold; displays that ask for more are not fed for it. */
const ENOUGH=72;
const WINDOW=1.5,PATIENCE=20,RETURN=120;

/** Headsets differ in strength and streets in weight, and a picture that lags behind the head makes
 * people sick. While frames are missing the haze comes nearer, step by step; when all is well for a
 * while it goes back, unless that has just been too much. */
export class Ease{
  /** Metres of the city that are shown now. */
  range:number;
  private steps:number[];private step=0;private top=0;private time=0;private frames=0;private bad=0;private good=0;private raised=Infinity;
  constructor(full:number){this.steps=[...new Set(STEPS.map(share=>Math.max(Math.min(LEAST,full),share*full)))];this.range=full;}
  /** `real`: seconds since the last frame. `rate`: what the display asks for, or nothing while its picture says nothing about us. */
  frame(real:number,rate:number|undefined){
    if(rate===undefined)this.time=this.frames=this.bad=0;
    else{this.time+=real;this.frames++;this.raised+=real;if(this.time>=WINDOW)this.judge(this.frames/this.time,Math.min(rate,ENOUGH));}
    const goal=this.steps[this.step];
    this.range=goal<this.range?Math.max(goal,this.range-real*60):Math.min(goal,this.range+real*15);
  }
  private judge(rate:number,wanted:number){
    this.time=this.frames=0;
    if(rate<wanted*.88){
      // One slow moment may have been anything; two in a row are the city.
      this.good=0;if(++this.bad<2||this.step===this.steps.length-1)return;
      this.bad=0;this.step++;if(this.raised<WINDOW*8)this.top=this.step;
      return;
    }
    this.bad=0;const calm=++this.good*WINDOW;
    if(calm>=RETURN)this.top=0;
    if(this.step>this.top&&calm>=PATIENCE){this.step--;this.good=0;this.raised=0;}
  }
}

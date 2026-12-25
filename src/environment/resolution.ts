/** Keeps the picture smooth on a weak graphics card: fewer pixels while frames are late, all of
 * them again when there is time. A frame may be late for other reasons, so each step is tried
 * first and taken back when it has not helped. */
export class Resolution{
  /** Device pixels per drawn pixel. */
  scale:number;
  private frames:number[]=[];private trial?:{from:number;before:number};
  private rest=0;private patience=8;
  /** `late` and `calm` are frame times in ms. */
  constructor(private best:number,private late=1000/42,private calm=1000/56){this.scale=best;}
  /** Softer than this would be seen at once. */
  private get worst(){return Math.max(this.best,Math.min(2,this.best*1.5));}
  /** Another quality was chosen. */
  reset(best:number){this.best=this.scale=best;this.frames=[];this.trial=undefined;this.rest=0;this.patience=8;}
  /** Call every frame with its length; `busy` while something else slows the frames down. Returns whether the scale has changed. */
  update(ms:number,busy=false){
    // A pause, a hidden page or a street being built says nothing about the graphics card.
    if(busy||ms>250){this.frames=[];if(ms>250)this.trial=undefined;return false;}
    this.rest-=ms/1000;this.frames.push(ms);
    if(this.frames.length<30||this.frames.reduce((a,b)=>a+b,0)<1200)return false;
    // The mean without the odd hitch: on a 60 Hz screen a late frame takes exactly two turns.
    const sorted=this.frames.sort((a,b)=>a-b),kept=sorted.slice(0,Math.ceil(sorted.length*.9)),usual=kept.reduce((a,b)=>a+b,0)/kept.length,{trial}=this;
    this.frames=[];this.trial=undefined;
    if(trial){
      const sharpened=trial.from>this.scale;
      // Sharper again, but the frames have become late: back, and wait longer before the next try.
      if(sharpened&&usual>this.late){this.pause();return this.set(trial.from);}
      // Coarser without being faster: the processor is the bottleneck, so keep the sharp picture.
      if(!sharpened&&usual>trial.before*.95){this.pause();return this.set(trial.from);}
    }
    if(usual>this.late&&this.scale<this.worst-.01&&(trial||this.rest<=0)){this.trial={from:this.scale,before:usual};return this.set(Math.min(this.worst,this.scale*1.2));}
    if(usual<this.calm&&this.scale>this.best+.01&&this.rest<=0){this.trial={from:this.scale,before:usual};this.rest=this.patience;return this.set(Math.max(this.best,this.scale/1.2));}
    return false;
  }
  private pause(){this.rest=this.patience;this.patience=Math.min(240,this.patience*2);}
  private set(scale:number){const changed=Math.abs(scale-this.scale)>.001;this.scale=scale;return changed;}
}

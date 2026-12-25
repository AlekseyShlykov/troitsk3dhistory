/** Keeps the picture smooth on a weak graphics card: fewer pixels while frames are late, all of
 * them again when there is time. A frame may be late for other reasons, so each step is tried
 * first and taken back when it has not helped. */
export class Resolution{
  /** Device pixels per drawn pixel. */
  scale:number;
  private frames:number[]=[];private trial?:{from:number;before:number};
  private rest=0;private patience=8;
  /** A scale to go back to at the next stop. */
  private back?:number;
  /** `late` and `calm` are frame times in ms. */
  constructor(private best:number,private late=1000/42,private calm=1000/56){this.scale=best;}
  /** Softer than this would be seen at once. */
  private get worst(){return Math.max(this.best,Math.min(2,this.best*1.5));}
  /** Another quality was chosen. */
  reset(best:number){this.best=this.scale=best;this.frames=[];this.trial=this.back=undefined;this.rest=0;this.patience=8;}
  /** Call every frame with its length; `busy` while something else slows the frames down; `still` when
   * nothing moves in the picture. Returns whether the scale has changed.
   * To change it the browser makes a new canvas, which holds up the picture for almost a tenth of a second.
   * Someone on the way gets one such step at most, straight to what is needed; the others wait for a stop. */
  update(ms:number,busy=false,still=true){
    // A pause, a hidden page or a street being built says nothing about the graphics card.
    if(busy||ms>250){this.frames=[];if(ms>250)this.trial=undefined;return false;}
    this.rest-=ms/1000;this.frames.push(ms);
    if(this.back!==undefined&&still){const scale=this.back;this.back=undefined;this.frames=[];return this.set(scale);}
    if(this.frames.length<30||this.frames.reduce((a,b)=>a+b,0)<1200)return false;
    // The mean without the odd hitch: on a 60 Hz screen a late frame takes exactly two turns.
    const sorted=this.frames.sort((a,b)=>a-b),kept=sorted.slice(0,Math.ceil(sorted.length*.9)),usual=kept.reduce((a,b)=>a+b,0)/kept.length,{trial}=this;
    this.frames=[];this.trial=undefined;
    if(trial){
      const sharpened=trial.from>this.scale;
      // Sharper again, but the frames have become late: back, and wait longer before the next try.
      // Coarser without being faster: the processor is the bottleneck, so keep the sharp picture.
      if(sharpened?usual>this.late:usual>trial.before*.95){
        this.pause();if(still)return this.set(trial.from);
        this.back=trial.from;return false;
      }
    }
    if(usual>this.late&&this.scale<this.worst-.01&&this.back===undefined&&(still?trial||this.rest<=0:this.rest<=0)){
      this.trial={from:this.scale,before:usual};
      // The time of a frame follows its pixels at best.
      const step=still?1.2:Math.max(1.2,Math.min(1.5,Math.sqrt(usual/(this.late*.85))));
      if(!still)this.rest=this.patience;
      return this.set(Math.min(this.worst,this.scale*step));
    }
    if(still&&usual<this.calm&&this.scale>this.best+.01&&this.rest<=0){this.trial={from:this.scale,before:usual};this.rest=this.patience;return this.set(Math.max(this.best,this.scale/1.2));}
    return false;
  }
  private pause(){this.rest=this.patience;this.patience=Math.min(240,this.patience*2);}
  private set(scale:number){const changed=Math.abs(scale-this.scale)>.001;this.scale=scale;return changed;}
}

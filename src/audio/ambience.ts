/** Original synthesized ambience, never presented as historical field recordings. */
export class Ambience {
  private context?:AudioContext;private gain?:GainNode;private wind?:AudioBufferSourceNode;
  enabled=false;private distance=0;private birdAt=0;
  async toggle(volume:number){
    this.enabled=!this.enabled;
    if(this.enabled) {
      if(!this.context) {
        this.context=new AudioContext();this.gain=this.context.createGain();this.gain.connect(this.context.destination);
        const buffer=this.context.createBuffer(1,this.context.sampleRate*3,this.context.sampleRate),channel=buffer.getChannelData(0);
        let last=0;for(let i=0;i<channel.length;i++){last=(last+Math.random()*.03-.015)/1.015;channel[i]=last;}
        this.wind=this.context.createBufferSource();this.wind.buffer=buffer;this.wind.loop=true;
        const filter=this.context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=600;this.wind.connect(filter);filter.connect(this.gain);this.wind.start();
      }
      await this.context.resume();
    }
    this.volume(volume);return this.enabled;
  }
  volume(volume:number){if(this.context&&this.gain)this.gain.gain.setTargetAtTime(this.enabled?volume*.35:0,this.context.currentTime,.2);}
  update(dt:number,speed:number,year:number){
    if(!this.enabled||!this.context||!this.gain)return;
    this.distance+=speed*dt;
    if(this.distance>.74){this.distance=0;this.tone(95+Math.random()*40,.06,.11);}
    this.birdAt-=dt;
    if(this.birdAt<0){this.birdAt=4+Math.random()*8;this.tone(2200+Math.random()*900,.13,year===1985?.045:.03);}
  }
  private tone(frequency:number,duration:number,volume:number){
    const ctx=this.context!,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(frequency,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(frequency*.66,ctx.currentTime+duration);
    gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(this.gain!);osc.start();osc.stop(ctx.currentTime+duration);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  dispose(){this.wind?.stop();void this.context?.close();}
}

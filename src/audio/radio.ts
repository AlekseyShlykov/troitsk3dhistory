/** In-game radio on R. The playlist lives in public/audio/radio/playlist.json;
 * it is empty until licensed tracks are added, and the radio says so. */
export interface RadioTrack {title:string;file:string;license?:string;source?:string}
export class Radio {
  on=false;tracks:RadioTrack[]=[];index=0;private audio?:HTMLAudioElement;private loaded?:Promise<void>;
  constructor(private base:string,private notify:(text:string)=>void){}
  private load(){
    this.loaded??=fetch(this.base+'playlist.json').then(r=>r.ok?r.json():{tracks:[]}).then((p:{tracks?:RadioTrack[]})=>{this.tracks=Array.isArray(p.tracks)?p.tracks:[];}).catch(()=>{this.tracks=[];});
    return this.loaded;
  }
  get current(){return this.tracks[this.index]?.title??null;}
  async toggle(volume:number){
    await this.load();
    this.on=!this.on;
    if(!this.on){this.audio?.pause();this.notify('Радио выключено · R');return false;}
    if(!this.tracks.length){this.notify('Радио включено · треков пока нет · R — выключить');return true;}
    this.play(volume);return true;
  }
  private play(volume:number){
    const track=this.tracks[this.index%this.tracks.length];
    this.audio?.pause();this.audio=new Audio(this.base+track.file);this.audio.volume=Math.max(0,Math.min(1,volume));
    this.audio.onended=()=>{this.index=(this.index+1)%this.tracks.length;if(this.on)this.play(volume);};
    void this.audio.play().then(()=>this.notify('Радио · '+track.title)).catch(()=>this.notify('Радио: не удалось воспроизвести «'+track.title+'»'));
  }
  volume(v:number){if(this.audio)this.audio.volume=Math.max(0,Math.min(1,v));}
  dispose(){this.audio?.pause();this.audio=undefined;}
}

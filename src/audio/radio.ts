/** In-game radio on R. The playlist lives in public/audio/radio/playlist.json; how to add music: docs/radio.md. */
export interface RadioTrack {title:string;file:string;license?:string;source?:string}

/** A new order of the list that does not begin with the track heard last. */
export function shuffled<T>(list:readonly T[],last?:T,random=Math.random){
  const order=[...list];
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  if(order.length>1&&order[0]===last)order.push(order.shift()!);
  return order;
}

export class Radio {
  on=false;tracks:RadioTrack[]=[];private index=-1;private audio?:HTMLAudioElement;private loaded?:Promise<void>;
  constructor(private base:string,private notify:(text:string)=>void){}
  private load(){
    this.loaded??=fetch(this.base+'playlist.json').then(r=>r.ok?r.json():{tracks:[]}).then((p:{tracks?:RadioTrack[]})=>{this.tracks=Array.isArray(p.tracks)?shuffled(p.tracks):[];}).catch(()=>{this.tracks=[];});
    return this.loaded;
  }
  get current(){return this.tracks[this.index]?.title??null;}
  async toggle(volume:number){
    if(!this.audio){
      // One player for all tracks: Safari lets only a player that was woken by a finger go on by itself.
      this.audio=new Audio();this.audio.onended=()=>{if(this.on)this.next();};this.audio.load();
    }
    await this.load();
    this.on=!this.on;
    if(!this.on){this.audio?.pause();this.notify('Радио выключено · R');return false;}
    if(!this.tracks.length){this.notify('Радио включено · треков пока нет · R — выключить');return true;}
    this.volume(volume);this.next();return true;
  }
  /** Every track is heard once before any comes again. */
  private next(){
    const {audio}=this;if(!audio)return;
    if(++this.index>=this.tracks.length){this.tracks=shuffled(this.tracks,this.tracks[this.tracks.length-1]);this.index=0;}
    const track=this.tracks[this.index];audio.src=this.base+track.file;
    void audio.play().then(()=>this.notify('Радио · '+track.title)).catch((error:unknown)=>{
      // Switched off or on to another track before this one began.
      if(!(error instanceof DOMException&&error.name==='AbortError'))this.notify('Радио: не удалось воспроизвести «'+track.title+'»');
    });
  }
  volume(v:number){if(this.audio)this.audio.volume=Math.max(0,Math.min(1,v));}
  dispose(){this.on=false;this.audio?.pause();this.audio=undefined;}
}

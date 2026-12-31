import {afterEach,describe,expect,it,vi} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {Radio,shuffled} from '../src/audio/radio';

describe('the order of the radio',()=>{
  const list=Array.from({length:44},(_,i)=>i);
  it('holds every track once and is a new one each time',()=>{
    const a=shuffled(list),b=shuffled(list);expect([...a].sort((x,y)=>x-y)).toEqual(list);expect(a).not.toEqual(b);expect(list[0]).toBe(0);
  });
  it('gives every track the same chance to be the first',()=>{
    const first=new Array(4).fill(0);for(let i=0;i<8000;i++)first[shuffled([0,1,2,3])[0]]++;
    for(const n of first)expect(Math.abs(n-2000)).toBeLessThan(250);
  });
  it('does not repeat the last track at once',()=>{for(let i=0;i<300;i++)expect(shuffled([1,2,3],2)[0]).not.toBe(2);expect(shuffled([1],1)).toEqual([1]);expect(shuffled([])).toEqual([]);});
});
describe('the radio',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('plays all tracks before any comes again, and another one after it was switched off',async()=>{
    const heard:string[]=[],players:{onended?:()=>void;volume:number}[]=[];
    vi.stubGlobal('Audio',class{src='';volume=1;onended?:()=>void;constructor(){players.push(this);}load(){}pause(){}play(){heard.push(this.src);return Promise.resolve();}});
    const tracks=Array.from({length:6},(_,i)=>({title:'t'+i,file:i+'.mp3'}));vi.stubGlobal('fetch',async()=>({ok:true,json:async()=>({tracks})}));
    const radio=new Radio('r/',()=>{});await radio.toggle(.3);
    for(let i=0;i<11;i++)players[0].onended!();
    expect(new Set(heard.slice(0,6)).size).toBe(6);expect(new Set(heard.slice(6,12)).size).toBe(6);expect(heard[6]).not.toBe(heard[5]);
    expect(players).toHaveLength(1);expect(players[0].volume).toBe(.3);
    radio.volume(.8);players[0].onended!();expect(players[0].volume).toBe(.8);
    const last=heard.at(-1);await radio.toggle(.8);await radio.toggle(.8);expect(heard.at(-1)).not.toBe(last);
  });
  it('has a file for every track of the list',()=>{
    const {tracks}=JSON.parse(readFileSync('public/audio/radio/playlist.json','utf8'));
    for(const t of tracks){expect(t.title&&t.license&&t.source).toBeTruthy();expect(existsSync('public/audio/radio/'+t.file),t.file).toBe(true);}
    expect(new Set(tracks.map((t:{file:string})=>t.file)).size).toBe(tracks.length);
  });
});

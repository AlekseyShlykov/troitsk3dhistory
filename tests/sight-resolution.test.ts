import {describe,expect,it} from 'vitest';
import {Sight} from '../src/world/sight';
import {Resolution} from '../src/environment/resolution';

describe('the haze while the city is still being built',()=>{
  it('opens gradually and never uncovers a street that is not there',()=>{
    const sight=new Sight(250,500);expect(sight.range).toBe(250);
    for(let i=0;i<200;i++){const was=sight.range;sight.update(1/60,320,500);expect(sight.range).toBeGreaterThanOrEqual(was);expect(sight.range).toBeLessThanOrEqual(320);expect(sight.range-was).toBeLessThan(8);}
    expect(sight.range).toBeCloseTo(320,0);
    for(let i=0;i<300;i++)sight.update(1/60,Infinity,500);
    expect(sight.range).toBe(500);expect(sight.update(1/60,Infinity,500)).toBe(false);
    // What has been seen is not hidden again by a new street far ahead.
    sight.update(1/60,300,500);expect(sight.range).toBe(500);
  });
  it('follows a shorter view distance at once and starts anew elsewhere',()=>{
    const sight=new Sight(250,500);for(let i=0;i<300;i++)sight.update(1/60,Infinity,500);
    sight.update(1/60,Infinity,200);expect(sight.range).toBe(200);
    sight.restart(500);expect(sight.range).toBe(250);sight.restart(180);expect(sight.range).toBe(180);
  });
});
describe('the picture on a graphics card that cannot keep up',()=>{
  /** Seconds of frames, each as long as the drawn pixels and the rest of the work take. */
  const play=(r:Resolution,seconds:number,frame:(scale:number)=>number)=>{let changes=0;for(let t=0;t<seconds;){const ms=frame(r.scale);t+=ms/1000;if(r.update(ms))changes++;}return changes;};
  it('is left alone while frames are in time',()=>{
    const r=new Resolution(1.3);expect(play(r,60,()=>16.7)).toBe(0);expect(play(r,60,()=>22)).toBe(0);expect(r.scale).toBe(1.3);
  });
  it('gets softer until frames are in time, but no softer than one would bear',()=>{
    const slow=(share:number)=>(scale:number)=>5+share/scale**2;
    const r=new Resolution(1.3);play(r,30,slow(60));expect(r.scale).toBeGreaterThan(1.5);expect(slow(60)(r.scale)).toBeLessThan(1000/42);
    const worst=new Resolution(1.3);play(worst,60,slow(400));expect(worst.scale).toBeCloseTo(1.95,2);
    const low=new Resolution(1.8);play(low,60,slow(400));expect(low.scale).toBe(2);
  });
  it('stays sharp when fewer pixels do not help',()=>{
    const r=new Resolution(1);const changes=play(r,60,()=>40);expect(r.scale).toBe(1);expect(changes).toBeLessThanOrEqual(8);
  });
  it('gets sharp again when there is time, without going back and forth',()=>{
    const r=new Resolution(1);play(r,20,s=>5+30/s**2);expect(r.scale).toBeGreaterThan(1);
    play(r,60,()=>12);expect(r.scale).toBe(1);
    // Fast enough only while soft: few changes in five minutes.
    const edge=new Resolution(1),late=(s:number)=>s<1.15?26:16.7;play(edge,20,late);expect(play(edge,300,late)).toBeLessThan(16);
  });
  it('does not make a new canvas again and again on the way',()=>{
    const r=new Resolution(1),steps:number[]=[];
    for(let t=0,i=0;t<120;i++){const ms=8+30/r.scale**2+(i%7===0?6:0);t+=ms/1000;if(r.update(ms,false,false))steps.push(t);}
    expect(steps.length).toBeLessThanOrEqual(2);expect(r.scale).toBeGreaterThan(1.2);
    // There is time again: the sharp picture comes back at a stop, not on the move.
    for(let t=0;t<60;t+=.012)expect(r.update(12,false,false)).toBe(false);
    play(r,60,()=>12);expect(r.scale).toBe(1);
  });
  it('does not judge by pauses, hidden pages or streets being built',()=>{
    const r=new Resolution(1);for(let i=0;i<2000;i++)r.update(60,true);for(let i=0;i<100;i++)r.update(900);expect(r.scale).toBe(1);
  });
});

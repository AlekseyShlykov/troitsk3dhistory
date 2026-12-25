import {describe,expect,it} from 'vitest';
import {SteadyProgress} from '../src/ui/steady-progress';

/** Plays a loading: `real(t)` is the share of the work done at a moment, asked for whenever it changes. */
function play(expected:number,length:number,real:(t:number)=>number){
  const bar=new SteadyProgress(expected,0),shown:number[]=[];let told=0;
  for(let t=0;t<=length;t+=20){const now=real(t/length);if(now!==told)bar.report(told=now,t);else bar.adjust(t);shown.push(bar.value(t));}
  bar.finish();return {bar,shown,moves:shown.slice(1).map((v,i)=>v-shown[i])};
}
/** Longest time in ms during which the bar moves less than a pixel of 400 in half a second. */
const stand=(shown:number[])=>{let longest=0,from=0;for(let i=0;i<shown.length;i++){while(shown[i]-shown[from]>1/400)from++;longest=Math.max(longest,(i-from)*20);}return longest;};

describe('the loading bar',()=>{
  const jumpy=(t:number)=>t<.05?0:t<.7?.27:t<.75?.6:t<.97?.8:1;
  for(const [name,expected,length] of [['as long as last time',8000,8000],['twice as fast',8000,4000],['three times slower',4000,12000]] as const)
    it('moves evenly although the work reports in jumps, '+name,()=>{
      const {bar,shown,moves}=play(expected,length,jumpy);
      expect(Math.min(...moves)).toBeGreaterThanOrEqual(0);
      // Neither a stand of more than a second nor a jump of more than a hundredth in a fiftieth of a second.
      expect(stand(shown)).toBeLessThan(1000);expect(Math.max(...moves)).toBeLessThan(.02);
      expect(shown.at(-1)!).toBeGreaterThan(.55);expect(Math.max(...shown)).toBeLessThan(1);
      expect(bar.value(length)).toBe(1);
    });
  it('is not at the end before the work is, however long that takes',()=>{
    const bar=new SteadyProgress(1000,0);let last=0;
    for(let t=0;t<60000;t+=50){bar.adjust(t);const v=bar.value(t);expect(v).toBeGreaterThanOrEqual(last);expect(v).toBeLessThan(.99);last=v;}
    bar.finish();expect(bar.value(60000)).toBe(1);
  });
  it('goes on from what was shown before the program had started',()=>{
    const bar=new SteadyProgress(8000,2000,0,.1);expect(bar.value(2000)).toBeCloseTo(.1);expect(bar.spent(2000)).toBe(2000);
    bar.report(.05,2010);expect(bar.value(2100)).toBeGreaterThan(.1);
  });
});

import type {Point,Year} from '../world/types';
import type {GroundLoader} from './ground-loader';

const YEARS:Year[]=[1985,2005,2025],REST=4000,STEP=130;

/** While the walker stands and looks around, fetch what the other years have in this place:
 * a change of the year then need not wait for the network. */
export class YearsAhead{
  private seen?:{year:Year;at:Point};private since=0;private work?:AbortController;
  /** `distance`: how much around the walker a year must have before it is shown. */
  constructor(private grounds:Pick<GroundLoader,'store'>,private distance:number,
    private sparing=()=>Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)){}
  /** Ask now and then. `busy`: the walker moves, or this year still needs the network itself. */
  consider(year:Year,at:Point,busy:boolean,now:number){
    if(busy){this.since=now;return;}
    this.since||=now;
    if(now-this.since<REST||this.sparing())return;
    if(this.seen&&this.seen.year===year&&Math.hypot(at[0]-this.seen.at[0],at[1]-this.seen.at[1])<STEP)return;
    this.seen={year,at:[at[0],at[1]]};this.work?.abort();
    const {signal}=this.work=new AbortController(),others=YEARS.filter(y=>y!==year);
    void (async()=>{for(const other of others)await this.grounds.store(other,[at[0],at[1]],this.distance,signal);})().catch(()=>{/* Only a head start: whatever is missing is fetched when needed. */});
  }
  stop(){this.work?.abort();}
}

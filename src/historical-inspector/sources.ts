import {buildingModelsAt} from '../buildings/presentation';
import type {Building,Evidence,WorldData,Year} from '../world/types';

/** Notes and sources of the houses. The city comes without them, and most walks never ask. */
export class HouseSources{
  private known?:Promise<{evidence:Evidence[];buildings:Map<string,Building>}>;
  constructor(private data:WorldData,private load?:()=>Promise<{evidence:Evidence[];buildings:Building[]}>){}
  /** The house of a year with all that is written about it. */
  async of(house:Building,year:Year):Promise<{house:Building;evidence:Evidence[]}>{
    const {data,load}=this;if(!load)return {house,evidence:data.evidence};
    this.known??=load().then(({evidence,buildings})=>({evidence,buildings:new Map(buildings.map(b=>[b.id,b]))}));
    try{
      const {evidence,buildings}=await this.known,full=buildings.get(house.id);
      return {house:full&&buildingModelsAt({...data,buildings:[full]},year)[0]||house,evidence:[...evidence,...data.evidence]};
    }catch(error){this.known=undefined;throw error;}
  }
}

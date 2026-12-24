import {GroundIndex} from '../environment/ground-index';
import {stripHeight,type GroundStrip} from '../environment/surfaces';
import type {PackedHeights} from '../environment/packed-ground';
import type {Rect} from '../environment/sector';
import {terrainHeight} from './math';

/** What the feet stand on: paving of the loaded sectors, decks and stairs over it, otherwise the lawn. */
export class WalkGround{
  soil=terrainHeight;
  private paving=new Map<string,{box:Rect;heights:PackedHeights}>();
  private tops=new Map<string,{box:Rect;index:GroundIndex}>();
  pave(key:string,box:Rect,heights:PackedHeights){this.paving.set(key,{box,heights});}
  unpave(key:string){this.paving.delete(key);}
  has(key:string){return this.paving.has(key);}
  get paved(){return this.paving.keys();}
  deck(key:string,strips:GroundStrip[]){
    if(!strips.length)return;
    const box:Rect=[Infinity,Infinity,-Infinity,-Infinity];
    for(const {bounds:b} of strips){box[0]=Math.min(box[0],b[0]);box[1]=Math.min(box[1],b[1]);box[2]=Math.max(box[2],b[2]);box[3]=Math.max(box[3],b[3]);}
    this.tops.set(key,{box,index:new GroundIndex(strips)});
  }
  undeck(key:string){this.tops.delete(key);}
  clear(){this.paving.clear();this.tops.clear();this.soil=terrainHeight;}
  at(x:number,z:number,approachY?:number){
    let surface=-Infinity;
    for(const {box:b,heights} of this.paving.values())if(x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3])surface=Math.max(surface,heights.height(x,z));
    for(const {box:b,index} of this.tops.values()){
      if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;
      for(const s of index.at(x,z)){
        // The overhead bridge is walkable from its stair, with a separate
        // passage below. Ordinary road/curb/entrance grounding is unchanged.
        if(s.minimumApproachHeight!==undefined&&(approachY??-Infinity)<s.minimumApproachHeight)continue;
        const h=stripHeight(s,x,z);if(h!==null)surface=Math.max(surface,h);
      }
    }
    // Grass was cut out under these surfaces. Its former coarse triangle can
    // no longer lift the character above the road at a DEM diagonal crossing.
    return Number.isFinite(surface)?surface:this.soil(x,z);
  }
}

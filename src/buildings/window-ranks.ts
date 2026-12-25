import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';

/** Which window a pane belongs to, so that rooms go dark one after another at night.
 * The number hides in whole repeats of the pane's texture: the picture stays the same, and no
 * mesh, vertex channel or draw call is added. The shader of the night light reads it back. */
export const RANKS=32,REPEATS=64,FIRST=16;
/** A steady number for the window `index` of a house. */
export const windowRank=(house:number,index:number)=>(Math.imul((house^index*0x9e3779b1)|0,0x5bd1e995)>>>16)%RANKS;
/** What to add to `u`, in repeats. A `strip` holds many rooms behind one long pane. */
export const rankShift=(rank:number,strip=false)=>REPEATS*(FIRST+rank+(strip?RANKS:0));

/** Longer panes than this, in metres, are not one room. */
const ROOM=4,BOX=24;
/** Number the glass of a house model. Its panes are boxes of six faces; other shapes in the
 * same buffer count as one more window. `tile`: metres in one repeat of the texture. */
export function rankPanes(uv:ArrayLike<number>,house:number,tile:number){
  const out=Float32Array.from(uv),count=uv.length/2,boxes=count%BOX===0;
  for(let start=0,index=0;start<count;start+=boxes?BOX:count,index++){
    // The first two faces of a box are its front and back: their second corner has the length.
    const shift=rankShift(windowRank(house,index),boxes&&uv[start*2+2]>ROOM)*tile;
    for(let k=start;k<start+(boxes?BOX:count);k++)out[k*2]+=shift;
  }
  return out;
}
/** Metres in one repeat of a glass finish; undefined for everything that is not glass. */
export const paneTile=(m:StandardMaterial)=>(m.metadata as {panes?:number}|null)?.panes;

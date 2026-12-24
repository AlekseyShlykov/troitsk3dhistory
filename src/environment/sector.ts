/** The city is kept on the graphics card by square sectors: only those near the
 * walker exist. Everything beyond the drawing distance is hidden by the haze anyway. */
export const SECTOR=288;
/** Ground and batches of a sector are split again, so that what lies behind the camera is not drawn. */
export const CELL=SECTOR/2;
export const sectorKey=(x:number,z:number)=>Math.floor(x/SECTOR)+':'+Math.floor(z/SECTOR);
export type Rect=[number,number,number,number];
export const sectorRect=(key:string):Rect=>{const [i,j]=key.split(':').map(Number);return [i*SECTOR,j*SECTOR,(i+1)*SECTOR,(j+1)*SECTOR];};
export const sectorsTouching=(b:Rect)=>{
  const keys:string[]=[];
  for(let i=Math.floor(b[0]/SECTOR);i<=Math.floor(b[2]/SECTOR);i++)for(let j=Math.floor(b[1]/SECTOR);j<=Math.floor(b[3]/SECTOR);j++)keys.push(i+':'+j);
  return keys;
};
export const rectDistance=(b:Rect,x:number,z:number)=>Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
/** Take in a point or another box. */
export const grow=(b:Rect,c:ArrayLike<number>)=>{
  const far=c.length>2?2:0;
  b[0]=Math.min(b[0],c[0]);b[1]=Math.min(b[1],c[1]);b[2]=Math.max(b[2],c[far]);b[3]=Math.max(b[3],c[far+1]);
};
export const rectOf=(points:ArrayLike<number>[],pad=0):Rect=>{
  const b:Rect=[Infinity,Infinity,-Infinity,-Infinity];
  for(const p of points)grow(b,[p[0]-pad,p[1]-pad,p[0]+pad,p[1]+pad]);
  return b;
};

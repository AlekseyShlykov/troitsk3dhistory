import type {Point} from '../world/types';

/** Original hipped roof over a rectangular civic plan. A long house has a
 * ridge, rather than the pyramid produced by joining every corner to a point. */
export function hippedRoofGeometry(points:Point[],eave:number,rise:number,overhang:number){
 if(points.length!==4||rise<=0||overhang<0)throw new Error('Invalid hipped roof');
 const lengths=points.map((a,i)=>Math.hypot(points[(i+1)%4][0]-a[0],points[(i+1)%4][1]-a[1]));
 const edge=lengths.indexOf(Math.max(...lengths)),p=Array.from({length:4},(_,i)=>points[(edge+i)%4]);
 const length=lengths[edge],depth=lengths[(edge+1)%4],u:Point=[(p[1][0]-p[0][0])/length,(p[1][1]-p[0][1])/length],v:Point=[(p[3][0]-p[0][0])/depth,(p[3][1]-p[0][1])/depth];
 const c:Point=[points.reduce((s,p)=>s+p[0],0)/4,points.reduce((s,p)=>s+p[1],0)/4];
 const q=p.map(a=>{const x=a[0]-c[0],z=a[1]-c[1],su=Math.sign(x*u[0]+z*u[1]),sv=Math.sign(x*v[0]+z*v[1]);return [a[0]+overhang*(su*u[0]+sv*v[0]),a[1]+overhang*(su*u[1]+sv*v[1])] as Point;});
 const halfRidge=Math.max(0,(length-depth)/2),positions=q.flatMap(a=>[a[0],eave,a[1]]);
 for(const side of [-1,1])positions.push(c[0]+u[0]*halfRidge*side,eave+rise,c[1]+u[1]*halfRidge*side);
 const indices:number[]=[];
 for(const [a,b,c] of [[0,3,4],[1,2,5],[0,1,5],[0,5,4],[3,2,5],[3,5,4]]){
  const y=(positions[b*3+2]-positions[a*3+2])*(positions[c*3]-positions[a*3])-(positions[b*3]-positions[a*3])*(positions[c*3+2]-positions[a*3+2]);
  // Babylon's default left-handed ComputeNormals/front winding is opposite
  // the ordinary cross product above. Face the slopes towards the sky so
  // single-sided pitched-roof materials remain visible from outside.
  indices.push(a,...(y<=0?[b,c]:[c,b]));
 }
 return {positions,indices,uvs:positions.flatMap((_,i)=>i%3===0?[positions[i]/3,positions[i+2]/3]:[])};
}

import type {Point} from '../../src/world/types';

type Period={year:number;points?:Point[];connector?:{end:'start'|'end'}[]};
type Route={points:Point[];periods?:Period[]};

/** Route geometry as designed, without the generated walk-end connectors
 * (data/overrides/path-connectors-2026-12-15.json) recorded on that year's period. */
export function designed(r:Route,year:number):Point[]{
 const period=r.periods?.find(p=>p.year===year);
 let points=[...(period?.points??r.points)];
 for(const c of [...(period?.connector??[])].reverse())points=c.end==='start'?points.slice(1):points.slice(0,-1);
 return points;
}

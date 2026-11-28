import type {Building,Year} from '../world/types';
import type {Collider} from '../player/collision';

/** A wing's height is measured from the common building base. Its rendered
 * upper portion starts at the roof of the shared lower body. */
export function civicWings(b:Building,lowerHeight:number,year:Year){
 const spec=b.civic?.value;
 if(!spec||year<spec.from)return [];
 return (spec.wings??[]).map(wing=>({...wing,offset:lowerHeight,
  upperHeight:wing.height-lowerHeight,
  upperLevels:Math.max(1,Math.round(wing.levels*(wing.height-lowerHeight)/wing.height))
 })).filter(wing=>wing.upperHeight>0);
}

/** Use the same separate low/high volumes for camera obstruction. A garage
 * roof must not acquire an invisible wall up to the main wing's roof. */
export function civicVolumeColliders(b:Building,base:number,bottom:number,lowerHeight:number,year:Year):Collider[]|undefined{
 const wings=civicWings(b,lowerHeight,year);
 if(!wings.length)return undefined;
 return [{id:b.id,polygon:b.footprint,bottom,top:base+lowerHeight+.15},
  ...wings.map((wing,i)=>({id:b.id+'-upper-wing-'+i,polygon:wing.points,bottom:base+wing.offset,top:base+wing.height+.15}))];
}

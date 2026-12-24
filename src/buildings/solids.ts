import {terrainHeight} from '../world/math';
import {stageAt} from '../timeline/snapshot';
import {buildingDatum,buildingProfile,collisionFootprint} from './profile';
import {BUILDING_MODEL_YEAR} from './presentation';
import {civicVolumeColliders} from './civic-profile';
import {craneSolid,frameAt} from './construction';
import {entranceColliders,serviceWall} from './entrance';
import {passageColliders} from './passage';
import {towerColliders} from './tower';
import type {SiteGeometry} from './site-model';
import type {Collider} from '../player/collision';
import type {GroundStrip} from '../environment/surfaces';
import type {Building,Year} from '../world/types';

/** Height of the drawn body: the lower part of a stepped house, the walls of a small one. */
export function bodyHeight(b:Building,year:Year){
  const construction=stageAt(b,year)==='construction';
  let height=b.civic?.value.lowerHeight??buildingProfile(b).bodyHeight;
  if(b.lowRise)height-=b.lowRise.value.roofHeight;
  if(construction&&!frameAt(b,year))height=Math.max(2,height*.35);
  return b.kind==='church'?b.height.value:height;
}

/** Everything of a house that stops a walker or carries one, worked out without drawing it.
 * `site` and `era` are the finished shapes of its authored parts. */
export function buildingSolids(b:Building,year:Year,site?:SiteGeometry,era?:SiteGeometry):{colliders:Collider[];tops:GroundStrip[]}{
  const datum=buildingDatum(b),colliders:Collider[]=[];
  if(b.cottage)return {colliders:[{id:b.id,polygon:b.footprint,bottom:datum.bottom,top:datum.base+b.height.value+1}],tops:[]};
  const construction=stageAt(b,year)==='construction',frame=construction?frameAt(b,year):undefined,height=bodyHeight(b,year),model=BUILDING_MODEL_YEAR;
  for(const [i,crane] of (frame?.cranes??[]).entries())colliders.push(craneSolid(b.id+'-crane-'+i,crane));
  const ground=b.footprint.map(p=>terrainHeight(...p)),bottom=Math.min(...ground)-.4;
  const total=!construction&&b.civic?.value.lowerHeight?Math.max(height,b.height.value):height;
  const volumes=construction?undefined:civicVolumeColliders(b,datum.base,bottom,height,model);
  // A through-passage splits the footprint collider in two around its strip.
  colliders.push(...volumes??passageColliders(b,collisionFootprint(b,model)).map((polygon,k)=>({id:k?b.id+'-'+k:b.id,polygon,bottom,top:frame?datum.base+height:Math.max(...ground)+total+2})));
  for(const [i,entry] of (b.entrances?.value??[]).entries()){
    const wall=serviceWall(b,entry,model);if(wall)colliders.push({id:b.id+'-service-wall-'+i,...wall});
    if(!construction)for(const [k,solid] of entranceColliders(b,entry,model).entries())colliders.push({id:b.id+'-entry-solid-'+i+'-'+k,...solid});
  }
  if(!construction)colliders.push(...towerColliders(b,model));
  const parts=[site,era].filter(g=>g!==undefined);
  colliders.push(...parts.flatMap(g=>g.colliders));
  return {colliders,tops:parts.flatMap(g=>g.surfaces)};
}

import type {WorldData,Year,Building} from '../world/types';
import {stageAt} from '../timeline/snapshot';
import {BUILDING_MODEL_YEAR} from '../buildings/presentation';
import {entranceAprons} from '../buildings/entrance';
import {landmarksAt,roadsAt,spacesAt,sportsAt,courtsAt,parkingAt} from '../timeline/environment';
import {parkingGround,parkingKerbs} from './parking';
import {sportsGround,trackGround} from './sports';
import {courtSurface,courtRamp,courtApron} from './courts';
import {stopsAt,stopPlatform} from './stops';
import {fieldGround,spaceGround,planterGround,walkKerbs,playSurface} from './public-spaces';
import {lawnHeight} from './lawn';
import {streetGround} from './street-ground';
import {boulevardRoutes,boulevardPaving} from './sirenevy-boulevard';
import type {SquareModel} from './bookshop-square';
import type {GroundStrip} from './surfaces';
import {resolveSurfaces,SurfaceMask,type SurfaceLayer} from './surface-layout';

/** The live editor and the static build use the very same layers and masks. */
export function groundPlan(data:WorldData,year:Year,buildings:Building[],sites:Map<string,{surfaces:GroundStrip[]}>,boulevard:SquareModel,square?:SquareModel,soil=lawnHeight(roadsAt(data,year))){
    const siteMask=new SurfaceMask();
    for(const site of sites.values())for(const surface of site.surfaces)siteMask.add(surface);
    const layers:SurfaceLayer<string>[]=[];
    const layer=(id:string,quads:GroundStrip[],material:string,priority:number)=>layers.push({id,quads,material,priority,solid:true});
    for(const p of parkingAt(data,year))layer(p.id,parkingGround(p),'asphalt',20);
    for(const item of boulevard.layers)layer(item.id,item.quads,item.material,item.priority);
    const streets=streetGround(roadsAt(data,year),parkingAt(data,year).flatMap(parkingGround),boulevardRoutes);
    for(const p of parkingAt(data,year))if(p.kerbs){
      const curb=parkingKerbs(p).flatMap(q=>streets.carriageways.cut(q));
      layer(p.id+'-edge',curb,'curb',45);
    }
    for(const item of streets.layers){
      const mat=boulevardRoutes.has(item.id)?boulevardPaving(item.id,item.quads,year):item.material;
      layer(item.id,item.quads,mat,item.priority);
    }
    const joinWalk=(quads:GroundStrip[])=>quads.flatMap(q=>streets.approaches.cut(q)).map(q=>streets.approaches.grade(q));
    for(const b of buildings)if(stageAt(b,year)!=='construction')for(const [i,entry] of (b.entrances?.value??[]).entries()){
      const quads=joinWalk(entranceAprons(b,entry,BUILDING_MODEL_YEAR));
      if(quads.length)layer(b.id+'-entry-apron-'+i,quads,'sidewalk',42);
    }
    for(const court of courtsAt(data,year)){
      const q=courtSurface(court.points),ramp=courtRamp(court.points,soil),apron=courtApron(court.points,soil),mat=court.style==='wood-low'?'path':'asphalt';
      layer(court.id,[q],mat,45);layer(court.id+'-approach',[ramp],mat,46);layer(court.id+'-grass-apron',apron,'grass',0);
    }
    for(const sport of sportsAt(data,year)){
      const q=sportsGround(sport),mat=sport.historic?'path':sport.kind==='football'?'pitch':sport.kind==='tennis'?'asphalt':'play';
      layer(sport.id,[q],mat,45);layer(sport.id+'-track',trackGround(sport),'track',44);layer(sport.id+'-graded-edge',courtApron(sport.points,soil),'grass',0);
    }
    for(const stop of stopsAt(data,year))layer(stop.id+'-platform',stopPlatform(stop).flatMap(q=>streets.carriageways.cut(q)),'sidewalk',29);
    // Rubber is terrain-following infill. Even an oversized historic outline
    // must yield to all roads, walks, kerbs, landings and service aprons.
    for(const o of data.environment?.objects??[]){
      if(o.kind!=='play-surface'||year<(o.from??1985)||year>(o.to??2025))continue;
      layer(o.id,playSurface(o.position,o.width??8,o.depth??5,o.yaw??0),o.color==='red'?'playRedRubber':'playRubber',9);
    }
    for(const space of spacesAt(data,year)){
      if(space.style==='field'){layer(space.id,fieldGround(space.points,.012),'field',1);continue;}
      if(space.style==='rubber'||space.style==='sand'){
        layer(space.id,spaceGround(space),space.style==='sand'?'bare':space.rubberColor==='blue'?'playBlueRubber':space.rubberColor==='red'?'playRedRubber':'playRubber',9);
        continue;
      }
      if(space.id==='bookshop-plaza-'+year&&square){
        for(const item of square.layers)layer(item.id,item.quads,item.material,item.priority);
        continue;
      }
      const kerbs=walkKerbs(space);
      if(kerbs.length)layer(space.id+'-kerbs',joinWalk(kerbs),'curb',28);
      if(space.approach){
        layer(space.id,joinWalk(spaceGround(space)),'sidewalk',50);
        continue;
      }
      // A forecourt or link walk may be drawn up to a drive, but the carriageway
      // owns the overlap: no raised paving slab may lie on top of a road.
      const mat=space.style==='asphalt'?(kerbs.length?'sidewalk':'asphalt'):'plaza:'+(space.bordered?'bordered':space.style)+':'+space.id;layer(space.id,joinWalk(spaceGround(space)),mat,40);
    }
    // Raised beds contain earth/grass; paving must not continue through them.
    for(const landmark of landmarksAt(data,year))if(landmark.kind==='planter')layer(landmark.id+'-soil',planterGround(landmark),'grass',60);
    const resolved=resolveSurfaces(layers.map(l=>({...l,quads:l.quads.flatMap(q=>siteMask.cut(q))})));
    for(const site of sites.values())for(const surface of site.surfaces)resolved.mask.add(surface);
    return resolved;
}

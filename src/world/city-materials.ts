import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {bareGround,entranceBrick,fieldMaterial,grassMaterial,groundMaterial,leafSpray,loggiaCladding,material,noiseMaterial,panelBalconyGlazing,wallMaterial} from '../environment/materials';
import type {Year} from './types';

/** Paint, wood, metal and ground that every part of the city shares. */
export function cityMaterials(scene:Scene,year:Year){
  const steps=cityPaint(scene,year);
  for(;;){const {done,value}=steps.next();if(done)return value;}
}
/** The same in steps: painted textures take a tenth of a second together. */
export function* cityPaint(scene:Scene,year:Year):Generator<void,Record<string,StandardMaterial>>{
  const mats:Record<string,StandardMaterial>={
    grass:grassMaterial(scene),
    pitch:noiseMaterial(scene,'stadium-turf','#448750',1),track:noiseMaterial(scene,'stadium-track','#ac6750',1),
  };yield;Object.assign(mats,{
    asphalt:groundMaterial(scene,'asphalt'),
  });yield;Object.assign(mats,{
    path:groundMaterial(scene,'path'),ruts:groundMaterial(scene,'ruts'),bare:bareGround(scene),field:fieldMaterial(scene),
  });yield;Object.assign(mats,{
    sidewalk:groundMaterial(scene,'sidewalk'),
  });yield;Object.assign(mats,{
    paving:groundMaterial(scene,'paving'),cycleway:groundMaterial(scene,'cycleway'),
  });yield;Object.assign(mats,{
    curb:groundMaterial(scene,'curb'),trim:material(scene,'concrete-trim','#ceccbe'),
    stopRoof:material(scene,'shelter-flat-roof','#c9c9bd'),stopGlass:material(scene,'shelter-glass','#b3c2bd'),stopPaper:material(scene,'shelter-paper','#dfdfce'),
  });yield;Object.assign(mats,{
    plinth:material(scene,'foundation','#8d8d7d'),roof:noiseMaterial(scene,'roof','#71776f',3),
  });yield;Object.assign(mats,{
    rail:loggiaCladding(scene),balconyGlass:panelBalconyGlazing(scene),
  });yield;Object.assign(mats,{
    panelJoint:material(scene,'panel-seam','#989d98'),panelFrame:material(scene,'panel-window-frame','#d9deda'),panelGlass:panelBalconyGlazing(scene),
    panelTile:wallMaterial(scene,'cladding','#a99370'),gasPipe:material(scene,'14-gas-pipe','#d7a820'),
    panelWarm:material(scene,'panel-occasional-warm-cladding','#aea7a0'),panelGlassWarm:panelBalconyGlazing(scene,true),
    door:material(scene,'entrance-door','#4f625c'),
    rinkBlue:material(scene,'rink-blue','#3678b9'),entryGray:material(scene,'entry-gray-metal','#929c9f'),entryWall:material(scene,'entry-white-surround','#dedfda'),
  });yield;Object.assign(mats,{
    entryBrick:entranceBrick(scene),
    utilityWhite:noiseMaterial(scene,'utility-white-brick','#d0d1c8',1),bin:material(scene,'green-wheelie-bin','#3d6b43'),
  });yield;Object.assign(mats,{
    bark:noiseMaterial(scene,'rough-bark','#645b46',1),birch:noiseMaterial(scene,'birch-bark','#c7c9b6',1),
  });yield;Object.assign(mats,{
    crown:noiseMaterial(scene,'leaf-crown','#d0d0d0',1,7),leaf0:noiseMaterial(scene,'leaf-ash','#657647',1,4),leaf1:noiseMaterial(scene,'leaf-linden','#75804d',1,7),leaf2:noiseMaterial(scene,'leaf-birch','#83905b',1,12),spruce:noiseMaterial(scene,'leaf-spruce','#4d5f3f',2,19),
  });yield;Object.assign(mats,{
    spray0:leafSpray(scene,0),spray1:leafSpray(scene,1),spray2:leafSpray(scene,2),
  });yield;Object.assign(mats,{
    metal:material(scene,'street-metal','#626b63'),light:material(scene,'lamp-diffuser','#d7d7b9'),
    wood:noiseMaterial(scene,'bench-timber','#877357',1),oxide:material(scene,'soviet-paint','#8d6151'),play:material(scene,'playground-paint','#638c86'),
    playYellow:material(scene,'playground-yellow','#dfc34e'),playRed:material(scene,'playground-red','#b54c3d'),
    playBlue:material(scene,'playground-blue','#2f78bd'),playTeal:material(scene,'playground-teal','#3aa3a6'),playOrange:material(scene,'playground-orange','#df7a2c'),
    playGreen:material(scene,'playground-fence-green','#2d6e48'),
  });yield;Object.assign(mats,{
    granite:noiseMaterial(scene,'memorial-granite','#9c8c86',1,511),bronze:material(scene,'memorial-bronze','#4b4537'),
    playRedRubber:noiseMaterial(scene,'playground-red-rubber','#ad5444',2,77),
    playBlueRubber:noiseMaterial(scene,'playground-blue-rubber','#4988a9',2,77),playRubber:noiseMaterial(scene,'playground-rubber','#3d4643',2,77),
  });yield;Object.assign(mats,{
    water:material(scene,'fountain-water','#7aadb2'),pond:material(scene,'pond-water','#33463f'),
    car0:material(scene,'car-cream','#bfb8a2'),car1:material(scene,'car-blue','#708283'),car2:material(scene,'car-charcoal','#777c76'),
    carGlass:material(scene,'car-windows','#516267'),rubber:material(scene,'rubber','#3b403a'),church:material(scene,'church-plaster','#dedcc8'),markings:noiseMaterial(scene,'road-marking','#e5e3d9',1,713),lampFrame:material(scene,'lamp-frame',year===2025?'#919a9b':'#686b67')
  });yield;
  mats.balconyGlass.name='balcony-glass';
  mats.balconyGlass.specularColor.set(.15,.17,.17);mats.balconyGlass.zOffset=-1;mats.carGlass.zOffset=-1;
  mats.stopGlass.alpha=.22;mats.stopGlass.backFaceCulling=false;mats.stopGlass.specularColor.set(.28,.3,.3);
  return mats;
}

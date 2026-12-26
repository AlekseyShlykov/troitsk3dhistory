import type {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import {createAtmosphere} from '../environment/atmosphere';
import {readClimate} from '../environment/climate';
import {softShadows} from '../environment/soft-shadows';
import type {VehicleAssets} from '../environment/vehicles';
import {loadImportedPanels} from '../buildings/imported-panel';
import {loadLowPanel} from '../buildings/imported-low-panel';
import {VisibleMeshes} from '../world/visible-meshes';
import {World} from '../world/world';
import type {WorldData} from '../world/types';

/** The city with its light, sky and weather, as every page shows it. Who walks there and
 * through which camera is the page's own business. */
export function createStage(engine:Engine,data:WorldData,vehicles?:VehicleAssets){
  const scene=new Scene(engine);scene.doNotHandleCursors=true;scene.clearColor=new Color4(.77,.83,.81,1);
  // Reject static batches outside the camera before Babylon checks materials,
  // LOD and transforms. The engine still tests the box of each survivor.
  // Moving objects and the independent shadow render list keep their own rules.
  const visible=new VisibleMeshes(scene);
  scene.getActiveMeshCandidates=()=>visible.collect();

  scene.fogMode=Scene.FOGMODE_LINEAR;scene.fogColor=new Color3(.77,.83,.79);scene.fogStart=100;scene.fogEnd=480;
  scene.ambientColor=new Color3(.26,.29,.24);scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;
  scene.imageProcessingConfiguration.contrast=1.07;scene.imageProcessingConfiguration.exposure=1.05;
  const ambient=new HemisphericLight('summer-sky',new Vector3(0,1,0),scene);ambient.intensity=.82;ambient.diffuse=new Color3(.88,.93,1);ambient.groundColor=new Color3(.36,.37,.26);
  const sun=new DirectionalLight('afternoon-sun',new Vector3(-.55,-1,.35),scene);sun.intensity=1.4;sun.diffuse=new Color3(1,.91,.72);
  sun.shadowMinZ=1;sun.shadowMaxZ=220;sun.orthoLeft=-80;sun.orthoRight=80;sun.orthoTop=80;sun.orthoBottom=-80;sun.autoUpdateExtends=false;
  const shadow=softShadows(1024,sun);shadow.bias=.0015;shadow.normalBias=.12;shadow.forceBackFacesOnly=true;shadow.setDarkness(.24);
  const climate=readClimate(),atmosphere=createAtmosphere(scene,sun,ambient,shadow,climate);
  // Houses come finished. Their models are only needed where the browser has to build some itself.
  const world=new World(scene,data,async()=>{const [panels,lowPanel]=await Promise.all([loadImportedPanels(),loadLowPanel()]);return {panels,lowPanel};},vehicles);atmosphere.adopt(world);
  /** Shadows on or off. The old program expects a depth-comparison sampler: reusing it after the
   * shadow map is unbound triggers INVALID_OPERATION on ANGLE. */
  const castShadows=(on:boolean)=>{
    if(scene.shadowsEnabled===on)return;
    for(const mat of scene.materials)mat.allowShaderHotSwapping=false;
    scene.shadowsEnabled=on;world.thaw();
  };
  return {scene,visible,sun,shadow,climate,atmosphere,world,castShadows};
}

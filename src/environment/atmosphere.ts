import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture';
import type {World} from '../world/world';
import {advanceHour,daylight,type Climate} from './climate';
import {createSky} from './sky';
import {rainStreaks,halos} from './precipitation';
import {lightSurfaces,streetMap} from './illumination';

export function createAtmosphere(scene:Scene,sun:DirectionalLight,ambient:HemisphericLight,shadow:ShadowGenerator,climate:Climate){
  const sky=createSky(scene),rain=rainStreaks(scene),atlas=streetMap(scene);
  const light={night:0,wet:0,day:1,modern:1};
  let glow:ReturnType<typeof halos>,lastMeshes:World['meshes']|undefined;
  let diffuser:StandardMaterial,windows:BaseTexture[]=[];
  let elapsed=0,refreshIn=0,angle=-1;
  function refresh(range:number){
    const {day,cloud,rain:wet,dusk,lamps,angle:a,height}=daylight(climate.hour,climate.weather);
    light.night=lamps;light.day=day;light.wet=wet;
    const warm=dusk*(1-cloud*.76);
    const horizon=new Color3(.085+.71*day+.26*warm-.21*cloud*day,.13+.74*day+.066*warm-.24*cloud*day,.22+.70*day-.09*warm-.24*cloud*day);
    const zenith=new Color3(.016+.30*day+.1*warm,.033+.53*day,.095+.71*day-.18*cloud*day);
    const direction=new Vector3(-Math.sin(a),height,-.46*Math.cos(a)).normalize();
    sky.setVector3('sunDirection',direction).setColor3('horizon',horizon).setColor3('zenith',zenith)
      .setVector4('climate',new Vector4(day,cloud,warm,wet));
    scene.fogColor.copyFrom(horizon);scene.clearColor.set(horizon.r,horizon.g,horizon.b,1);
    scene.fogEnd=range*(.95-.19*cloud-.23*wet);
    scene.fogStart=Math.min(150,scene.fogEnd*(.40-.17*cloud));
    ambient.diffuse.set(.48+.42*day,.62+.33*day,1);
    ambient.groundColor.set(.19+.26*day,.21+.23*day,.32+.04*day);
    ambient.intensity=.355+day*(.415+.32*cloud-.23*wet);
    sun.intensity=.10+day*1.14*(1-.91*cloud)+warm*.29;
    sun.diffuse.set(.49+.51*day+.3*warm,.62+.30*day-.11*warm,.96-.16*day-.43*warm);
    shadow.setDarkness(.24+.54*cloud+.19*(1-day));
    // Keep the expensive static shadow pass cached between 15-minute steps.
    const sector=day<.04?0:Math.round(climate.hour*4);
    if(sector!==angle){
      angle=sector;
      const key=daylight(sector/4,climate.weather);
      sun.direction.set(Math.sin(key.angle),-Math.max(.24,Math.abs(key.height)),.46*Math.cos(key.angle)).normalize();
    }
    diffuser.emissiveColor.set(lamps,lamps*(.69+.22*light.modern),lamps*(.34+.35*light.modern));
    for(const t of windows)t.level=.87*lamps;
    if(glow){
      glow.mesh.isVisible=lamps>.001;
      glow.mat.setFloat('intensity',lamps).setFloat('reach',scene.fogEnd)
        .setColor3('tint',new Color3(1,.62+.22*light.modern,.28+.26*light.modern));
    }
    rain.mesh.isVisible=!!wet;
    rain.mat.setFloat('intensity',1).setColor3('tint',new Color3(.52+.3*day,.64+.24*day,.83+.14*day));
  }
  function configure(world:World,range:number){
    if(lastMeshes!==world.meshes){
      lastMeshes=world.meshes;
      glow?.mesh.dispose(false,true);
      glow=halos(scene,world.lightSources);
      light.modern=world.year===2025?1:0;
      atlas.paint(world);
      lightSurfaces(world,light,atlas.map);
      diffuser=scene.getMaterialByName('lamp-diffuser') as StandardMaterial;
      windows=scene.textures.filter(t=>t.name.startsWith('lit-'));
    }
    refresh(range);
  }
  function tick(dt:number,range:number){
    elapsed+=dt;
    if(climate.cycle){
      climate.hour=advanceHour(climate.hour,dt);
      refreshIn-=dt;
      if(refreshIn<=0){refresh(range);refreshIn=.12;}
    }
    sky.setFloat('drift',elapsed*.00042);
    if(rain.mesh.isVisible)rain.mat.setFloat('seconds',elapsed).setVector3('eye',scene.activeCamera!.position);
    return angle;
  }
  return {configure,tick,refresh,light};
}

import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {hippedRoofGeometry} from '../buildings/civic-roof';
import {constructionFrame,frameAt,towerCrane} from '../buildings/construction';
import {CottageBatches} from '../buildings/cottage';
import {renderEraModel} from '../buildings/era-model';
import {church,details,footprintMesh} from '../buildings/generator';
import {BuildingGeometryCache} from '../buildings/geometry-cache';
import {importedLowPanel,lowPanelFor,type LowPanelAsset} from '../buildings/imported-low-panel';
import {importedPanel,panelAssetFor,panelBlocks,type PanelAssets} from '../buildings/imported-panel';
import {BUILDING_MODEL_YEAR,buildingFinishAt} from '../buildings/presentation';
import {renderSiteModel} from '../buildings/site-model';
import {bodyHeight,buildingSolids} from '../buildings/solids';
import {StillGeometry} from '../buildings/still-geometry';
import {towerDetailAt} from '../buildings/tower';
import {facadeMaterial,madeBy,named,noiseMaterial,sharedWall} from '../environment/materials';
import {stageAt} from '../timeline/snapshot';
import {dress,packedBlocks,placeTrim,unfold,type HousePack,type Paint} from './house-pack';
import {hash} from './math';
import {fadeBeyond,uploadBlock} from './upload';
import type {Workshop} from './contents';
import type {Building,Year} from './types';

export interface HouseAssets {panels?:PanelAssets;lowPanel?:LowPanelAsset}
export interface ImportedHouse {id:string;sections:number;floors:number;asset:string}
export interface AuthoredTower {id:string;basis:string;floors:number;loggiaEdges:number[];bays:number}
/** The houses of one sector: walls by house for the research colours, and what was built from a model. */
export class HouseRow{
  walls=new Map<string,Mesh[]>();imported:ImportedHouse[]=[];towers:AuthoredTower[]=[];
  private cottages:CottageBatches;private still:StillGeometry;
  constructor(private shop:Workshop,private year:Year,private paint:HousePaint,private assets:HouseAssets,private cache:BuildingGeometryCache){
    this.cottages=new CottageBatches(shop.scene,shop.meshes);this.still=new StillGeometry(shop.scene,shop.meshes);
  }
  /** One house in several steps: a tall one takes too long for a single frame. */
  *adding(b:Building):Generator<void,void>{
    const {shop,year,still}=this,{scene,batches,mats,meshes}=shop,model=BUILDING_MODEL_YEAR;
    if(b.cottage){this.cottages.add(b,year);shop.colliders.push(...buildingSolids(b,year).colliders);return;}
    const construction=stageAt(b,year)==='construction',height=bodyHeight(b,year);
    const appearance=b.appearance&&model>=b.appearance.value.from?b.appearance.value:undefined,finish=buildingFinishAt(b,year);
    const frame=construction?frameAt(b,year):undefined;
    for(const crane of frame?.cranes??[])towerCrane(crane,batches,mats);
    if(b.kind==='church')church(scene,b,mats.church,mats.roof,meshes,model);
    else{
      const panel=construction?undefined:panelAssetFor(b,model,this.assets.panels??{}),low=construction?undefined:lowPanelFor(b,model,this.assets.lowPanel);
      if(panel)this.imported.push({id:b.id,sections:panel.sections*panelBlocks(b).length,floors:panel.floors,asset:'motoonoff-ii57-adapted'});
      if(low)this.imported.push({id:b.id,sections:b.lowPanelAsset!.value.sections,floors:5,asset:'input-render-low-panel-adapted'});
      const shell=frame?constructionFrame(scene,b,year,batches,mats.trim):panel?importedPanel(scene,b,panel,mats.roof,finish.wallColor,this.cache):
        low?importedLowPanel(scene,b,low,finish.wallColor,this.cache):
        footprintMesh(scene,b,()=>this.paint.facade(b,finish,appearance?.facadeColor),mats.roof,height,appearance?.blankEdges,model,{panes:()=>this.paint.panes(b,finish),still});
      meshes.push(...shell.meshes);this.walls.set(b.id,shell.walls);yield;
      if(!construction){
        const adapted=!!panel||!!low;
        details(scene,b,shell.base,height,batches,mats,model,meshes,adapted);
        const pitched=b.pitchedRoof?.value;
        if(pitched&&model>=pitched.from&&!adapted){
          const corners=pitched.corners?pitched.corners.map(i=>b.footprint[i]):b.footprint;
          if(corners.length===4){
            const g=hippedRoofGeometry(corners,shell.base+height,pitched.rise,pitched.overhang),roof=new Mesh('pitched-roof-'+b.id,scene),vd=new VertexData(),normals:number[]=[];
            VertexData.ComputeNormals(g.positions,g.indices,normals);vd.positions=g.positions;vd.indices=g.indices;vd.normals=normals;vd.uvs=g.uvs;vd.applyToMesh(roof);
            const tiles='pitched-roof-'+pitched.color;roof.material=named(scene,tiles,()=>noiseMaterial(scene,tiles,pitched.color,2));
            roof.isPickable=false;roof.receiveShadows=true;roof.freezeWorldMatrix();meshes.push(roof);
          }
        }
        const tower=towerDetailAt(b,model);
        if(!adapted&&tower?.basis&&tower.loggias)this.towers.push({id:b.id,basis:tower.basis,floors:b.floors.value,loggiaEdges:[...tower.loggias.edges],bays:tower.loggias.bays});
      }
    }
    // Authored house/yard: shared geometry, finishes from the displayed year.
    const site=construction?undefined:renderSiteModel(scene,b,year,meshes);yield;
    const era=yield* renderEraModel(scene,b,year,still,construction);
    const {colliders,tops}=buildingSolids(b,year,site,era);
    shop.colliders.push(...colliders);shop.tops.push(...tops);
  }
  /** Houses that the build has finished: paint them and set them down. */
  *placing(pack:HousePack):Generator<void,void>{
    const {shop}=this,{scene,mats,meshes}=shop,paint=(n:number)=>this.paint.mix(pack.paints[n],mats),made:Mesh[]=[],places=yield* unfold(pack);
    for(const {bytes,meshes:shapes} of packedBlocks(pack,places)){
     const upload=uploadBlock(scene,bytes);yield;
     for(const {mesh:m,...shape} of shapes){
      const known=scene.materials.length,mesh=new Mesh(m.name,scene);upload(mesh,shape);
      mesh.material=paint(m.paint);mesh.receiveShadows=Boolean(m.receive);mesh.isPickable=Boolean(m.pick);
      if(m.meta)mesh.metadata=m.meta;if(m.fade)fadeBeyond(mesh,m.fade);
      mesh.freezeWorldMatrix();meshes.push(mesh);made.push(mesh);
      // A new paint is a wall of windows drawn by hand: one of them is a step of its own.
      if(made.length%12===0||scene.materials.length>known)yield;
     }
    }
    for(const n of new Set(pack.batches.map(b=>b.paint))){const known=scene.materials.length;paint(n);if(scene.materials.length>known)yield;}
    for(const [id,walls] of pack.walls)this.walls.set(id,walls.map(n=>made[n]));
    yield* placeTrim(pack,places,paint,shop.batches);
    shop.colliders.push(...pack.colliders);shop.tops.push(...pack.tops);
    this.imported=pack.imported;this.towers=pack.towers;
  }
  *finishing(){
    yield* this.still.finishing();
    for(const [id,walls] of this.cottages.finish())this.walls.set(id,walls);
  }
}

type Finish=ReturnType<typeof buildingFinishAt>;
/** Window atlases are large textures: one for all houses of the same kind and colour. */
export class HousePaint{
  private atlases=new Map<string,StandardMaterial>();
  constructor(private scene:HouseScene){}
  private atlas(key:string,make:()=>StandardMaterial){let m=this.atlases.get(key);if(!m)this.atlases.set(key,m=make());return m;}
  facade(b:Building,finish:Finish,authored?:string){
    const {materialYear:year,facade}=finish,variant=hash(b.id)%3,low=b.lowRise?.value,tint=finish.wallColor??authored??b.architecture?.value.facadeColor;
    if(low)return sharedWall(this.scene,low.kind==='shop'?'metal':'paint',finish.wallColor??low.wallColor);
    return this.atlas([year,facade,variant,tint??''].join('-'),()=>facadeMaterial(this.scene,year,facade,variant,tint));
  }
  /** Frames and glass alone, under a wall with a finish of its own. */
  panes(b:Building,{materialYear:year,facade}:Finish){
    const variant=hash(b.id)%3;
    return this.atlas([year,facade,variant,'panes'].join('-'),()=>facadeMaterial(this.scene,year,facade,variant));
  }
  /** The paint of a finished house: one of the city's own, or mixed once from its recipe. */
  mix({made,look}:Paint,city:Record<string,StandardMaterial>){
    if(made[0]==='city')return dress(city[made[1] as string],look);
    return this.atlas(JSON.stringify([made,look]),()=>dress(madeBy(this.scene,made),look));
  }
  /** Drop what the city has disposed of. */
  keep(alive:(m:StandardMaterial)=>boolean){for(const [key,m] of this.atlases)if(!alive(m))this.atlases.delete(key);}
}
type HouseScene=Workshop['scene'];

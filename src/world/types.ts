export type Year = 1985 | 2005 | 2025;
export const DEFAULT_YEAR: Year = 2025;
export type Confidence = 'verified' | 'inferred' | 'procedural' | 'unknown';
export type Point = [number, number];
export interface Attribute<T> { value: T; confidence: Confidence; evidence: string[]; note?: string }
export interface Elevation {
  name?:string;license?:string;conditioning?:{gaussianSigmaMetres:number};
  source:string;url:string;sourceResolutionMetres:number;verticalDatum:string;
  x0:number;z0:number;step:number;columns:number;rows:number;reference:number;min:number;max:number;heights:number[];
}
export interface PeriodEvidence {year:Year;confidence:Confidence;evidence:string[];note?:string}
export interface CrossSection {
  lift?:number;kerbSides?:('left'|'right')[];kerbWidth?:number;kerbLift?:number;
  /** No kerb where hard paving goes on beyond it: between two lanes, along a car park. A side: there only. */
  kerbsYield?:boolean|'left'|'right';
  /** Short, inferred flush transition where a raised approach meets a drive. */
  endLift?:number;endKerbLift?:number;taperLength?:number;flare?:number;
  /** Inferred soil grading outside an attributed kerb, clipped by all paving. */
  vergeWidth?:number;vergeLift?:number;vergeBlend?:number;
}
export interface RoadPeriod extends PeriodEvidence {trafficIsland?:boolean;width?:number;points?:Point[];surface?:string;crossSection?:CrossSection;accessFor?:string}
export interface EntranceDesign {kind:'panel-vestibule'|'tower-stair'|'tower-ramp'|'tower-brick'|'generic';observedFrom:number;width:number;depth:number;doorWidth:number;landingHeight:number;landingDepth:number;steps:number;tread:number;roundOpening?:boolean;rampSide?:number;civicCanopy?:boolean;brickwork?:boolean;straightRamp?:{length:number;width:number};serviceDoor?:{side:number;offset:number;width:number;height:number;wingDepth:number;wingHeight:number};
  /** Do not transfer a newly observed replacement assembly to earlier eras. */
  modernOnly?:boolean;
  front?:'glazed'|'civic'|'wing'|'garden';paintedRails?:boolean;
  wallColor?:string;
  /** Explicit observed canopy; replaces the default porch slab. `siding` is the ribbed grey cladding, `posts` adds front columns. */
  canopy?:{width:number;depth:number;thickness:number;height?:number;offset?:number;cladding?:'siding'|'concrete';posts?:boolean;postSides?:number[];postWidth?:number;postDepth?:number;accent?:'lime'|'blue';sign?:{text:string;color:string;textColor:string}[]};
  /** Closed brick vestibule in front of the door; its front face carries the door at `offset` along the facade. */
  vestibule?:{width:number;depth:number;height:number;offset?:number;clerestory?:boolean};
  /** Ramp running along the facade from the landing (`side` ±1), optionally with a brick parapet. */
  sideRamp?:{side:number;length:number;width:number;gap?:number;brick?:boolean};
  brickCheeks?:number[];railings?:number[];
  /** Two-run switchback ramp beside the stair (side ±1): outer run rises from outerEnd to a turn platform at d0, inner run continues up to innerEnd beside the landing. */
  returnRamp?:{side:number;inner:number;width:number;gap:number;d0:number;turn:number;outerEnd:number;innerEnd:number}}
export interface Entrance {position:Point;normal:Point;label:string;design?:EntranceDesign;side?:string;noPlate?:boolean;sourceNodeId?:number}
export type HistoricalDate = number | { earliest?: number; latest?: number; approximate?: number } | null;
export interface HistoricalState {
  from: number; to?: number; stage?: 'construction' | 'complete' | 'demolished';
  geometry?: Point[]; facade?: string; function?: string; confidence: Confidence; evidence: string[];
}
export interface CivicSpec {
  kind:'bookshop'|'centre'|'school-art'|'kindergarten'|'fire-station'|'bathhouse'|'vaulted-mall'|'school';
  from:number;glazedEdges:number[];lowerHeight?:number;
  bayWidth?:number;frameColor?:string;trimColor?:string;blankEdges?:number[];historicTrimColor?:string;historicBefore?:number;
  rows?:{center:number;height:number;archHeight?:number}[];
  hippedRoof?:{from:number;rise:number;overhang:number};
  verticalGlazing?:{edge:number;fraction:number;width:number}[];
  panels?:{edge:number;fraction:number;width:number;color:string}[];
  upperRotunda?:{position:Point;radius:number;height:number};
  upperWing?:{points:Point[];height:number;levels?:number};
  wings?:{points:Point[];height:number;levels:number;facade?:Pick<CivicSpec,'frameColor'|'trimColor'|'glazedEdges'|'blankEdges'|'rows'|'faces'|'bayWidth'>}[];
  drillTower?:{position:Point;height:number};
  vault?:{edge:number;rise:number;bow:number;from:number};
  faces?:{edge:number;bays:number;windowWidth?:number;rows?:{center:number;height:number;archHeight?:number}[]}[];
}
export interface Building {
  id: string; osmId: number; address: string; name?: string; footprint: Point[];
  kind: string; floors: Attribute<number>; height: Attribute<number>;
  completed: Attribute<HistoricalDate>; started: Attribute<HistoricalDate>;
  demolished: Attribute<HistoricalDate>; series: Attribute<string | null>;
  facade: Attribute<string>; presence: Attribute<string>; states: HistoricalState[];
  /** Material observations never change model geometry or construction dates. */
  finishPeriods?:{year:Year;observedYear:number;wallColor?:string;facade?:string;confidence:Confidence;evidence:string[];note:string}[];
  /** Explicit visual interpretation for a displayed era. Capture year remains
   * separate; these patches cannot change geography, presence or build dates. */
  presentationPeriods?:{year:Year;observedYear:number;confidence:Confidence;evidence:string[];note:string;model:BuildingVisualPatch}[];
  tags: Record<string, string>; background?: boolean;
  architecture?: Attribute<{bayWidth?:number;floorHeight?:number;balconyEvery?:number;balconyDepth?:number;facadeColor?:string}>;
  entrances?:Attribute<Entrance[]>;
  /** Numbered entrances from public cards when the doors are drawn as facade details. */
  entranceCards?:Attribute<Entrance[]>;
  stairwells?:Attribute<number>;
  entranceDesign?:Attribute<EntranceDesign>;
  appearance?:Attribute<{from:number;facadeColor:string;balconyEdges:number[];balconyEvery:number;balconyWidth:number;balconyDepth:number;glazedShare?:number;roofRooms?:boolean;bands?:boolean;pairedBalconies?:boolean;blankEdges?:number[];balconyColumns?:{edge:number;fractions:number[];width?:number;shapes?:('rectangular'|'slope-left'|'slope-right')[]}[];plinthColor?:string;plinthHeight?:number}>;
  verticalProfile?:Attribute<{floorHeights:number[];clearHeight?:number;plinth:number;roofSlab:number;technicalHeight:number}>;
  observedPeriods?:Year[];
  /** Dated positive observations, independent of an exact construction year. */
  presencePeriods?:PeriodEvidence[];
  facadeWindows?:Attribute<{from:number;edge:number;columns:{fraction:number;width:number;height:number;offsets:number[];skipGroundLow?:boolean}[]}[]>;
  wallFinishes?:Attribute<{from:number;edges:number[];finish:'aggregate'|'paint'|'brick'|'metal'|'mosaic'|'cladding'|'stucco';color:string;windowColumns?:number[];windowWidth?:number;windowHeight?:number;brickBase?:number;brickLower?:number;baseColor?:string}[]>;
  lowRise?:Attribute<{kind:'pavilion'|'ventilation'|'utility'|'garage'|'shop';wallColor:string;roofColor:string;roofHeight:number;pairedDoors?:boolean;utilityType?:'heating'|'transformer';observedFrom?:number;doorEdge?:number;roofForm?:'gable'|'shed';shopStyle?:'pizza'|'flat'}>;
  civic?:Attribute<CivicSpec>;
  towerDetail?:Attribute<TowerDetail>;
  panelDetail?:Attribute<PanelDetail>;
  modelAsset?:Attribute<{id:'motoonoff-ii57';from:2025;sections:3|5;blocks?:PanelModelBlock[];joins?:number[][]}>;
  /** Explicitly fitted five-floor residential analogue; not a civic-building asset. */
  lowPanelAsset?:Attribute<{id:'input-render-low-panel';from:2025;sections:number;corners:[number,number,number,number];stairFractions:number[];tint:string}>;
  /** Dated full-height frame; slab/column metrics are separately inferred. */
  constructionFrame?:Attribute<{from:number;to:number;slabThickness:number;columnWidth:number;baySpacing:number;cranes?:{position:Point;height:number;yaw:number}[]}>;
  churchAppearance?:Attribute<{from:number;roofColor:string;domeColor:string;crossColor:string}>;
  /** Address-specific authored house/yard model. Geometry is identical in every
   * present era; only per-era palettes (finishes/colours) change. */
  siteModel?:Attribute<import('../buildings/site-model').SiteModel>;
  /** Address model whose parts may differ by displayed era. */
  eraModel?:Attribute<import('../buildings/era-model').EraModel>;
  /** One of five original small-house models fitted to the outline, with dated colours. */
  cottage?:Attribute<import('../buildings/cottage').Cottage>;
  /** Hipped roof over an otherwise procedural shell (corners pick the rectangle
   * an irregular outline approximates). Rise/overhang are panorama estimates. */
  pitchedRoof?:Attribute<{from:number;rise:number;overhang:number;color:string;corners?:[number,number,number,number]}>;
  /** Ground-level through-passage (opening, tunnel and split collider). */
  passage?:Attribute<import('../buildings/passage').Passage>;
}
export type BuildingVisualKey='facade'|'floors'|'height'|'architecture'|'appearance'|'verticalProfile'|'entrances'|'entranceDesign'|'facadeWindows'|'wallFinishes'|'lowRise'|'civic'|'towerDetail'|'panelDetail'|'modelAsset'|'lowPanelAsset'|'siteModel'|'eraModel'|'pitchedRoof';
/** Null explicitly removes an obsolete optional generator, rather than merging
 * it into the dated address model. Required facade/height/floors stay present. */
export type BuildingVisualPatch={[K in BuildingVisualKey]?:Building[K]|null};
/** Indexes refer to the unchanged geographic footprint. Front pair follows
 * entranceEdge; rear pair runs in the opposite direction around the shell. */
export interface PanelModelBlock {
  entranceEdge:number;corners:[number,number,number,number];
  trimStart?:boolean;trimEnd?:boolean;
}
/** Shared section geometry; bindings/orientation belong to each address. Modern
 * glazing/finishes are deliberately not evidence for earlier snapshots. */
export interface PanelDetail {
  from:number;series:'II-57/12';
  facades:{edge:number;side:'entrance'|'rear';sections:number;stairFractions?:number[]}[];
  gableEdges:number[];
  balconyWidth:number;balconyDepth:number;
  slab:number;parapet:number;reveal:number;
  angledDepthRatio?:number;
  /** Address-specific photographed service treatment; no series-wide transfer. */
  gableService?:{edge:number;plinthHeight:number;pipeHeight:number;canopyFraction:number;canopyWidth:number;canopyDepth:number;canopyHeight:number};
}
/** Address-specific observed tower details. Fractions run along footprint edge i
 * from point i to point i+1; heights are metres above the building base. */
export interface TowerDetail {
  from:number;
  basis?:'october4';
  loggias?:{edges:number[];bays:number;/** First loggia storey per edge (default 1), e.g. above a brick base. */edgeFromFloor?:Record<string,number>;depth?:number;panels?:number;
    periods?:Partial<Record<Year,{openShare:number;woodShare:number;claddingColor:string;accentColors?:string[]}>>;
    openShare?:number;woodShare?:number;claddingColor?:string;accentColors?:string[];openWindows?:boolean};
  groundFloors?:{edge:number;start:number;end:number;kind:'ribbon'|'lattice'|'windows'|'arched-windows'|'service-door';sill:number;height:number;count?:number;width?:number;transom?:number;grilles?:boolean}[];
  plinths?:{edge:number;start?:number;end?:number;height:number;color:string}[];
  annexes?:{edge:number;start:number;end:number;depth:number;height:number;roofRise:number;overhang?:number;wallColor:string;roofColor:string;muralBase?:boolean}[];
  /** Height is above the original (uncut) ground; walls reach down to any cut. `ledge` adds a low step on the left (+1) or right (-1) of travel. */
  siteWalls?:{points:Point[];height:number;thickness:number;piers?:boolean;ledge?:{side:number;height:number;depth:number}}[];
  roofRoom?:{position:Point;width:number;depth:number;height:number;yaw:number};
}
export interface PublicSpace {id:string;name:string;points:Point[];from:Year;to:Year;style:'slabs'|'worn-slabs'|'red-paving'|'grey-pavers'|'asphalt'|'sand'|'field'|'rubber';rubberColor?:'blue'|'dark'|'red';bordered?:boolean;approach?:boolean;lift:number;confidence:Confidence;evidence:string[];note:string}
export interface ParkingArea extends PublicSpace {kerbs?:number[][];rows:{start:Point;end:Point;inset:number;count:number;parallel?:boolean}[]}
export interface Landmark {flowers?:boolean;treeHeight?:number;id:string;kind:'circle-stair'|'terrace'|'planter'|'square-fountain'|'globe-fountain'|'mns'|'kids-slide'|'brick-fort'|'sundial'|'cascade-fountain'|'plaza-bench'|'round-bench'|'globe-lamp'|'banner'|'pond';
  /** globe-lamp: 'twin' crossbar or 'stack' staggered pair; banner: bottom edge above ground. */
  variant?:'twin'|'stack';elevation?:number;tiers?:number;
  rings?:{s:number;d:number;r:number;from:number;to:number;h:number}[];towers?:{s:number;d:number;r:number;h:number;cap?:'flat'|'cone'}[];sand?:{s:number;d:number;r:number};benches?:{s:number;d:number;yaw:number;back:boolean}[];flowerbed?:{s:number;d:number;r:number};position:Point;points?:Point[];yaw?:number;width?:number;depth?:number;height?:number;radius?:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface Road { trafficIsland?:boolean;id: string; name: string; kind: string; width: number; points: Point[]; surface?: string; periods?:RoadPeriod[];sidewalk?:string;geometryNote?:string;crossSection?:CrossSection }
export interface Land { id: string; kind: string; stand?:'mature'; /** Share of spruce and height factor of an old mixed wood. */ canopy?:{spruce:number;height:number}; points: Point[];holes?:Point[][];periods?:PeriodEvidence[] }
export interface Evidence {
  id: string; title: string; url: string; kind: string; license: string;
  status: string; notes: string; accessed: string;
}
export interface BusStop {
  shelter?:'pole'|'metal'|'glass';yellowBay?:boolean;
  id:string;name:string;position:Point;platformPoint:Point;yaw:number;width:number;depth:number;height:number;
  platformWidth:number;platformDepth:number;platformOffset?:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string;
}
export interface Fence {id:string;points:Point[];style:'picket'|'rail'|'guard'|'mesh'|'chain-link'|'solid-metal'|'boards'|'concrete'|'po2';height:number;color:string;from:Year;to:Year;gaps?:{segment:number;start:number;end:number}[];/** Colour of the brick or stone pillars between the panels. */pillars?:string;/** A plain wall instead of framed concrete panels. */smooth?:boolean;confidence:Confidence;evidence:string[];note:string}
export interface SportsArea {id:string;name:string;points:Point[];kind:'football'|'basketball'|'tennis'|'volleyball';track?:boolean;historic?:boolean;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface RoadMarking {route:string;from:Year;to:Year;center:'dashed'|'solid'|'double'|'median'|'none';edges:boolean;/** All lanes of both directions; draws the broken lines between them. */lanes?:number;confidence:Confidence;evidence:string[];note:string}
/** River, its lower channel or a brook. `level` is an absolute height; a brook follows the ground,
 * and for the weir it is the top of the crest. */
export interface WaterBody {id:string;name:string;kind:'sheet'|'channel'|'stream'|'dam'|'pier'|'pipe';points:Point[];shore?:Point[];/** Outline that stops a walker, with the piers of that year cut out. */shores?:Record<string,Point[]>;/** L, R, E(nd), S(tart). */rails?:string;color?:string;roof?:{height:number;color:string};width?:number;level?:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
/** A signal post faces the driver: `yaw` turns local +z towards the approaching traffic. */
export interface TrafficLight {id:string;position:Point;yaw:number;arm:number;crossing:boolean;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface PowerTower {at:Point;kind:'anchor'|'suspension'|'none';years:Year[];pole?:Year[]}
export interface PowerLine {id:string;name:string;voltage:35|110;towers:PowerTower[];years:Year[];confidence:Confidence;evidence:string[];note:string}
export interface LightRun {route:string;years:number[];style:string;sides:string;start:number;step:number;offset:number;basis:string}
export interface Crossing {id:string;position:Point;yaw:number;length:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface Hedge {id:string;points:Point[];kind:'hedge'|'shrubs';dense?:boolean;rail?:boolean;width:number;height:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface WorldData {
  meta: { name: string; streetName:string; origin: { lat: number; lon: number }; bounds: [number, number, number, number];
    spawn: Point; heading: number; osmSnapshot: string; seed: number; limitations: string[];playableAreas?:Point[][];vegetationBounds?:[number,number,number,number] };
  buildings: Building[]; roads: Road[]; land: Land[]; evidence: Evidence[];
  environment?: {
    fences?:Fence[];sports?:SportsArea[];
    fleet?:import('../environment/vehicles').FleetPolicy;
    parkingAreas?:ParkingArea[];
    spaces?:PublicSpace[];landmarks?:Landmark[];
    busStops?:BusStop[];
    trees: {id:string;position:Point;sourcePosition?:Point;height:number;from?:number;to?:number;species?:'spruce'|'birch'|'broadleaf';crownRadius?:number;confidence?:Confidence;evidence?:string[];note?:string}[];
    objects: {id:string;kind:'bench'|'fence'|'garage'|'bin'|'lamp'|'exercise'|'playground'|'play-surface'|'play-complex'|'play-tower'|'play-swing'|'play-rocker'|'play-ring'|'play-arch'|'play-climber'|'play-carousel'|'sign-board'|'trail-barrier'|'forest-swing'|'outdoor-gym'|'monument';width?:number;depth?:number;height?:number;color?:string;position:Point;yaw?:number;from?:number;to?:number;length?:number;confidence?:Confidence;evidence?:string[];note?:string}[];
    courts?: {id:string;name:string;points:Point[];from:Year;to:Year;style?:'wood-low'|'modern';boardHeight?:number;confidence:Confidence;evidence:string[];note:string}[];
    paths: (Road&{from?:number;to?:number})[]; removed_ids:string[];
    terrainCuts?:TerrainCut[];
    /** Roadside hedges/shrub rows read from panoramas; positions approximate. */
    hedges?:Hedge[];
    /** Road paint read from panoramas, per route and era. */
    roadMarkings?:RoadMarking[];
    crossings?:Crossing[];
    /** Lamp lines recorded with a quarter's own ground data. */
    lightRuns?:LightRun[];
    water?:WaterBody[];trafficLights?:TrafficLight[];
    powerLines?:PowerLine[];
  };
}
export interface Settings {
  sensitivity: number; distance: number; quality: 'low' | 'medium' | 'high';
  renderDistance: number; shadows: boolean; vegetation: number; volume: number;
  /** Draw fewer pixels while the graphics card cannot keep up. */ adaptive: boolean;
}

/** Local, evidenced earthwork below the coarse DEM (e.g. a walled drive cut).
 * Each corridor lowers ground by its interpolated depth within halfWidth and
 * fades over `blend` metres, except along hard (retaining-wall) arc ranges.
 * Exclusion polygons keep their original ground. */
export interface TerrainCut {id:string;from:Year;to:Year;raise?:boolean;
  corridors:{points:Point[];depths:number[];halfWidth:number;blend:number;hard?:{side:number;start:number;end:number;fade?:number}[]}[];
  exclusions?:Point[][];confidence:Confidence;evidence:string[];note:string}

export type Year = 1985 | 2005 | 2025;
export type Confidence = 'verified' | 'inferred' | 'procedural' | 'unknown';
export type Point = [number, number];
export interface Attribute<T> { value: T; confidence: Confidence; evidence: string[]; note?: string }
export interface Elevation {
  name?:string;license?:string;
  source:string;url:string;sourceResolutionMetres:number;verticalDatum:string;
  x0:number;z0:number;step:number;columns:number;rows:number;reference:number;min:number;max:number;heights:number[];
}
export interface PeriodEvidence {year:Year;confidence:Confidence;evidence:string[];note?:string}
export interface CrossSection {lift?:number;kerbSides?:('left'|'right')[];kerbWidth?:number;kerbLift?:number}
export interface RoadPeriod extends PeriodEvidence {width?:number;points?:Point[];crossSection?:CrossSection}
export interface EntranceDesign {kind:'panel-vestibule'|'tower-stair'|'tower-ramp'|'tower-brick'|'generic';observedFrom:number;width:number;depth:number;doorWidth:number;landingHeight:number;landingDepth:number;steps:number;tread:number;roundOpening?:boolean;rampSide?:number;civicCanopy?:boolean;brickwork?:boolean;straightRamp?:{length:number;width:number};serviceDoor?:{side:number;offset:number;width:number;height:number;wingDepth:number;wingHeight:number}}
export interface Entrance {position:Point;normal:Point;label:string;design?:EntranceDesign;side?:string}
export type HistoricalDate = number | { earliest?: number; latest?: number; approximate?: number } | null;
export interface HistoricalState {
  from: number; to?: number; stage?: 'construction' | 'complete' | 'demolished';
  geometry?: Point[]; facade?: string; function?: string; confidence: Confidence; evidence: string[];
}
export interface Building {
  id: string; osmId: number; address: string; name?: string; footprint: Point[];
  kind: string; floors: Attribute<number>; height: Attribute<number>;
  completed: Attribute<HistoricalDate>; started: Attribute<HistoricalDate>;
  demolished: Attribute<HistoricalDate>; series: Attribute<string | null>;
  facade: Attribute<string>; presence: Attribute<string>; states: HistoricalState[];
  tags: Record<string, string>; background?: boolean;
  architecture?: Attribute<{bayWidth?:number;floorHeight?:number;balconyEvery?:number;balconyDepth?:number;facadeColor?:string}>;
  entrances?:Attribute<Entrance[]>;
  stairwells?:Attribute<number>;
  entranceDesign?:Attribute<EntranceDesign>;
  appearance?:Attribute<{from:number;facadeColor:string;balconyEdges:number[];balconyEvery:number;balconyWidth:number;balconyDepth:number;roofRooms?:boolean;bands?:boolean;pairedBalconies?:boolean;blankEdges?:number[];balconyColumns?:{edge:number;fractions:number[];width?:number}[];plinthColor?:string;plinthHeight?:number}>;
  verticalProfile?:Attribute<{floorHeights:number[];clearHeight?:number;plinth:number;roofSlab:number;technicalHeight:number}>;
  observedPeriods?:Year[];
  facadeWindows?:Attribute<{from:number;edge:number;columns:{fraction:number;width:number;height:number;offsets:number[];skipGroundLow?:boolean}[]}[]>;
  wallFinishes?:Attribute<{from:number;edges:number[];finish:'aggregate'|'paint'|'brick'|'metal';color:string;windowColumns?:number[];brickBase?:number}[]>;
  lowRise?:Attribute<{kind:'pavilion'|'ventilation'|'utility'|'garage'|'shop';wallColor:string;roofColor:string;roofHeight:number;utilityType?:'heating'|'transformer';observedFrom?:number;doorEdge?:number;roofForm?:'gable'|'shed';shopStyle?:'pizza'|'flat'}>;
  civic?:Attribute<{kind:'bookshop'|'centre'|'school-art'|'kindergarten'|'fire-station';from:number;glazedEdges:number[];lowerHeight?:number;upperRotunda?:{position:Point;radius:number;height:number};upperWing?:{points:Point[];height:number};drillTower?:{position:Point;height:number}}>;
}
export interface PublicSpace {id:string;name:string;points:Point[];from:Year;to:Year;style:'slabs'|'worn-slabs'|'red-paving';lift:number;confidence:Confidence;evidence:string[];note:string}
export interface Landmark {id:string;kind:'circle-stair'|'terrace'|'planter'|'square-fountain'|'globe-fountain'|'mns';position:Point;points?:Point[];yaw?:number;width?:number;depth?:number;height?:number;radius?:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string}
export interface Road { id: string; name: string; kind: string; width: number; points: Point[]; surface?: string; periods?:RoadPeriod[];sidewalk?:string;geometryNote?:string;crossSection?:CrossSection }
export interface Land { id: string; kind: string; points: Point[];holes?:Point[][];periods?:PeriodEvidence[] }
export interface Evidence {
  id: string; title: string; url: string; kind: string; license: string;
  status: string; notes: string; accessed: string;
}
export interface BusStop {
  id:string;name:string;position:Point;platformPoint:Point;yaw:number;width:number;depth:number;height:number;
  platformWidth:number;platformDepth:number;platformOffset?:number;from:Year;to:Year;confidence:Confidence;evidence:string[];note:string;
}
export interface WorldData {
  meta: { name: string; streetName:string; origin: { lat: number; lon: number }; bounds: [number, number, number, number];
    spawn: Point; heading: number; osmSnapshot: string; seed: number; limitations: string[];playableAreas?:Point[][];vegetationBounds?:[number,number,number,number] };
  buildings: Building[]; roads: Road[]; land: Land[]; evidence: Evidence[];
  environment?: {
    spaces?:PublicSpace[];landmarks?:Landmark[];
    busStops?:BusStop[];
    trees: {id:string;position:Point;height:number;from?:number;to?:number;species?:'spruce'|'birch'|'broadleaf';crownRadius?:number;confidence?:Confidence;evidence?:string[];note?:string}[];
    objects: {id:string;kind:'bench'|'fence'|'garage'|'bin'|'lamp'|'exercise'|'playground';position:Point;yaw?:number;from?:number;to?:number;length?:number;confidence?:Confidence;evidence?:string[];note?:string}[];
    courts?: {id:string;name:string;points:Point[];from:Year;to:Year;style?:'wood-low'|'modern';boardHeight?:number;confidence:Confidence;evidence:string[];note:string}[];
    paths: (Road&{from?:number;to?:number})[]; removed_ids:string[];
  };
}
export interface Settings {
  sensitivity: number; distance: number; quality: 'low' | 'medium' | 'high';
  renderDistance: number; shadows: boolean; vegetation: number; volume: number;
}

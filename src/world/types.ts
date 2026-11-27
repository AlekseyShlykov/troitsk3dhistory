export type Year = 1985 | 2005 | 2025;
export type Confidence = 'verified' | 'inferred' | 'procedural' | 'unknown';
export type Point = [number, number];
export interface Attribute<T> { value: T; confidence: Confidence; evidence: string[]; note?: string }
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
}
export interface Road { id: string; name: string; kind: string; width: number; points: Point[]; surface?: string }
export interface Land { id: string; kind: string; points: Point[] }
export interface Evidence {
  id: string; title: string; url: string; kind: string; license: string;
  status: string; notes: string; accessed: string;
}
export interface WorldData {
  meta: { name: string; streetName:string; origin: { lat: number; lon: number }; bounds: [number, number, number, number];
    spawn: Point; heading: number; osmSnapshot: string; seed: number; limitations: string[] };
  buildings: Building[]; roads: Road[]; land: Land[]; evidence: Evidence[];
  environment?: {
    trees: {id:string;position:Point;height:number;from?:number;to?:number}[];
    objects: {id:string;kind:'bench'|'fence'|'garage';position:Point;yaw?:number;from?:number;to?:number}[];
    paths: (Road&{from?:number;to?:number})[]; removed_ids:string[];
  };
}
export interface Settings {
  sensitivity: number; distance: number; quality: 'low' | 'medium' | 'high';
  renderDistance: number; shadows: boolean; vegetation: number; volume: number;
}

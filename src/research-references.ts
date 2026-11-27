import type {Point,Year} from './world/types';
export interface ReferenceView {id:string;title:string;year:Year;position:Point;yaw:number;pitch:number;distance:number;source:string}
export interface ReferenceCatalogue {
  archives:{id:string;name:string;url:string;period:string;status:string;use:string;limits:string}[];
  references:{title:string;url:string;date:string;use:string;cameraKnown:boolean}[];
  views:ReferenceView[];comparisonNote:string;
}
export async function loadReferences():Promise<ReferenceCatalogue>{
  const response=await fetch(import.meta.env.BASE_URL+'data/photo-archives.json');
  if(!response.ok)throw Error('Photo reference catalogue unavailable');return response.json();
}

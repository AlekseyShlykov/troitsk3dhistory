import type {Year,Settings} from '../world/types';
export interface Capture {schemaVersion:1;capturedAt:string;gameYear:Year;position:number[];heading:number;riding:boolean;flying?:boolean;research:boolean;datasetHash:string;camera:{position:number[];target:number[];viewMatrix:number[];projectionMatrix:number[];yaw:number;pitch:number;desiredDistance:number;actualDistance:number;fov:number;minZ:number;maxZ:number};viewport:{width:number;height:number;cssWidth:number;cssHeight:number;hardwareScale:number;pixelRatio:number};settings:Settings}
export interface PhotoReference {id:string;sequence:number;photoYear:Year;note:string;createdAt:string;capture:Capture;photoHash:string;viewHash:string}
export const photosEndpoint=import.meta.env.VITE_PHOTOS_API_URL||(import.meta.env.VITE_COMMENTS_API_URL?import.meta.env.VITE_COMMENTS_API_URL.replace(/\/comments\/?$/,'/photos'):`${import.meta.env.BASE_URL}api/photos`);
export async function photosRequest(path:string,init:RequestInit={}){
 const res=await fetch(photosEndpoint+path,{...init,credentials:'omit',signal:AbortSignal.timeout(60000)});
 if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('Хранилище фотографий пока не подключено. Форма и снимок остаются открыты.');
 const value=await res.json();if(!res.ok)throw new Error(value.error??'Не удалось сохранить фотографию.');return value;
}
export const readImage=(file:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('Не удалось прочитать файл.'));r.readAsDataURL(file);});

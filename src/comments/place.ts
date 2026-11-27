import {center,localToGeo} from '../world/math';
import type {Building,Point,Year} from '../world/types';

export interface CommentPlace {id:string;title:string;position:Point;coordinates:Point;buildingId?:string}
/** A building has one discussion across the timeline. Unnamed outdoor places
 * use a stable 10 m cell so taking one step does not open another thread. */
export function commentPlace(position:Point,origin:{lon:number;lat:number},building?:Building):CommentPlace {
  const point:Point=building?center(building.footprint):position.map(v=>Math.floor(v/10)*10+5) as Point;
  const coordinates=localToGeo(...point,origin);
  return {id:building?'building:'+building.id:`point:${coordinates[1].toFixed(5)}:${coordinates[0].toFixed(5)}`,
    title:building?.name??building?.address??'Место на карте',position:point,coordinates,buildingId:building?.id};
}
export interface PlaceComment {id:string;placeId:string;author:string;body:string;year:Year;createdAt:string}
export interface CommentDraft {author:string;body:string;year:Year}
export const AUTHOR_LIMIT=60,BODY_LIMIT=2000;
export function validateComment(draft:CommentDraft):CommentDraft {
  const author=draft.author.trim(),body=draft.body.trim();
  if(!author)throw new Error('Укажи имя, которым хочешь подписать комментарий.');
  if(author.length>AUTHOR_LIMIT)throw new Error(`Имя должно быть не длиннее ${AUTHOR_LIMIT} символов.`);
  if(!body)throw new Error('Напиши комментарий.');
  if(body.length>BODY_LIMIT)throw new Error(`Комментарий должен быть не длиннее ${BODY_LIMIT} символов.`);
  if(![1985,2005,2025].includes(draft.year))throw new Error('Выбери год: 1985, 2005 или 2025.');
  return {author,body,year:draft.year};
}

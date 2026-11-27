import type {CommentDraft,PlaceComment} from './place';
export interface CommentPage {comments:(PlaceComment&{sequence:number})[];total:number;nextBefore:number|null}
export class CommentsClient {
  private endpoint=import.meta.env.VITE_COMMENTS_API_URL||`${import.meta.env.BASE_URL}api/comments`;
  private async request(path:string,init:RequestInit={}) {
    const response=await fetch(this.endpoint+path,{...init,credentials:'omit',signal:init.signal?AbortSignal.any([init.signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000)});
    if(!(response.headers.get('content-type')??'').includes('application/json'))throw new Error('Общие комментарии пока не подключены к этому сайту. Черновик остаётся здесь.');
    const data=await response.json();if(!response.ok)throw new Error(data.error??'Не удалось связаться с сервером комментариев.');return data;
  }
  async list(placeId:string,before?:number,signal?:AbortSignal):Promise<CommentPage> {
    return this.request('?place='+encodeURIComponent(placeId)+(before?'&before='+before:''),{signal});
  }
  async post(placeId:string,draft:CommentDraft,requestId:string):Promise<PlaceComment> {
    const data=await this.request('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({placeId,...draft,requestId})});return data.comment;
  }
}

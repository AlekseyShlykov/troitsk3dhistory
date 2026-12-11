import http from 'node:http';
import {photoStore} from './photos.mjs';
import {mapSuggestionStore} from './map-edits.mjs';
import {modelSuggestionStore} from './models.mjs';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function createCommentsServer({database=resolve(root,'.local/comments.sqlite'),origins=['http://127.0.0.1:5173','http://localhost:5173','http://127.0.0.1:4173','http://localhost:4173'],postLimit=15,trustProxy=false,photoQuotaBytes,photoUploadLimit,mapSuggestionsKey,modelSuggestionsKey,modelQuotaBytes,modelUploadLimit,modelMaxFileBytes}={}) {
  if(database!==':memory:')mkdirSync(dirname(database),{recursive:true,mode:0o700});
  const db=new DatabaseSync(database);db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.exec(`CREATE TABLE IF NOT EXISTS comments (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,request_id TEXT UNIQUE NOT NULL,
    place_id TEXT NOT NULL,author TEXT NOT NULL,body TEXT NOT NULL,year INTEGER NOT NULL,created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS comments_place_sequence ON comments(place_id,sequence);`);
  const world=JSON.parse(readFileSync(resolve(root,'public/data/world.json'),'utf8'));
  const photos=photoStore(db,world,{quotaBytes:photoQuotaBytes,uploadLimit:photoUploadLimit});
  const suggestions=mapSuggestionStore(db,{ownerKey:mapSuggestionsKey});
  const models=modelSuggestionStore(db,world,{ownerKey:modelSuggestionsKey??mapSuggestionsKey,quotaBytes:modelQuotaBytes,uploadLimit:modelUploadLimit,maxFileBytes:modelMaxFileBytes});
  const buildings=new Set(world.buildings.map(b=>'building:'+b.id)),rates=new Map();
  const allowed=new Set(origins),row=r=>({id:r.id,placeId:r.place_id,author:r.author,body:r.body,year:r.year,createdAt:r.created_at,sequence:r.sequence});
  function validPlace(id) {
    if(typeof id!=='string'||id.length>120)return false;
    if(buildings.has(id))return true;
    const match=/^point:(-?\d{1,2}\.\d{5}):(-?\d{1,3}\.\d{5})$/.exec(id);if(!match)return false;
    const lat=Number(match[1]),lon=Number(match[2]),rad=Math.PI/180;
    const x=(lon-world.meta.origin.lon)*rad*6378137*Math.cos(world.meta.origin.lat*rad),z=(lat-world.meta.origin.lat)*rad*6378137;
    const [x0,z0,x1,z1]=world.meta.bounds;return x>=x0-10&&x<=x1+10&&z>=z0-10&&z<=z1+10;
  }
  const send=(res,status,data,headers={})=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(data));};
  const server=http.createServer(async(req,res)=>{
    const origin=req.headers.origin;
    if(origin&&!allowed.has(origin)){send(res,403,{error:'Этот адрес сайта не подключён к серверу проекта.'});return;}
    if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    if(req.method==='OPTIONS'){
      if(!origin){send(res,403,{error:'Origin required'});return;}
      res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Owner-Key','Access-Control-Max-Age':'600'});res.end();return;
    }
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/comments/health'&&req.method==='GET'){send(res,200,{ok:true});return;}
    try {
      if(await models(req,res,url,send,trustProxy?String(req.headers['x-forwarded-for']??req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress))return;
      if(await suggestions(req,res,url,send,trustProxy?String(req.headers['x-forwarded-for']??req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress))return;
      if(await photos(req,res,url,send,trustProxy?String(req.headers['x-forwarded-for']??req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress))return;
      if(url.pathname!=='/api/comments'){send(res,404,{error:'Not found'});return;}
      if(req.method==='GET') {
        const placeId=url.searchParams.get('place'),before=Number(url.searchParams.get('before')??Number.MAX_SAFE_INTEGER);
        if(!validPlace(placeId)||!Number.isSafeInteger(before)||before<1){send(res,400,{error:'Неизвестная локация.'});return;}
        const rows=db.prepare('SELECT * FROM comments WHERE place_id=? AND sequence<? ORDER BY sequence DESC LIMIT 51').all(placeId,before);
        const more=rows.length>50,items=rows.slice(0,50).map(row);
        send(res,200,{comments:items,total:db.prepare('SELECT count(*) AS n FROM comments WHERE place_id=?').get(placeId).n,nextBefore:more?items.at(-1).sequence:null});return;
      }
      if(req.method!=='POST'){send(res,405,{error:'Method not allowed'},{Allow:'GET, POST, OPTIONS'});return;}
      if(!origin||!allowed.has(origin)){send(res,403,{error:'Origin required'});return;}
      if(req.headers['content-type']?.split(';')[0]!=='application/json'){send(res,415,{error:'Ожидается JSON.'});return;}
      let size=0,chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>16384){send(res,413,{error:'Комментарий слишком большой.'});req.resume();return;}chunks.push(chunk);}
      let value;try{value=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{send(res,400,{error:'Не удалось прочитать комментарий.'});return;}
      if(!value||Array.isArray(value)||typeof value!=='object'){send(res,400,{error:'Некорректный комментарий.'});return;}
      const {placeId,year,requestId}=value,author=typeof value.author==='string'?value.author.trim():'',body=typeof value.body==='string'?value.body.trim():'';
      if(!validPlace(placeId)||![1985,2005,2025].includes(year)||!author||author.length>60||!body||body.length>2000||typeof requestId!=='string'||!/^[0-9a-f-]{36}$/i.test(requestId)){
        send(res,400,{error:'Укажи локацию, год, имя до 60 символов и комментарий до 2000 символов.'});return;
      }
      const existing=db.prepare('SELECT * FROM comments WHERE request_id=?').get(requestId);
      if(existing){
        if(existing.place_id!==placeId||existing.author!==author||existing.body!==body||existing.year!==year){send(res,409,{error:'Идентификатор отправки уже использован.'});return;}
        send(res,200,{comment:row(existing)});return;
      }
      const now=Date.now(),address=trustProxy?String(req.headers['x-forwarded-for']??req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress;
      for(const [key,bucket] of rates)if(bucket.until<=now)rates.delete(key);
      const bucket=rates.get(address)??{count:0,until:now+600000};
      if(bucket.count>=postLimit||rates.size>=10000&&!rates.has(address)){send(res,429,{error:'Слишком много комментариев. Попробуй немного позже.'},{'Retry-After':String(Math.ceil((bucket.until-now)/1000))});return;}
      bucket.count++;rates.set(address,bucket);
      const id=randomUUID(),createdAt=new Date().toISOString();
      db.prepare('INSERT INTO comments(id,request_id,place_id,author,body,year,created_at) VALUES(?,?,?,?,?,?,?)').run(id,requestId,placeId,author,body,year,createdAt);
      send(res,201,{comment:row(db.prepare('SELECT * FROM comments WHERE id=?').get(id))});

    }catch(error){console.error('Comments API:',error.message);if(!res.headersSent)send(res,500,{error:'Сервер не смог сохранить данные. Отправку можно повторить.'});else res.end();}
  });
  server.requestTimeout=60000;server.headersTimeout=10000;server.maxHeadersCount=40;
  server.on('close',()=>db.close());return server;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const production=process.env.NODE_ENV==='production',origins=process.env.COMMENTS_ALLOWED_ORIGINS?.split(',').map(s=>s.trim()).filter(Boolean);
  if(production&&!origins?.length)throw new Error('Set COMMENTS_ALLOWED_ORIGINS to the website origin before starting production.');
  const server=createCommentsServer({database:process.env.COMMENTS_DB_PATH,origins,trustProxy:process.env.COMMENTS_TRUST_PROXY==='1',mapSuggestionsKey:process.env.MAP_SUGGESTIONS_KEY,photoQuotaBytes:Number(process.env.PHOTO_QUOTA_BYTES)||undefined,modelSuggestionsKey:process.env.MODEL_SUGGESTIONS_KEY,modelQuotaBytes:Number(process.env.MODEL_QUOTA_BYTES)||undefined});
  const port=Number(process.env.COMMENTS_PORT??process.env.PORT??8787);
  server.listen(port,production?'0.0.0.0':'127.0.0.1',()=>console.log(`Comments API listening on ${port}`));
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}

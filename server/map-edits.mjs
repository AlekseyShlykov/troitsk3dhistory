import {gzipSync,gunzipSync} from 'node:zlib';
import {timingSafeEqual,createHash,randomUUID} from 'node:crypto';

/** Map suggestions from the debug map (M) on the public site. Like photos and
 * comments they never change the shared map: each submission is stored as its
 * own row (gzip-compressed compact JSON, coordinates rounded to 1 cm / 10 cm)
 * for the owner's weekly review. Anyone may submit (rate limited); listing and
 * reading need the owner key (MAP_SUGGESTIONS_KEY). */
const MAX_BYTES=4_000_000,YEARS=new Set([1985,2005,2025]);
const KINDS=new Set(['road','footway','trail','forest','hedge']),TARGETS=new Set(['all','roads','paths','forest']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function cleanEdits(value){
  if(!value||value.version!==1||!Array.isArray(value.edits)||!value.edits.length||value.edits.length>5000)throw new Error('Некорректные правки карты.');
  const r2=v=>Math.round(v*100)/100,r1=v=>Math.round(v*10)/10;
  const pt=p=>Array.isArray(p)&&p.length>=2&&p.every(Number.isFinite)&&Math.abs(p[0])<1e5&&Math.abs(p[1])<1e5;
  const edits=value.edits.map(e=>{
    const years=Array.isArray(e?.years)?[...new Set(e.years)].filter(y=>YEARS.has(y)):[];
    if(!years.length||typeof e.id!=='string'||e.id.length>40)throw new Error('Некорректная правка.');
    const base={id:e.id,op:e.op,years,created:typeof e.created==='string'?e.created.slice(0,40):''};
    if(e.op==='add'&&KINDS.has(e.kind)&&Array.isArray(e.points)&&e.points.length>=2&&e.points.length<=5000&&e.points.every(pt))
      return {...base,kind:e.kind,points:e.points.map(p=>[r2(p[0]),r2(p[1])])};
    if(e.op==='erase'&&TARGETS.has(e.target)&&Array.isArray(e.circles)&&e.circles.length&&e.circles.length<=20000&&e.circles.every(c=>pt(c)&&c.length===3&&c[2]>0&&c[2]<=100))
      return {...base,target:e.target,circles:e.circles.map(c=>[r1(c[0]),r1(c[1]),r1(c[2])])};
    throw new Error('Некорректная правка.');
  });
  return {version:1,edits};
}

export function mapSuggestionStore(db,{ownerKey,limitPerHour=10}={}){
  db.exec(`CREATE TABLE IF NOT EXISTS map_suggestions (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,request_id TEXT UNIQUE NOT NULL,created_at TEXT NOT NULL,
    author TEXT NOT NULL,note TEXT NOT NULL,edits INTEGER NOT NULL,bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,data BLOB NOT NULL);`);
  const rates=new Map();
  const keyOk=key=>!!ownerKey&&typeof key==='string'&&timingSafeEqual(createHash('sha256').update(key).digest(),createHash('sha256').update(ownerKey).digest());
  const meta=r=>({id:r.id,sequence:r.sequence,createdAt:r.created_at,author:r.author,note:r.note,edits:r.edits,bytes:r.bytes});
  const readBody=req=>new Promise((resolve,reject)=>{let size=0;const chunks=[];req.on('data',c=>{size+=c.length;if(size>MAX_BYTES){reject(new Error('Слишком большое предложение.'));req.destroy();}else chunks.push(c);});req.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));req.on('error',reject);});

  return async function handle(req,res,url,send,ip='unknown'){
    if(!url.pathname.startsWith('/api/map-suggestions'))return false;
    if(req.method==='POST'&&url.pathname==='/api/map-suggestions'){
      if(!req.headers.origin){send(res,403,{error:'Origin required'});return true;}
      let body;
      try{body=JSON.parse(await readBody(req));}catch(error){send(res,400,{error:error instanceof Error?error.message:'Некорректный запрос.'});return true;}
      if(typeof body?.requestId!=='string'||!UUID.test(body.requestId)){send(res,400,{error:'Некорректный запрос.'});return true;}
      const existing=db.prepare('SELECT * FROM map_suggestions WHERE request_id=?').get(body.requestId);
      if(existing){send(res,200,{suggestion:meta(existing)});return true;}
      const now=Date.now(),hits=(rates.get(ip)??[]).filter(t=>now-t<3600_000);
      if(hits.length>=limitPerHour){send(res,429,{error:'Слишком много предложений подряд. Попробуйте позже.'});return true;}
      let edits;
      try{edits=cleanEdits(body.edits);}catch(error){send(res,400,{error:error.message});return true;}
      const author=String(body.author??'').trim().slice(0,80)||'Гость',note=String(body.note??'').trim().slice(0,1000);
      const json=JSON.stringify(edits),data=gzipSync(json,{level:9}),id=randomUUID(),created=new Date(now).toISOString();
      db.prepare('INSERT INTO map_suggestions (id,request_id,created_at,author,note,edits,bytes,sha256,data) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(id,body.requestId,created,author,note,edits.edits.length,data.length,createHash('sha256').update(json).digest('hex'),data);
      hits.push(now);rates.set(ip,hits);
      send(res,201,{suggestion:meta(db.prepare('SELECT * FROM map_suggestions WHERE id=?').get(id))});return true;
    }
    if(req.method==='GET'){
      if(!ownerKey){send(res,503,{error:'Просмотр предложений не настроен (MAP_SUGGESTIONS_KEY).'});return true;}
      if(!keyOk(req.headers['x-owner-key'])){send(res,401,{error:'Нужен ключ владельца.'});return true;}
      if(url.pathname==='/api/map-suggestions'){
        const since=Number(url.searchParams.get('after')??0);
        send(res,200,{suggestions:db.prepare('SELECT * FROM map_suggestions WHERE sequence>? ORDER BY sequence').all(Number.isFinite(since)?since:0).map(meta)});return true;
      }
      const id=url.pathname.slice('/api/map-suggestions/'.length);
      const row=db.prepare('SELECT * FROM map_suggestions WHERE id=?').get(id);
      if(!row){send(res,404,{error:'Нет такого предложения.'});return true;}
      send(res,200,{...meta(row),data:JSON.parse(gunzipSync(row.data).toString('utf8'))});return true;
    }
    send(res,405,{error:'Method not allowed'},{Allow:'GET, POST, OPTIONS'});return true;
  };
}

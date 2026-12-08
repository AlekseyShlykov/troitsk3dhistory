import {createHash,randomUUID} from 'node:crypto';
const eras=[1985,2005,2025],uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha=b=>createHash('sha256').update(b).digest('hex');
// Read only raster dimensions; never execute/serve uploaded SVG or HTML.
function dimensions(b,kind){
 if(kind==='png')return [b.readUInt32BE(16),b.readUInt32BE(20)];
 if(kind==='webp'){
  const type=b.toString('ascii',12,16);
  if(type==='VP8X'&&b.length>=30)return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
  if(type==='VP8 '&&b.length>=30&&b[23]===157&&b[24]===1&&b[25]===42)return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
  if(type==='VP8L'&&b.length>=25&&b[20]===47)return [1+(b[21]|(b[22]&63)<<8),1+((b[22]>>6)|b[23]<<2|(b[24]&15)<<10)];
  return [0,0];
 }
 let i=2;
 while(i+3<b.length){
  if(b[i++]!==255)return [0,0];while(b[i]===255)i++;const marker=b[i++];
  if(marker===217||marker===218)break;if(marker===216||marker>=208&&marker<=215)continue;
  if(i+2>b.length)break;const length=b.readUInt16BE(i);if(length<2||i+length>b.length)break;
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=8)return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=length;
 }
 return [0,0];
}
function imageData(value,max){
 if(typeof value!=='string')throw new Error('Выбери фотографию.');
 const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!m||m[2].length>Math.ceil(max/3)*4)throw new Error('Поддерживаются JPG, PNG и WebP допустимого размера.');
 const b=Buffer.from(m[2],'base64');if(b.length>max||b.toString('base64')!==m[2])throw new Error('Некорректное изображение.');
 const valid=m[1]==='jpeg'?b.length>4&&b[0]===255&&b[1]===216&&b[2]===255:m[1]==='png'?b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR':b.length>=20&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 if(!valid)throw new Error('Содержимое файла не соответствует формату изображения.');
 const [width,height]=dimensions(b,m[1]);if(width<1||height<1||width*height>60_000_000)throw new Error('Некорректное изображение или больше60 мегапикселей.');
 return {bytes:b,mime:'image/'+m[1],hash:sha(b)};
}
function captureMetadata(v,world){
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<1e8);
 if(!v||!eras.includes(v.gameYear)||!finite(v.position,3)||!v.camera||!finite(v.camera.position,3)||!finite(v.camera.target,3)||!finite(v.camera.viewMatrix,16)||!finite(v.camera.projectionMatrix,16)||typeof v.datasetHash!=='string'||!/^[a-f0-9]{64}$/.test(v.datasetHash)||!Number.isFinite(v.heading)||typeof v.capturedAt!=='string'||!Number.isFinite(Date.parse(v.capturedAt)))throw new Error('Не удалось прочитать сохранённый ракурс. Открой загрузку заново.');
 const [x,,z]=v.position,[x0,z0,x1,z1]=world.meta.bounds;
 if(x<x0-10||x>x1+10||z<z0-10||z>z1+10)throw new Error('Ракурс находится за границей карты.');
 for(const key of ['yaw','pitch','desiredDistance','actualDistance','fov','minZ','maxZ'])if(!Number.isFinite(v.camera[key]))throw new Error('Некорректные параметры камеры.');
 const vp=v.viewport;if(!vp||!['width','height','cssWidth','cssHeight','hardwareScale','pixelRatio'].every(k=>Number.isFinite(vp[k])&&vp[k]>0&&vp[k]<20000))throw new Error('Некорректный размер игрового вида.');
 return {schemaVersion:1,capturedAt:new Date(v.capturedAt).toISOString(),gameYear:v.gameYear,position:v.position,heading:v.heading,riding:!!v.riding,flying:!!v.flying,research:!!v.research,datasetHash:v.datasetHash,osmSnapshot:String(world.meta.osmSnapshot),coordinates:{lon:world.meta.origin.lon+x/(6378137*Math.PI/180*Math.cos(world.meta.origin.lat*Math.PI/180)),lat:world.meta.origin.lat+z/(6378137*Math.PI/180)},camera:Object.fromEntries(['position','target','viewMatrix','projectionMatrix','yaw','pitch','desiredDistance','actualDistance','fov','minZ','maxZ'].map(k=>[k,v.camera[k]])),viewport:Object.fromEntries(['width','height','cssWidth','cssHeight','hardwareScale','pixelRatio'].map(k=>[k,vp[k]])),settings:v.settings&&typeof v.settings==='object'?{quality:['low','medium','high'].includes(v.settings.quality)?v.settings.quality:'medium',shadows:!!v.settings.shadows,vegetation:Math.max(0,Math.min(1,Number(v.settings.vegetation)||0)),renderDistance:Math.max(180,Math.min(700,Number(v.settings.renderDistance)||480))}:undefined};
}
export function photoStore(db,world,{quotaBytes=2*1024**3,uploadLimit=12}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS photo_references(sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,request_id TEXT UNIQUE NOT NULL,photo_year INTEGER NOT NULL,note TEXT NOT NULL,created_at TEXT NOT NULL,capture TEXT NOT NULL,photo BLOB NOT NULL,photo_mime TEXT NOT NULL,photo_hash TEXT NOT NULL,game_view BLOB NOT NULL,view_mime TEXT NOT NULL,view_hash TEXT NOT NULL);`);
 const rates=new Map(),item=r=>({id:r.id,sequence:r.sequence,photoYear:r.photo_year,note:r.note,createdAt:r.created_at,capture:JSON.parse(r.capture),photoHash:r.photo_hash,viewHash:r.view_hash});
 return async(req,res,url,send,address)=>{
  if(!url.pathname.startsWith('/api/photos'))return false;
  const m=/^\/api\/photos\/([a-f0-9-]{36})(?:\/(photo|view))?$/.exec(url.pathname);
  if(req.method==='GET'){
   if(m){
    const r=db.prepare('SELECT * FROM photo_references WHERE id=?').get(m[1]);if(!r){send(res,404,{error:'Фотография не найдена.'});return true;}
    if(m[2]){const photo=m[2]==='photo',b=photo?r.photo:r.game_view;res.writeHead(200,{'Content-Type':photo?r.photo_mime:r.view_mime,'Content-Length':b.length,'Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"});res.end(Buffer.from(b));}
    else send(res,200,{reference:item(r)});return true;
   }
   if(url.pathname!=='/api/photos'){send(res,404,{error:'Not found'});return true;}
   const year=url.searchParams.get('year'),before=Number(url.searchParams.get('before')??Number.MAX_SAFE_INTEGER);
   if(year!==null&&!eras.includes(Number(year))||!Number.isSafeInteger(before)||before<1){send(res,400,{error:'Некорректный период или страница.'});return true;}
   const rows=year===null?db.prepare('SELECT sequence,id,photo_year,note,created_at,capture,photo_hash,view_hash FROM photo_references WHERE sequence<? ORDER BY sequence DESC LIMIT 13').all(before):db.prepare('SELECT sequence,id,photo_year,note,created_at,capture,photo_hash,view_hash FROM photo_references WHERE photo_year=? AND sequence<? ORDER BY sequence DESC LIMIT 13').all(Number(year),before),items=rows.slice(0,12).map(item);
   send(res,200,{references:items,nextBefore:rows.length>12?items.at(-1).sequence:null});return true;
  }
  if(req.method!=='POST'||url.pathname!=='/api/photos'){send(res,405,{error:'Method not allowed'},{Allow:'GET, POST, OPTIONS'});return true;}
  if(!req.headers.origin){send(res,403,{error:'Origin required'});return true;}
  if(req.headers['content-type']?.split(';')[0]!=='application/json'){send(res,415,{error:'Ожидается JSON.'});return true;}
  const now=Date.now();for(const [k,b] of rates)if(b.until<now)rates.delete(k);
  const bucket=rates.get(address)??{count:0,until:now+600000};if(bucket.count>=uploadLimit||rates.size>=10000&&!rates.has(address)){send(res,429,{error:'Слишком много загрузок. Попробуй позже.'},{'Retry-After':'600'});return true;}
  let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>20*1024**2){send(res,413,{error:'Файл слишком большой: фото до 12 МБ.'});req.resume();return true;}chunks.push(c);}
  let v,photo,view,capture,note;
  try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!v||!eras.includes(v.photoYear)||!uuid.test(v.requestId??'')||typeof v.note!=='string'||v.note.length>1500)throw new Error('Выбери период фотографии; описание — до 1500 символов.');photo=imageData(v.photo,12*1024**2);view=imageData(v.gameView,2*1024**2);capture=captureMetadata(v.capture,world);note=v.note.trim();}catch(e){send(res,400,{error:e.message});return true;}
  const saved=db.prepare('SELECT * FROM photo_references WHERE request_id=?').get(v.requestId);
  if(saved){if(saved.photo_hash!==photo.hash||saved.view_hash!==view.hash||saved.photo_year!==v.photoYear||saved.note!==note||saved.capture!==JSON.stringify(capture)){send(res,409,{error:'Эта отправка уже сохранена с другими данными.'});return true;}send(res,200,{reference:item(saved)});return true;}
  const used=db.prepare('SELECT coalesce(sum(length(photo)+length(game_view)),0) AS bytes FROM photo_references').get().bytes;
  if(used+photo.bytes.length+view.bytes.length>quotaBytes){send(res,507,{error:'Хранилище фотографий заполнено. Сообщи владельцу проекта; файлы можно скачать из формы.'});return true;}
  const id=randomUUID();db.prepare('INSERT INTO photo_references(id,request_id,photo_year,note,created_at,capture,photo,photo_mime,photo_hash,game_view,view_mime,view_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(id,v.requestId,v.photoYear,note,new Date().toISOString(),JSON.stringify(capture),photo.bytes,photo.mime,photo.hash,view.bytes,view.mime,view.hash);bucket.count++;rates.set(address,bucket);send(res,201,{reference:item(db.prepare('SELECT * FROM photo_references WHERE id=?').get(id))});return true;
 };
}

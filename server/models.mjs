import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';

export const MAX_MODEL_BYTES=25*1024**2;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LICENSES={
 'project-permission':{url:'',text:'Автор разрешает использовать, изменять и распространять модель в этом проекте и проектах на его основе с указанием авторства.'},
 'CC0-1.0':{url:'https://creativecommons.org/publicdomain/zero/1.0/',text:'CC0 1.0'},
 'CC-BY-4.0':{url:'https://creativecommons.org/licenses/by/4.0/',text:'CC BY 4.0'},
 'MIT':{url:'https://opensource.org/license/mit',text:'MIT; исходное уведомление об авторстве и текст лицензии должны быть сохранены.'}
};
const sha=b=>createHash('sha256').update(b).digest('hex');

/** Envelope/resource checks, not a complete glTF conformance validator.
 * Uploaded geometry is stored for review; it is never loaded into the scene. */
export function inspectGlb(bytes){
 const invalid=()=>new Error('Некорректный GLB 2.0. Экспортируйте модель заново с геометрией и текстурами внутри файла.');
 if(bytes.length<28||bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw invalid();
 let offset=12,document,bin;
 while(offset<bytes.length){
  if(offset+8>bytes.length)throw invalid();
  const length=bytes.readUInt32LE(offset),kind=bytes.readUInt32LE(offset+4);offset+=8;
  if(length%4||offset+length>bytes.length)throw invalid();
  if(document===undefined&&kind===0x4e4f534a){
   if(length>4*1024**2)throw new Error('Описание геометрии GLB больше 4 МБ. Упростите модель.');
   try{document=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(offset,offset+length)));}catch{throw invalid();}
  }else if(document&&bin===undefined&&kind===0x004e4942)bin=bytes.subarray(offset,offset+length);
  else throw invalid();
  offset+=length;
 }
 if(!document||document.asset?.version!=='2.0'||!Array.isArray(document.meshes)||!document.meshes.length||!Array.isArray(document.nodes)||!document.nodes.some(n=>Number.isInteger(n.mesh)&&n.mesh>=0&&n.mesh<document.meshes.length))throw invalid();
 const buffers=document.buffers;
 if(!Array.isArray(buffers)||buffers.length!==1||buffers[0].uri!==undefined)throw new Error('Нужен один GLB без внешних файлов. Включите геометрию и текстуры в GLB при экспорте.');
 const byteLength=buffers[0].byteLength;
 if(!bin||!Number.isSafeInteger(byteLength)||byteLength<1||byteLength>bin.length||bin.length-byteLength>3)throw invalid();
 const views=document.bufferViews??[],images=document.images??[],accessors=document.accessors;
 if(!Array.isArray(views)||!Array.isArray(images)||!Array.isArray(accessors))throw invalid();
 for(const v of views)if(!v||v.buffer!==0||!Number.isSafeInteger(v.byteLength)||v.byteLength<1||!Number.isSafeInteger(v.byteOffset??0)||(v.byteOffset??0)<0||(v.byteOffset??0)+v.byteLength>byteLength)throw invalid();
 for(const image of images){
  if(!image||image.uri!==undefined)throw new Error('Текстуры должны находиться внутри GLB, без внешних ссылок.');
  if(!Number.isInteger(image.bufferView)||!views[image.bufferView]||!['image/png','image/jpeg','image/webp','image/ktx2'].includes(image.mimeType))throw invalid();
 }
 let primitives=0;
 for(const mesh of document.meshes){
  if(!Array.isArray(mesh?.primitives)||!mesh.primitives.length)throw invalid();
  for(const p of mesh.primitives){const index=p?.attributes?.POSITION;if(!Number.isInteger(index)||!accessors[index]||accessors[index].type!=='VEC3'||!Number.isSafeInteger(accessors[index].count)||accessors[index].count<1)throw invalid();primitives++;}
 }
 return {meshes:document.meshes.length,primitives,materials:Array.isArray(document.materials)?document.materials.length:0,textures:images.length};
}

export function modelSuggestionStore(db,world,{ownerKey,quotaBytes=1024**3,uploadLimit=6,maxFileBytes=MAX_MODEL_BYTES}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS model_suggestions (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,request_id TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,building_id TEXT NOT NULL,year INTEGER NOT NULL,author TEXT NOT NULL,
  note TEXT NOT NULL,source_url TEXT NOT NULL,license TEXT NOT NULL,filename TEXT NOT NULL,
  bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,metadata TEXT NOT NULL,model BLOB NOT NULL);
  CREATE INDEX IF NOT EXISTS model_suggestions_building ON model_suggestions(building_id,sequence);`);
 const buildings=new Map(world.buildings.map(b=>[b.id,b])),rates=new Map();
 const meta=r=>({id:r.id,sequence:r.sequence,createdAt:r.created_at,buildingId:r.building_id,buildingAddress:buildings.get(r.building_id)?.address??r.building_id,year:r.year,author:r.author,note:r.note,sourceUrl:r.source_url,license:r.license,licenseUrl:LICENSES[r.license].url,permission:LICENSES[r.license].text,rightsConfirmed:true,status:'pending',filename:r.filename,bytes:r.bytes,sha256:r.sha256,geometry:JSON.parse(r.metadata)});
 const keyOk=key=>!!ownerKey&&typeof key==='string'&&timingSafeEqual(Buffer.from(sha(key),'hex'),Buffer.from(sha(ownerKey),'hex'));
 const columns='sequence,id,created_at,building_id,year,author,note,source_url,license,filename,bytes,sha256,metadata';
 return async(req,res,url,send,address)=>{
  if(url.pathname!=='/api/model-suggestions'&&!url.pathname.startsWith('/api/model-suggestions/'))return false;
  if(req.method==='GET'){
   if(!ownerKey){send(res,503,{error:'Просмотр моделей владельцем пока не настроен.'});return true;}
   if(!keyOk(req.headers['x-owner-key'])){send(res,401,{error:'Нужен ключ владельца.'});return true;}
   if(url.pathname==='/api/model-suggestions'){
    const after=Number(url.searchParams.get('after')??0);
    if(!Number.isSafeInteger(after)||after<0){send(res,400,{error:'Некорректная страница.'});return true;}
    const rows=db.prepare(`SELECT ${columns} FROM model_suggestions WHERE sequence>? ORDER BY sequence LIMIT 51`).all(after),items=rows.slice(0,50).map(meta);
    send(res,200,{suggestions:items,nextAfter:rows.length>50?items.at(-1).sequence:null});return true;
   }
   const m=/^\/api\/model-suggestions\/([a-f0-9-]{36})(\/file)?$/i.exec(url.pathname);
   if(!m){send(res,404,{error:'Предложение не найдено.'});return true;}
   const row=db.prepare(`SELECT ${columns}${m[2]?',model':''} FROM model_suggestions WHERE id=?`).get(m[1]);
   if(!row){send(res,404,{error:'Предложение не найдено.'});return true;}
   if(m[2]){res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':row.bytes,'Content-Disposition':`attachment; filename="model-${row.id}.glb"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"});res.end(Buffer.from(row.model));}
   else send(res,200,{suggestion:meta(row)});return true;
  }
  if(req.method!=='POST'||url.pathname!=='/api/model-suggestions'){send(res,405,{error:'Method not allowed'},{Allow:'GET, POST, OPTIONS'});return true;}
  if(!req.headers.origin){send(res,403,{error:'Origin required'});return true;}
  if(req.headers['content-type']?.split(';')[0]!=='application/json'){send(res,415,{error:'Ожидается JSON.'});return true;}
  const maxBody=Math.ceil(maxFileBytes/3)*4+32768;
  if(Number(req.headers['content-length'])>maxBody){send(res,413,{error:'Модель слишком большая. Максимум 25 МБ.'});req.resume();return true;}
  let size=0;const chunks=[];
  for await(const c of req){size+=c.length;if(size>maxBody){send(res,413,{error:'Модель слишком большая. Максимум 25 МБ.'});req.resume();return true;}chunks.push(c);}
  let value,bytes,geometry,metadata;
  try{
   value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!value||typeof value.requestId!=='string'||!UUID.test(value.requestId)||!buildings.has(value.buildingId)||![1985,2005,2025].includes(value.year))throw new Error('Выберите дом и год: 1985, 2005 или 2025.');
   const text=(key,max,required=false)=>{if(typeof value[key]!=='string'||value[key].length>max||required&&!value[key].trim())throw new Error('Укажите автора (до 80 символов), описание (до 1500) и корректную ссылку.');return value[key].trim();};
   const author=text('author',80,true),note=text('note',1500),sourceUrl=text('sourceUrl',2000),filename=text('filename',180,true);
   if(!/\.glb$/i.test(filename)||/[\\/\x00-\x1f\x7f]/.test(filename))throw new Error('Выберите файл .glb.');
   if(!Object.hasOwn(LICENSES,value.license)||value.rightsConfirmed!==true)throw new Error('Выберите условия использования и подтвердите права на модель и текстуры.');
   if(sourceUrl){let u;try{u=new URL(sourceUrl);}catch{throw new Error('Источник должен быть ссылкой http:// или https://.');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('Источник должен быть ссылкой http:// или https://.');}
   if(typeof value.model!=='string'||value.model.length>Math.ceil(maxFileBytes/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.model))throw new Error('Некорректный файл модели или размер больше 25 МБ.');
   bytes=Buffer.from(value.model,'base64');if(bytes.length>maxFileBytes||bytes.toString('base64')!==value.model)throw new Error('Модель слишком большая или повреждена.');
   geometry=inspectGlb(bytes);metadata={buildingId:value.buildingId,year:value.year,author,note,sourceUrl,license:value.license,filename};
  }catch(error){send(res,400,{error:error instanceof Error?error.message:'Некорректная модель.'});return true;}
  const hash=sha(bytes),existing=db.prepare(`SELECT ${columns} FROM model_suggestions WHERE request_id=?`).get(value.requestId);
  if(existing){if(existing.sha256!==hash||Object.entries(metadata).some(([k,v])=>meta(existing)[k]!==v)){send(res,409,{error:'Эта отправка уже сохранена с другими данными.'});return true;}send(res,200,{suggestion:meta(existing)});return true;}
  const now=Date.now();for(const [ip,b] of rates)if(b.until<=now)rates.delete(ip);
  const bucket=rates.get(address)??{count:0,until:now+3600000};
  if(bucket.count>=uploadLimit||rates.size>=10000&&!rates.has(address)){send(res,429,{error:'Слишком много моделей. Попробуйте через час.'},{'Retry-After':String(Math.ceil((bucket.until-now)/1000))});return true;}
  const used=db.prepare('SELECT coalesce(sum(bytes),0) AS bytes FROM model_suggestions').get().bytes;
  if(used+bytes.length>quotaBytes){send(res,507,{error:'Хранилище моделей заполнено. Файл остаётся в форме; сообщите владельцу проекта.'});return true;}
  const id=randomUUID();db.prepare('INSERT INTO model_suggestions(id,request_id,created_at,building_id,year,author,note,source_url,license,filename,bytes,sha256,metadata,model) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,value.requestId,new Date(now).toISOString(),metadata.buildingId,metadata.year,metadata.author,metadata.note,metadata.sourceUrl,metadata.license,metadata.filename,bytes.length,hash,JSON.stringify(geometry),bytes);
  bucket.count++;rates.set(address,bucket);send(res,201,{suggestion:meta(db.prepare(`SELECT ${columns} FROM model_suggestions WHERE id=?`).get(id))});return true;
 };
}

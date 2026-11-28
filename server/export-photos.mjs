/** Owner-side export. Reads SQLite without modifying uploads or comments. */
import {DatabaseSync} from 'node:sqlite';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const destination=resolve(process.argv[2]??'.local/photo-export'),database=resolve(process.env.COMMENTS_DB_PATH??'.local/comments.sqlite');
const db=new DatabaseSync(database,{readOnly:true});
try{
 const exists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='photo_references'").get();
 const rows=exists?db.prepare('SELECT * FROM photo_references ORDER BY sequence').iterate():[];await mkdir(destination,{recursive:true});const index=[];
 const ext=m=>({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[m];
 for(const r of rows){
  const dir=join(destination,r.id);await mkdir(dir,{recursive:true});const photo='photo.'+ext(r.photo_mime),view='game-view.'+ext(r.view_mime);
  await writeFile(join(dir,photo),Buffer.from(r.photo));await writeFile(join(dir,view),Buffer.from(r.game_view));
  const reference={id:r.id,photoYear:r.photo_year,note:r.note,createdAt:r.created_at,capture:JSON.parse(r.capture),photoHash:r.photo_hash,viewHash:r.view_hash,files:{photo,view}};
  await writeFile(join(dir,'reference.json'),JSON.stringify(reference,null,2)+'\n');index.push({id:r.id,photoYear:r.photo_year,path:r.id+'/reference.json'});
 }
 await writeFile(join(destination,'index.json'),JSON.stringify({exportedAt:new Date().toISOString(),references:index},null,2)+'\n');console.log(`Exported ${index.length} photo/view pairs to ${destination}`);
}finally{db.close();}

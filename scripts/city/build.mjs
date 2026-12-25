// The game loads the city without its notes; they come when somebody asks about a house.
// public/data/world.json stays whole for the atlas and for anybody who wants the data.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {about,lean} from './lean.mjs';
import {cityVersion} from '../ground/version.mjs';
const text=readFileSync('public/data/world.json','utf8'),world=JSON.parse(text),digest=createHash('sha256').update(text).digest('hex');
const dir='dist/data/city/'+cityVersion();mkdirSync(dir,{recursive:true});
for(const [name,value] of [['city',{digest,world:lean(world)}],['about',about(world)]]){
  const out=JSON.stringify(value);writeFileSync(dir+'/'+name+'.json',out);
  console.log('City',name,Buffer.byteLength(out),'bytes,',gzipSync(out).length,'packed; whole',Buffer.byteLength(text));
}

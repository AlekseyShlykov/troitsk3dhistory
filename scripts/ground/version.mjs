import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
// Key generated geometry by *inputs*, not a mutable "latest" link. Browsers
// still holding an older JS bundle can fall back to the local generator.
/** Files that decide how the city is drawn, not where anything lies or stands. */
const onlyDrawn=new Set(['world.ts','houses.ts','city-materials.ts','upload.ts','visible-meshes.ts','ground-loader.ts','batch.ts','materials.ts','bookshop-materials.ts',
  'illumination.ts','atmosphere.ts','local-shadows.ts','sky.ts','precipitation.ts','climate.ts','house-pack.ts','resolution.ts','sight.ts','soft-shadows.ts','years-ahead.ts',
  'edit-scope.ts','patch-city.ts','patch-worker.ts']);
/** Files that touch neither the ground nor the shape and paint of a house. */
const notHouses=new Set(['world.ts','visible-meshes.ts','ground-loader.ts','atmosphere.ts','local-shadows.ts','sky.ts','precipitation.ts','climate.ts','resolution.ts','sight.ts','soft-shadows.ts','years-ahead.ts',
  'edit-scope.ts','patch-city.ts','patch-worker.ts']);
export const groundVersion=()=>versionWithout(onlyDrawn,'scripts/ground');
/** Finished houses follow the way they are painted as well. */
export const houseVersion=()=>versionWithout(notHouses,'scripts/ground','scripts/houses','public/assets/buildings');
/** The city data that the game loads: a name of its own for each version, so that no old copy is mixed in. */
export const cityVersion=()=>{
  const hash=createHash('sha256');for(const file of ['public/data/world.json','scripts/city/lean.mjs'])hash.update(readFileSync(file));
  return hash.digest('hex').slice(0,20);
};
function versionWithout(left,...scripts){
  const hash=createHash('sha256').update(readFileSync('package-lock.json'));
  const visit=dir=>{
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const path=join(dir,entry.name);
      if(entry.isDirectory())visit(path);
      else if(!left.has(entry.name)&&/\.(ts|mjs|json)$/.test(path))hash.update(readFileSync(path));
    }
  };
  for(const dir of ['src/buildings','src/environment','src/world','src/timeline','src/editor',...scripts,'data/overrides'])visit(dir);
  for(const name of ['world','elevation','owner-map-edits'])hash.update(readFileSync('public/data/'+name+'.json'));
  return hash.digest('hex').slice(0,20);
}

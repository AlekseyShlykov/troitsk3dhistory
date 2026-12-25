// The originals stay in assets/; the site gets them as WebP at the size the game draws them.
// Needs cwebp (libwebp). Run after changing an original: node scripts/assets/compress-pictures.mjs
import {spawnSync} from 'node:child_process';
import {mkdirSync,statSync} from 'node:fs';
import {dirname} from 'node:path';
const pictures=[
  // Concrete is only ever drawn on tiles of 512 pixels and less.
  ['materials/weathered-panel-v1.png',85,512],
  ...['asphalt','curb','grass','paving'].map(n=>['materials/'+n+'-v1.jpg',80]),
  ['buildings/low-panel/material-0.jpg',80],['buildings/low-panel/material-1.jpg',80],['fences/po2-basecolor.jpg',80]
];
let before=0,after=0;
for(const [name,quality,size] of pictures){
  const from='assets/'+name,to='public/assets/'+name.replace(/\.\w+$/,'.webp');mkdirSync(dirname(to),{recursive:true});
  const {status,error}=spawnSync('cwebp',['-quiet','-m','6','-q',String(quality),...size?['-resize',String(size),String(size)]:[],from,'-o',to],{stdio:'inherit'});
  if(error||status)throw error??Error('cwebp failed on '+from);
  before+=statSync(from).size;after+=statSync(to).size;console.log(to,statSync(from).size,'->',statSync(to).size);
}
console.log('All pictures',before,'->',after,'bytes');

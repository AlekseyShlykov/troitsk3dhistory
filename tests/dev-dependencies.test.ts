import {describe,it,expect} from 'vitest';
import ts from 'typescript';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import config,{optimizedDependencies,dependencyCacheKey} from '../vite.config';

const sourceFiles=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sourceFiles(join(dir,e.name)):e.name.endsWith('.ts')?[join(dir,e.name)]:[]);
describe('stable development dependency graph',()=>{
 it('prebundles all bare application imports, including Babylon side effects',()=>{
  const imports=new Set<string>();
  for(const file of sourceFiles('src')){
   const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
   for(const node of source.statements)if(ts.isImportDeclaration(node)&&ts.isStringLiteral(node.moduleSpecifier)){
    const name=node.moduleSpecifier.text;if(!name.startsWith('.')&&!name.startsWith('/'))imports.add(name);
   }
  }
  expect([...imports].filter(name=>!optimizedDependencies.includes(name))).toEqual([]);
 });
 it('isolates versioned dev URLs from both node_modules and the test optimizer',async()=>{
  if(typeof config!=='function')throw new Error('Expected environment-aware Vite configuration');
  const dev=await config({command:'serve',mode:'development'}),test=await config({command:'serve',mode:'test'});
  expect(dependencyCacheKey).toMatch(/^[a-f0-9]{12}$/);
  expect(dev.cacheDir).toBe('.local/vite-'+dependencyCacheKey);
  expect(test.cacheDir).toBe('.local/vitest-'+dependencyCacheKey);
  expect(dev.optimizeDeps?.noDiscovery).toBe(true);
  expect(dev.optimizeDeps?.include).toEqual(optimizedDependencies);
 });
 it('isolates forced dev rebuilds without discarding the normal warm cache',async()=>{
  if(typeof config!=='function')throw new Error('Expected environment-aware Vite configuration');
  process.argv.push('--force');
  try{const forced=await config({command:'serve',mode:'development'}),test=await config({command:'serve',mode:'test'});expect(forced.cacheDir).toMatch(new RegExp('^\\.local/vite-'+dependencyCacheKey+'-force-[a-z0-9]+$'));expect(test.cacheDir).toBe('.local/vitest-'+dependencyCacheKey);}finally{process.argv.pop();}
 });

});

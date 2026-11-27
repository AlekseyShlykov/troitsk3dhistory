import {spawn} from 'node:child_process';
const processes=[spawn(process.execPath,['server/comments.mjs'],{stdio:'inherit'}),spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--strictPort',...process.argv.slice(2)],{stdio:'inherit'})];
let closing=false;
function close(code=0){if(closing)return;closing=true;for(const child of processes)child.kill('SIGTERM');process.exitCode=code;}
for(const child of processes){child.on('error',e=>{console.error(e.message);close(1);});child.on('exit',code=>close(code??0));}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>close());

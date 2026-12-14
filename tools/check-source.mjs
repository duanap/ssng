// Dependency-free, portable syntax check for all maintained JavaScript sources.
import {readdirSync,lstatSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,relative,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const DIRS=['src','public','client3d','media','network','physics','tools','test'];
const SKIP=new Set(['node_modules','dist','coverage','.git','.cache']);
const GENERATED=new Set(['public/client-bundle.js','public/socket-bundle.js','public/voice-bundle.js']);
const normalized=p=>p.replaceAll('\\','/');

export function sourceFiles(root=ROOT){
 const files=[];
 function visit(dir){
  if(!lstatSync(dir).isDirectory()||lstatSync(dir).isSymbolicLink())throw Error('Invalid source directory: '+relative(root,dir));
  for(const item of readdirSync(dir,{withFileTypes:true})){
   if(SKIP.has(item.name))continue;
   const full=join(dir,item.name),name=normalized(relative(root,full));
   if(GENERATED.has(name))continue;
   if(item.isSymbolicLink())throw Error('Unexpected source symlink: '+name);
   if(item.isDirectory())visit(full);
   else if(item.isFile()&&/\.(?:mjs|cjs|js)$/.test(item.name))files.push(name);
  }
 }
 for(const dir of DIRS)visit(resolve(root,dir));
 if(!files.length)throw Error('No maintained JavaScript sources found');
 return files.sort();
}
function checkFile(root,path){
 const r=spawnSync(process.execPath,['--check',path],{cwd:root,encoding:'utf8',timeout:10000,maxBuffer:256000});
 return {ok:r.status===0&&!r.error,detail:r.error?.message??r.stderr??r.signal??''};
}
export function checkSources({root=ROOT,run=checkFile,log=()=>{}}={}){
 const files=sourceFiles(root),failed=[];
 for(const path of files){
  let result;
  try{result=run(root,path);}catch(e){result={ok:false,detail:e.message};}
  if(!result?.ok){failed.push(path);log(path+': '+(result?.detail||'syntax check failed'));}
 }
 return {files:files.length,passed:files.length-failed.length,failed,exitCode:failed.length?1:0};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const r=checkSources({log:s=>console.error(s)});console.log('Syntax: '+r.passed+'/'+r.files+' passed');process.exitCode=r.exitCode;}
 catch(e){console.error(e.message);process.exitCode=1;}
}

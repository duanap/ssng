// Local-only acceptance runner. Never installs packages or authorizes release.
import {readFileSync,realpathSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
export function deliveryPlan({browser=false}={}){
 return [
  {id:'root-lock',package:'.',args:['ci','--ignore-scripts','--offline','--no-audit','--no-fund'],timeout:120000},
  {id:'root-check',package:'.',requires:['root-lock'],args:['run','check'],timeout:180000},
  {id:'replica-readiness',package:'.',args:['run','replica:readiness'],timeout:30000},
  {id:'scene-build',package:'client3d',args:['run','build'],timeout:180000},
  {id:'hud-build',package:'client3d',args:['run','build:hud'],timeout:180000},
  {id:'socket-build',package:'network',args:['run','build'],timeout:180000},
  {id:'socket-native',package:'network',args:['test'],timeout:90000},
  {id:'voice-build',package:'media',args:['run','build'],timeout:180000},
  {id:'rapier-native',package:'physics',args:['test'],timeout:90000},
  ...(browser?[{id:'browser-lobby',package:'.',python:true,args:['tools/verify-lobby-browser.py'],timeout:90000},{id:'browser-hud',package:'.',requires:['hud-build'],python:true,args:['tools/verify-hud-browser.py'],timeout:120000}]:[])
 ];
}
export function dependencyProblems(root,pkg){
 const dir=resolve(root,pkg),read=path=>JSON.parse(readFileSync(path,'utf8'));
 let manifest;
 try{manifest=read(join(dir,'package.json'));}catch{return ['package.json missing or unreadable'];}
 const declared={...manifest.dependencies,...manifest.devDependencies,...manifest.optionalDependencies},problems=[];
 let lock;
 try{lock=read(join(dir,'package-lock.json'));}catch{problems.push('package-lock.json missing or unreadable');}
 if(lock){
  if(![2,3].includes(lock.lockfileVersion)||!lock.packages||typeof lock.packages!=='object')problems.push('package-lock.json must use lockfileVersion 2 or 3 with package entries');
  else{
   const root=lock.packages['']??{},locked={...root.dependencies,...root.devDependencies,...root.optionalDependencies};
   if(lock.name!==manifest.name||lock.version!==manifest.version||root.name!==manifest.name||root.version!==manifest.version)problems.push('package-lock root identity mismatch');
   for(const [name,wanted] of Object.entries(declared)){
    if(locked[name]!==wanted)problems.push(name+': package-lock declaration mismatch');
    if(lock.packages['node_modules/'+name]?.version!==wanted)problems.push(name+': package-lock package version missing or mismatched');
   }
   for(const [path,entry] of Object.entries(lock.packages)){
    if(!path.startsWith('node_modules/'))continue;
    if(entry?.link===true){problems.push(path+': linked workspace package is unsupported');continue;}
    if(path.split('/').some(part=>part==='.'||part==='..'||part==='')){problems.push('package-lock contains an unsafe package path');continue;}
    if(typeof entry?.version!=='string'||!/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(entry.version))problems.push(path+': package version missing or invalid');
    if(typeof entry?.resolved!=='string'||!/^https:\/\//.test(entry.resolved))problems.push(path+': HTTPS package resolution missing');
    const integrity=typeof entry?.integrity==='string'?entry.integrity.trim().split(/\s+/):[];
    if(!integrity.length||integrity.some(x=>!/^sha(?:1|256|384|512)-[A-Za-z0-9+/]+={0,2}$/.test(x)))problems.push(path+': package integrity missing or invalid');
    try{
     const installed=read(join(dir,path,'package.json'));
     if(installed.version!==entry.version)problems.push(path+': installed '+String(installed.version??'unknown')+', expected '+entry.version);
    }catch{problems.push(path+': installed package missing');}
   }
  }
 }
 for(const [name,wanted] of Object.entries(declared)){
  if(!/^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(name)||name.split('/').some(p=>p==='.'||p==='..')||typeof wanted!=='string'||!/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(wanted)){problems.push(name+': expected a pinned package version');continue;}
  if(!lock){
   let found;try{found=read(join(dir,'node_modules',name,'package.json')).version;}catch{problems.push(name+': missing');continue;}
   if(found!==wanted)problems.push(name+': installed '+found+', expected '+wanted);
  }
 }
 return problems;
}
function defaultRun(step,root){
 const cwd=resolve(root,step.package),npmCli=process.env.npm_execpath;
 const command=step.python?(process.env.PYTHON??(process.platform==='win32'?'python':'python3')):npmCli?process.execPath:(process.platform==='win32'?'npm.cmd':'npm');
 const args=step.python?step.args:npmCli?[npmCli,...step.args]:step.args;
 const result=spawnSync(command,args,{cwd,stdio:'inherit',timeout:step.timeout,shell:!step.python&&!npmCli&&process.platform==='win32'});
 return {ok:result.status===0&&!result.error,status:result.status,error:result.error?.code??result.signal??null};
}
// Attribution is separate from a successful process exit. An uncommitted
// reconstruction, dirty checkout or changing HEAD cannot be release evidence.
export function checkoutEvidence(root){
 let version=null,commit=null,clean=null;
 try{
  const v=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
  if(typeof v==='string'&&v.length>0&&v.length<=80)version=v;
 }catch{/* unidentifiable package */}
 const git=(...args)=>{
  const r=spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:10000,maxBuffer:4*1024*1024,windowsHide:true});
  if(r.status!==0||r.error||typeof r.stdout!=='string')throw Error('GIT_EVIDENCE_UNAVAILABLE');
  return r.stdout.trim();
 };
 try{
  if(realpathSync(git('rev-parse','--show-toplevel'))!==realpathSync(root))throw Error('NOT_REPOSITORY_ROOT');
  const head=git('rev-parse','--verify','HEAD');
  if(!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head))throw Error('INVALID_HEAD');
  commit=head;
  clean=git('status','--porcelain=v1','--untracked-files=all','--ignore-submodules=none')==='';
 }catch{/* fail closed without leaking paths or shell output */}
 return {version,commit,clean};
}
function evidence(read,root){
 try{
  const r=read(root);
  return {version:typeof r?.version==='string'&&r.version?r.version:null,commit:typeof r?.commit==='string'&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(r.commit)?r.commit:null,clean:typeof r?.clean==='boolean'?r.clean:null};
 }catch{return {version:null,commit:null,clean:null};}
}
export function verifyDelivery({root=ROOT,browser=false,inspect=dependencyProblems,run=defaultRun,provenance=checkoutEvidence,log=()=>{}}={}){
 const before=evidence(provenance,root),steps=[],checked=new Map();
 for(const step of deliveryPlan({browser})){
  let result;
  try{
   const unmet=(step.requires??[]).filter(id=>!steps.some(s=>s.id===id&&s.state==='PASS'));
   if(!checked.has(step.package))checked.set(step.package,inspect(root,step.package));
   const problems=checked.get(step.package);
   if(unmet.length){result={id:step.id,state:'BLOCKED',reason:'Prerequisite not passed: '+unmet.join(', ')};}
   else if(problems.length){result={id:step.id,state:'BLOCKED',reason:problems.join('; ')};}
   else{
    log('Running '+step.id);
    const r=run(step,root);
    result={id:step.id,state:r.ok?'PASS':'FAIL',...(r.ok?{}:{reason:String(r.error??('exit '+r.status))})};
   }
  }catch(err){result={id:step.id,state:'FAIL',reason:err instanceof Error?err.message:String(err)};}
  steps.push(result);
  log(result.id+': '+result.state+(result.reason?' - '+result.reason:''));
 }
 const failed=steps.filter(x=>x.state==='FAIL').length,blocked=steps.filter(x=>x.state==='BLOCKED').length;
 const after=evidence(provenance,root);
 const attributable=before.clean===true&&after.clean===true&&before.commit!==null&&before.commit===after.commit&&before.version!==null&&before.version===after.version;
 const notCovered=[...steps.filter(s=>s.state!=='PASS').map(s=>s.id),...(!browser?['browser-lobby','browser-hud']:[]),...(!attributable?['clean unchanged checkout']:[]),'actual WebRTC audio and device acceptance','original map/task/asset evidence'];
 return {steps,passed:steps.filter(x=>x.state==='PASS').length,failed,blocked,source:{before,after,attributable},runtime:{node:process.version,platform:process.platform,arch:process.arch},selectedChecksComplete:!failed&&!blocked&&attributable,exitCode:failed?1:blocked||!attributable?2:0,productionAllowed:false,notCovered};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const flags=process.argv.slice(2);
 if(flags.some(x=>x!=='--browser')||new Set(flags).size!==flags.length){console.error('Usage: npm run verify:delivery -- [--browser]');process.exitCode=1;}
 else if(Number(process.versions.node.split('.')[0])<22){console.error('Node.js 22+ required');process.exitCode=1;}
 else{const report=verifyDelivery({browser:flags.includes('--browser'),log:s=>console.log(s)});console.log(JSON.stringify(report,null,2));process.exitCode=report.exitCode;}
}

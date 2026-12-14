// Local-only acceptance runner. Never installs packages or authorizes release.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
export function deliveryPlan({browser=false}={}){
 return [
  {id:'root-check',package:'.',args:['run','check'],timeout:180000},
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
 const declared={...manifest.dependencies,...manifest.devDependencies},problems=[];
 for(const [name,wanted] of Object.entries(declared)){
  if(!/^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(name)||name.split('/').some(p=>p==='.'||p==='..')||typeof wanted!=='string'||!/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(wanted)){problems.push(name+': expected a pinned package version');continue;}
  let found;try{found=read(join(dir,'node_modules',name,'package.json')).version;}catch{problems.push(name+': missing');continue;}
  if(found!==wanted)problems.push(name+': installed '+found+', expected '+wanted);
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
export function verifyDelivery({root=ROOT,browser=false,inspect=dependencyProblems,run=defaultRun,log=()=>{}}={}){
 const steps=[],checked=new Map();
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
 return {steps,passed:steps.filter(x=>x.state==='PASS').length,failed,blocked,exitCode:failed?1:blocked?2:0,productionAllowed:false,notCovered:[...(!browser?['browser-lobby','browser-hud']:[]),'actual WebRTC audio and device acceptance','original map/task/asset evidence']};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const flags=process.argv.slice(2);
 if(flags.some(x=>x!=='--browser')||new Set(flags).size!==flags.length){console.error('Usage: npm run verify:delivery -- [--browser]');process.exitCode=1;}
 else if(Number(process.versions.node.split('.')[0])<22){console.error('Node.js 22+ required');process.exitCode=1;}
 else{const report=verifyDelivery({browser:flags.includes('--browser'),log:s=>console.log(s)});console.log(JSON.stringify(report,null,2));process.exitCode=report.exitCode;}
}

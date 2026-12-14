import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createApp} from '../src/server.mjs';
import {StreamParser,chooseState} from '../public/stream.js';
import {lastLabEndMessage} from '../public/lab-summary.js';

// Actual HTTP subscription replacement. The client token stays valid;
// replacement is not a server-side per-device access revocation.
test('native HTTP: lobby takeover informs the old reader and keeps the new seat live',{timeout:10000},async t=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const controllers=[];t.after(async()=>{for(const c of controllers)c.abort();await new Promise(r=>server.close(r));});
 const base='http://127.0.0.1:'+server.address().port;
 const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(3000)});
 const a=await(await post('/api/create',{name:'A'})).json();
 async function stream(){
  const controller=new AbortController();controllers.push(controller);
  const response=await fetch(base+'/api/stream',{headers:{Authorization:'Bearer '+a.token},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
  assert.equal(response.status,200);const reader=response.body.getReader(),parser=new StreamParser(),queue=[];
  return {async next(){while(!queue.length){const r=await reader.read();assert.equal(r.done,false);queue.push(...parser.push(r.value));}return queue.shift();},reader};
 }
 const first=await stream();assert.equal((await first.next()).state.self.id,a.state.self.id);
 const second=await stream();assert.equal((await second.next()).state.self.id,a.state.self.id);
 assert.deepEqual(await first.next(),{type:'error',code:'TRANSPORT_REPLACED'});
 assert.equal((await first.reader.read()).done,true);
 assert.equal((await post('/api/command',{type:'READY',value:true},a.token)).status,200);
 const state=await second.next();assert.equal(state.state.players[0].ready,true);
});

// Execute the actual dependency-free lobby module against deterministic DOM,
// fetch and timer stubs. This is a unit test, not a real browser run.
async function clientFixture(){
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const nodes=new Map(),requests=[],timers=[];
 const node=()=>({hidden:false,disabled:false,textContent:'',value:'',addEventListener(){},append(){},replaceChildren(){}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 const state={code:'ABC123',version:1,host:'a',self:{id:'a',preference:'ANY'},players:[{id:'a',name:'A',ready:false,connected:true}],lab:{active:false}};
 const encoder=new TextEncoder();let chunks=[encoder.encode(JSON.stringify({type:'state',state})+'\n'),encoder.encode('{"type":"error","code":"TRANSPORT_REPLACED"}\n')];
 const ctx=vm.createContext({lastLabEndMessage,StreamParser,chooseState,URL,AbortController,AbortSignal,Promise,testState:state,document:{hidden:false,getElementById:get,createElement:node,addEventListener(){}},window:{addEventListener(){}},location:{href:'http://localhost/',origin:'http://localhost'},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},setInterval:()=>1,clearInterval(){},setTimeout:fn=>timers.push(fn),fetch:async path=>{
  requests.push(path);
  if(path==='/api/stream')return {ok:true,headers:{get:()=> 'application/x-ndjson'},body:{getReader:()=>({read:async()=>chunks.length?{done:false,value:chunks.shift()}:{done:true}})}};
  return {ok:true,json:async()=>path==='/api/state'?state:{ok:true}};
 }});
 vm.runInContext(source.replace(/^import [^\n]+\n/gm,'')+'\n',ctx);
 await vm.runInContext('queue',ctx);
 vm.runInContext("token='test-session';accept(testState);",ctx);
 return {ctx,get,requests,timers,run:code=>vm.runInContext(code,ctx)};
}
test('lobby client replacement freezes controls and cancels retry/poll/commands',async()=>{
 const f=await clientFixture();await f.run('startStream()');
 assert.equal(f.get('connection').textContent,'\u6b64\u4f1a\u8bdd\u5df2\u5728\u5176\u4ed6\u9875\u9762\u6253\u5f00');
 for(const id of ['ready','preference','leave','invite'])assert.equal(f.get(id).disabled,true,id);
 assert.equal(f.get('lab-link').hidden,true);
 const before=f.requests.length;f.run('poll()');await f.run('startStream()');await f.run("command('READY',true)");
 for(const fn of f.timers)fn();await f.run('queue');assert.equal(f.requests.length,before);
});
test('lobby replacement does not allow queued work or overwrite replacement notice',async()=>{
 const f=await clientFixture();let release,entered;
 f.ctx.block=new Promise(r=>release=r);f.ctx.entered=()=>entered=true;f.ctx.ran=()=>{throw Error('queued work executed');};
 const first=f.run('run(async()=>{entered();await block;})');
 await Promise.resolve();assert.equal(entered,true);
 const second=f.run('run(async()=>ran())');await f.run('startStream()');release();await first;await second;
 assert.equal(f.get('connection').textContent,'\u6b64\u4f1a\u8bdd\u5df2\u5728\u5176\u4ed6\u9875\u9762\u6253\u5f00');
 assert.ok(f.get('message').textContent.includes('\u5237\u65b0'));
});

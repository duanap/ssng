import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {createApp} from '../src/server.mjs';

// Real TCP/HTTP and real Node crypto. Only the game clock and task RNG are
// controlled for reproducibility. No external packages or production access.
async function fixture(t,n=2,suite='QUICK'){
  let now=0;
  const rooms=new Rooms({now:()=>now,offlineMs:600000,graceMs:900000,idleMs:1200000,labFactory:(r,at,o)=>createFixtureMatch(r,at,{...o,random:()=>0})});
  const server=createApp({rooms,now:()=>now});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const controllers=[];
  t.after(async()=>{for(const c of controllers)c.abort();await new Promise(resolve=>server.close(resolve));});
  const base='http://127.0.0.1:'+server.address().port;
  async function request(path,{token,body,headers={}}={}){
    const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(3000)});
    return {status:response.status,data:await response.json()};
  }
  async function ok(path,options={}){const r=await request(path,options);assert.equal(r.status, path==='/api/create'||path==='/api/join'?201:200,JSON.stringify(r));return r.data;}
  const a=await ok('/api/create',{body:{name:'Host'}}),all=[a];
  for(let i=1;i<n;i++)all.push(await ok('/api/join',{body:{code:a.state.code,name:'P'+i}}));
  for(const p of all)await ok('/api/command',{token:p.token,body:{type:'READY',value:true}});
  const start=await ok('/api/lab/command',{token:a.token,body:{type:'LAB_START',generation:0,suite}});
  const seqs=new Map(all.map(p=>[p.token,0]));
  async function action(p,message){
    const body={type:'LAB_ACTION',generation:start.generation,seq:seqs.get(p.token)+1,message};
    const result=await ok('/api/lab/command',{token:p.token,body});seqs.set(p.token,result.lastSequence);return {body,result};
  }
  async function stream(p){
    const controller=new AbortController();controllers.push(controller);
    const response=await fetch(base+'/api/lab/stream',{headers:{Authorization:'Bearer '+p.token},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
    assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/x-ndjson/);
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',pending=[];
    return {async next(predicate=()=>true){while(true){const i=pending.findIndex(predicate);if(i>=0)return pending.splice(0,i+1).at(-1);const chunk=await reader.read();assert.equal(chunk.done,false,'stream ended before expected frame');buffer+=decoder.decode(chunk.value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();pending.push(...lines.filter(Boolean).map(s=>JSON.parse(s)));}},close(){controller.abort();}};
  }
  return {a,all,start,request,ok,action,stream,now:()=>now,advance:ms=>{now+=ms;},state:p=>ok('/api/lab/state',{token:p.token})};
}

test('native HTTP: movement only uses the independent input channel',{timeout:10000},async t=>{
  const f=await fixture(t),p=f.all[1],g=f.start.generation,token=p.token;
  const input=seq=>({generation:g,seq,x:1,z:0,yaw:0});
  assert.equal((await f.ok('/api/lab/input',{token,body:input(0)})).ackSeq,0);
  const limited=await f.request('/api/lab/input',{token,body:input(1)});assert.equal(limited.status,429);assert.equal(limited.data.error,'INPUT_RATE');
  const wrong=await f.request('/api/lab/command',{token,body:{type:'LAB_ACTION',generation:g,seq:1,message:{type:'MOVE',...input(1)}}});
  assert.equal(wrong.status,409);assert.equal(wrong.data.error,'USE_INPUT_CHANNEL');
  const state=await f.state(p);assert.equal(state.lastSequence,0);assert.equal(state.state.spatial.self.ackSeq,0);
  f.advance(50);assert.equal((await f.ok('/api/lab/input',{token,body:input(1)})).ackSeq,1);
  assert.equal((await f.action(p,{type:'NOTE',target:f.a.state.self.id,text:'test'})).result.lastSequence,1);
});

test('native HTTP: ten independent private streams, takeover, reset and generation fencing',{timeout:15000},async t=>{
  const f=await fixture(t,10,'FULL');const streams=await Promise.all(f.all.map(p=>f.stream(p)));
  const frames=await Promise.all(streams.map(s=>s.next(x=>x.type==='state')));
  const views=frames.map(x=>x.state.state.round);assert.equal(views.filter(v=>v.self.role==='IMPOSTOR').length,2);assert.equal(views.flatMap(v=>v.tasks).length,48);
  const taskLists=frames.map(frame=>frame.state.state.round.tasks);
  for(const [i,frame] of frames.entries()){
    const round=frame.state.state.round,selfId=f.all[i].state.self.id;
    assert.equal(round.self.id,selfId);
    assert.ok(frame.state.state.spatial.others.every(p=>!Object.hasOwn(p,'role')));
    assert.ok(f.all.every(p=>!JSON.stringify(frame).includes(p.token)));
    assert.equal(taskLists[i].length,round.self.role==='SOLDIER'?6:0);
    assert.ok(taskLists[i].every(task=>JSON.stringify(Object.keys(task).sort())===JSON.stringify(['completed','id','type'])));
    for(let j=0;j<taskLists.length;j++)if(i!==j)for(const task of taskLists[j])assert.ok(!taskLists[i].some(own=>own.id===task.id),'another seat task leaked into private task list');
  }
  const replacement=await f.stream(f.all[1]);assert.equal((await streams[1].next(x=>x.type==='error')).code,'TRANSPORT_REPLACED');
  assert.equal((await replacement.next()).state.state.round.self.id,f.all[1].state.self.id);
  const g=f.start.generation;await f.ok('/api/lab/command',{token:f.a.token,body:{type:'LAB_RESET',generation:g}});
  await Promise.all(streams.filter((_,i)=>i!==1).concat(replacement).map(async s=>assert.equal((await s.next(x=>x.type==='error')).code,'LAB_GENERATION')));
  for(const p of f.all)await f.ok('/api/command',{token:p.token,body:{type:'READY',value:true}});
  const next=await f.ok('/api/lab/command',{token:f.a.token,body:{type:'LAB_START',generation:g+1}});assert.ok(next.generation>g);
  const stale=await f.request('/api/lab/input',{token:f.all[1].token,body:{generation:g,seq:0,x:1,z:0,yaw:0}});assert.equal(stale.status,409);assert.equal(stale.data.error,'LAB_GENERATION');
  assert.equal((await f.state(f.all[1])).state.spatial.self.ackSeq,-1);
});

async function solve(f,p,task){
  let {body,result}=await f.action(p,{type:'BEGIN_TASK',taskId:task.id});
  let s=result.ack;
  const repeated=await f.ok('/api/lab/command',{token:p.token,body});assert.deepEqual(repeated.ack,s);
  const act=async(action,at=f.now()+100)=>{f.advance(at-f.now());s=(await f.action(p,{type:'STEP_TASK',sessionId:s.sessionId,seq:s.seq+1,action})).result.ack;};
  if(task.type==='WIRE')for(let i=0;i<3;i++)await act({type:'CONNECT',left:i,right:s.challenge.right.indexOf(s.challenge.left[i])});
  else if(task.type==='PASSWORD'){
    const middle=s.challenge.clues[0].match(/^中间位是 ([0-9])$/)?.[1],ascending=s.challenge.clues[1]==='首位小于末位';
    const outer=s.challenge.digits.filter(d=>d!==middle).sort((a,b)=>Number(a)-Number(b));
    const answer=ascending?[outer[0],middle,outer[1]]:[outer[1],middle,outer[0]];
    for(const digit of answer)await act({type:'DIGIT',index:s.challenge.digits.indexOf(digit)});
    await act({type:'CONFIRM'});
  }
  else if(task.type==='PIPE'){const solution=[12,0,0,3,10,12,0,0,3];for(let i=0;i<9&&!s.done;i++)for(let n=0;n<4&&!s.done&&s.challenge.grid[i]!==solution[i];n++)await act({type:'ROTATE',index:i});}
  else if(task.type==='BUG_SEARCH'){for(const object of [...s.challenge.objects]){await act({type:'SEARCH',object});if(s.done)break;}}
  else if(task.type==='MOTOR'){for(let i=0;i<3;i++){const c=s.challenge,r=c.rings[i],min=f.now()+100,phase=((r.direction*(r.target-r.offset))%1+1)%1;let at=c.start+phase*r.periodMs;if(at<min)at+=Math.ceil((min-at)/r.periodMs)*r.periodMs;await act({type:'STOP',ring:i},Math.ceil(at));}}
  else if(task.type==='ARCHIVE')for(let i=0;i<4;i++)await act({type:'SLIDE',index:i,value:50});
  else assert.fail('unhandled task: '+task.type);
  assert.equal(s.done,true,task.type);
}

test('native HTTP: six ordinary tasks settle a FULL match, with exact retries and private resume',{timeout:15000},async t=>{
  const f=await fixture(t,2,'FULL'),p=f.all[1],initial=await f.state(p),tasks=initial.state.round.tasks;
  assert.equal(tasks.length,6);assert.equal((await f.state(f.a)).state.round.tasks.length,0);
  const first=await f.action(p,{type:'BEGIN_TASK',taskId:tasks[0].id});
  f.advance(6000);const resume=await f.state(p);assert.equal(resume.state.round.activeTask.sessionId,first.result.ack.sessionId);
  assert.ok(!JSON.stringify(await f.state(f.a)).includes(first.result.ack.sessionId));
  await f.action(p,{type:'CANCEL_TASK',sessionId:first.result.ack.sessionId});
  for(const [i,task] of tasks.entries()){
    await solve(f,p,task);const view=await f.state(p);
    assert.deepEqual(view.state.round.progress,{completed:i+1,total:6});assert.equal(view.state.round.phase,i===5?'ENDED':'ACTION');
  }
  assert.equal((await f.state(f.a)).state.round.outcome.reason,'SOLDIER_TASKS');
});

test('native HTTP: formal release, forwarded lab access, foreign origin and expired token remain denied',{timeout:10000},async t=>{
  const f=await fixture(t),p=f.all[1];
  assert.equal((await f.request('/api/command',{token:f.a.token,body:{type:'START'}})).data.error,'REPLICA_NOT_VERIFIED');
  assert.equal((await f.request('/api/lab/state',{token:p.token,headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);
  assert.equal((await f.request('/api/lab/state',{token:p.token,headers:{Origin:'https://example.invalid'}})).status,403);
  await f.ok('/api/command',{token:p.token,body:{type:'LEAVE'}});
  const denied=await f.request('/api/lab/state',{token:p.token});assert.equal(denied.status,401);assert.equal(denied.data.error,'SESSION_EXPIRED');
});

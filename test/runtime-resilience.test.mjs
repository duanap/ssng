import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';

// A controllable match double deliberately isolates room publication and HTTP
// media failure handling. Gameplay rules are tested in command-fences.test.mjs.
function matchDouble(roster,{badView=null,throws=false}={}){
 const notes=new Map();
 return {
  tick(){},setConnected(){},
  view(id){
   if(id===badView&&throws)throw Error('TEST_VIEW_FAILED');
   return {round:{phase:'ACTION',self:{id:id===badView?'wrong-seat':id},notes:notes.get(id)??[]},spatial:{self:{id,ackSeq:-1}}};
  },
  command(id,message){notes.set(id,[...(notes.get(id)??[]),message.text]);return {ack:{accepted:true}};},
  mediaPolicy(){return {epoch:1,members:roster.map(p=>({id:p.id,connected:true,publish:true,subscribe:[]}))};}
 };
}
function roster(rooms){
 const a=rooms.create('Host'),b=rooms.join(a.state.code,'Guest');
 const ready=()=>{for(const p of [a,b])rooms.command(p.token,{type:'READY',value:true});};ready();
 return {a,b,ready,start:generation=>rooms.labCommand(a.token,{type:'LAB_START',generation})};
}
async function http(t,{voiceHub=null,rooms=new Rooms({labFactory:r=>matchDouble(r)})}={}){
 const server=createApp({rooms,voiceHub});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const controllers=[];t.after(async()=>{for(const c of controllers)c.abort();await new Promise(r=>server.close(r));});
 const base='http://127.0.0.1:'+server.address().port;
 async function request(path,{body,token}={}){
  const res=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(4000)});
  return {status:res.status,data:await res.json()};
 }
 async function stream(token){
  const c=new AbortController();controllers.push(c);const res=await fetch(base+'/api/stream',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.any([c.signal,AbortSignal.timeout(5000)])});assert.equal(res.status,200);
  const reader=res.body.getReader(),decoder=new TextDecoder();let buffer='',pending=[];
  return {async next(predicate){for(;;){const i=pending.findIndex(predicate);if(i>=0)return pending.splice(0,i+1).at(-1);const r=await reader.read();assert.equal(r.done,false);buffer+=decoder.decode(r.value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();pending.push(...lines.filter(Boolean).map(x=>JSON.parse(x)));}}};
 }
 return {rooms,server,request,stream,...roster(rooms)};
}
test('atomic start rejects a wrong-seat projection or thrown view before publishing any generation',()=>{
 let mode='wrong';const rooms=new Rooms({labFactory:r=>matchDouble(r,{badView:mode==='good'?null:r[1].id,throws:mode==='throw'})});
 const f=roster(rooms),before=rooms.state(f.a.token);
 assert.throws(()=>f.start(0),/INVALID_LAB_MATCH/);assert.deepEqual(rooms.state(f.a.token),before);
 mode='throw';assert.throws(()=>f.start(0),/TEST_VIEW_FAILED/);assert.deepEqual(rooms.state(f.a.token),before);
 mode='good';const result=f.start(0);assert.equal(result.generation,1);assert.equal(result.revision,1);assert.equal(rooms.labState(f.b.token).state.round.self.id,f.b.state.self.id);
});
test('native HTTP: delayed start cannot reopen the next prepared lobby',async t=>{
 const f=await http(t),token=f.a.token,cmd=body=>f.request('/api/lab/command',{token,body});
 assert.equal((await cmd({type:'LAB_START'})).data.error,'LAB_GENERATION');
 const first=await cmd({type:'LAB_START',generation:0});assert.equal(first.status,200);assert.equal(first.data.generation,1);
 assert.equal((await cmd({type:'LAB_RESET',generation:1})).data.generation,2);f.ready();
 assert.equal((await cmd({type:'LAB_START',generation:0})).data.error,'LAB_GENERATION');
 assert.equal(f.rooms.state(token).lab.active,false);assert.equal((await cmd({type:'LAB_START',generation:2})).data.generation,3);
});
test('native HTTP: voice policy failure revokes capability, not the game or lobby stream',async t=>{
 let fail=false,closes=0;const voiceHub={sync(){if(fail)throw Error('TEST_MEDIA_FAILURE');},close(){closes++;},async request(){return {ok:true};}};
 const f=await http(t,{voiceHub}),start=f.start(0),token=f.b.token,stream=await f.stream(token);
 const before=(await stream.next(x=>x.type==='state')).state;assert.equal(before.lab.voice,true);
 fail=true;
 const action=await f.request('/api/lab/command',{token,body:{type:'LAB_ACTION',generation:start.generation,seq:1,message:{type:'NOTE',text:'still playing'}}});
 assert.equal(action.status,200);assert.equal(action.data.lastSequence,1);assert.deepEqual(action.data.state.round.notes,['still playing']);
 const after=(await stream.next(x=>x.type==='state'&&!x.state.lab.voice)).state;assert.ok(after.version>before.version);assert.equal(after.lab.generation,start.generation);assert.equal(after.lab.active,true);
 assert.equal(closes,1);assert.equal((await f.request('/api/lab/voice',{token,body:{type:'JOIN'}})).status,404);
 assert.equal((await f.request('/api/health')).status,200);assert.equal((await f.request('/api/lab/state',{token})).data.generation,start.generation);assert.equal(f.server.disableVoice(),false);
});
test('native HTTP: outstanding media reply is rejected after explicit worker failure revocation',async t=>{
 let release,entered;const waiting=new Promise(r=>entered=r),voiceHub={closed:false,sync(){},close(){this.closed=true;},request(){entered();return new Promise(r=>release=r);}};
 const f=await http(t,{voiceHub}),start=f.start(0),token=f.b.token;
 const pending=f.request('/api/lab/voice',{token,body:{type:'JOIN',generation:start.generation,epoch:1}});await waiting;
 assert.equal(f.server.disableVoice(),true);release({secret:'obsolete'});
 const reply=await pending;assert.equal(reply.status,409);assert.deepEqual(reply.data,{error:'VOICE_UNAVAILABLE'});
 assert.equal((await f.request('/api/state',{token})).data.lab.voice,false);assert.equal((await f.request('/api/lab/state',{token})).data.generation,start.generation);
 assert.equal((await f.request('/api/health')).status,200);
});
test('runtime capability transitions version lobby exactly once; already closed media starts disabled',async t=>{
 const rooms=new Rooms({labFactory:r=>matchDouble(r)}),f=roster(rooms),token=f.a.token;
 const before=rooms.state(token).version;rooms.setSocketEnabled(true);assert.equal(rooms.state(token).version,before+1);rooms.setSocketEnabled(true);assert.equal(rooms.state(token).version,before+1);
 rooms.setSocketEnabled(false);assert.equal(rooms.state(token).version,before+2);
 const observer=()=>{};rooms.setMediaObserver(observer);assert.equal(rooms.state(token).version,before+3);rooms.setMediaObserver(observer);assert.equal(rooms.state(token).version,before+3);rooms.setMediaObserver(null);assert.equal(rooms.state(token).version,before+4);
 const dead={closed:true,sync(){},close(){}};const h=await http(t,{voiceHub:dead});assert.equal(h.rooms.state(h.a.token).lab.voice,false);assert.equal((await h.request('/api/health')).status,200);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {createApp} from '../src/server.mjs';

for(const mode of ['OPEN','HIDDEN'])test('native HTTP: '+mode+' exile disclosure and immutable mode',{timeout:10000},async t=>{
 let now=0;
 const rooms=new Rooms({now:()=>now,offlineMs:60000,graceMs:90000,labFactory:(r,at,o)=>createFixtureMatch(r,at,{...o,random:()=>0})});
 const server=createApp({rooms,now:()=>now});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 async function request(path,body,token,status=200){
  const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(3000)});
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data;
 }
 const a=await request('/api/create',{name:'Host'},undefined,201),all=[a];
 for(let i=1;i<4;i++)all.push(await request('/api/join',{name:'P'+i,code:a.state.code},undefined,201));
 for(const p of all)await request('/api/command',{type:'READY',value:true},p.token);
 assert.equal((await request('/api/lab/command',{type:'LAB_START',generation:0,exileMode:'INVALID'},a.token,400)).error,'INVALID_EXILE_MODE');
 const start=await request('/api/lab/command',{type:'LAB_START',generation:0,suite:'FULL',exileMode:mode},a.token);
 assert.equal(start.exileMode,mode);
 assert.equal((await request('/api/lab/command',{type:'LAB_START',generation:0,exileMode:mode==='OPEN'?'HIDDEN':'OPEN'},a.token,409)).error,'LAB_IN_PROGRESS');
 const seq=new Map(all.map(p=>[p.token,0]));
 const act=async(p,message)=>request('/api/lab/command',{type:'LAB_ACTION',generation:start.generation,seq:seq.set(p.token,seq.get(p.token)+1).get(p.token),message},p.token);
 await act(all[1],{type:'MEET',kind:'HALL'});
 now=12000;rooms.tickLabs();
 for(const p of all){const v=await request('/api/lab/state',undefined,p.token);await act(p,{type:'VOTE',target:p===a?null:a.state.self.id,voteDeadline:v.state.round.meeting.deadline});}
 for(const p of all){
  const f=await request('/api/lab/state',undefined,p.token);
  assert.equal(f.exileMode,mode);
  assert.deepEqual(f.state.round.lastExile,{id:a.state.self.id,...(mode==='OPEN'?{role:'IMPOSTOR'}:{})});
  assert.equal(f.state.round.outcome.reason,'ALL_IMPOSTORS_OUT');
  assert.ok(f.state.spatial.others.every(q=>!Object.hasOwn(q,'role')));
 }
 const page=await fetch(base+'/lab');assert.equal(page.status,200);assert.match(await page.text(),/id="exile-mode"/);
 assert.equal((await fetch(base+'/exile-mode.js')).status,200);
 assert.equal((await fetch(base+'/exile-mode.js',{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);
 await request('/api/lab/command',{type:'LAB_RESET',generation:start.generation},a.token);
 assert.equal((await request('/api/state',undefined,a.token)).lab.exileMode,null);
 assert.equal((await request('/api/command',{type:'START'},a.token,409)).error,'REPLICA_NOT_VERIFIED');
});

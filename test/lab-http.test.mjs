import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
test('loopback HTTP lab: opt-in, three independent clients, fixture state, normal START denied',async t=>{
  const rooms=new Rooms({labFactory:(r,now)=>createFixtureMatch(r,now,{random:()=>0})});
  const server=createApp({rooms});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port;
  const post=async(path,body,token,extra={})=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(body)});
  const host=await (await post('/api/create',{name:'Host'})).json();
  const other=await Promise.all(['B','C'].map(name=>post('/api/join',{name,code:host.state.code}).then(r=>r.json())));
  const clients=[host,...other];
  for(const p of clients)assert.equal((await post('/api/command',{type:'READY',value:true},p.token)).status,200);
  assert.equal((await post('/api/command',{type:'START'},host.token)).status,409);
  assert.equal((await post('/api/lab/command',{type:'LAB_START'},host.token,{'X-Forwarded-For':'192.0.2.1'})).status,404);
  const started=await (await post('/api/lab/command',{type:'LAB_START'},host.token)).json();
  assert.equal(started.state.round.self.role,'IMPOSTOR');
  const get=async p=>fetch(url+'/api/lab/state',{headers:{Authorization:'Bearer '+p.token}}).then(r=>r.json());
  for(const p of clients){const result=await get(p);assert.equal(result.state.round.self.id,p.state.self.id);assert.equal(result.generation,started.generation);}
  const moved=await (await post('/api/lab/command',{type:'LAB_ACTION',generation:started.generation,seq:1,message:{type:'MOVE',seq:1,x:1,z:0,yaw:0}},other[0].token)).json();
  assert.equal(moved.lastSequence,1);assert.equal((await get(other[0])).lastSequence,1);
  assert.equal((await post('/api/lab/command',{type:'LAB_RESET',generation:started.generation},host.token)).status,200);
});
test('default server does not expose lab endpoints',async t=>{
  const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/api/lab/state')).status,404);
});

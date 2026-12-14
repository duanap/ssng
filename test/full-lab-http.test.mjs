import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
test('HTTP full profile routes, private tasks and disabled asset gate', {timeout:10000}, async t=>{
  const rooms=new Rooms({labFactory:(r,now,options)=>createFixtureMatch(r,now,{...options,random:()=>0})});
  const server=createApp({rooms});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port;
  const post=(path,body,token)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const a=await(await post('/api/create',{name:'A'})).json(),b=await(await post('/api/join',{name:'B',code:a.state.code})).json();
  for(const p of [a,b])assert.equal((await post('/api/command',{type:'READY',value:true},p.token)).status,200);
  const module=await fetch(url+'/task-controls.js');assert.equal(module.status,200);assert.match(await module.text(),/activeChallenge/);
  const page=await fetch(url+'/lab');assert.equal(page.status,200);assert.match(await page.text(),/value="FULL"/);
  assert.equal((await post('/api/lab/command',{type:'LAB_START',generation:0,suite:'BAD'},a.token)).status,400);
  const started=await(await post('/api/lab/command',{type:'LAB_START',generation:0,suite:'FULL'},a.token)).json();
  assert.equal(started.suite,'FULL');assert.equal(started.state.round.tasks.length,0);
  const view=await(await fetch(url+'/api/lab/state',{headers:{Authorization:'Bearer '+b.token}})).json();
  assert.equal(view.state.round.tasks.length,6);assert.equal(view.state.round.progress.total,6);
  assert.equal((await post('/api/command',{type:'START'},a.token)).status,409);
  assert.equal((await post('/api/lab/command',{type:'LAB_RESET',generation:started.generation},a.token)).status,200);
});
test('normal server does not expose the new task controls asset',async t=>{
  const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/task-controls.js')).status,404);
});

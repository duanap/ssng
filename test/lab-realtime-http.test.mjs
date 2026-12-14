import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {StreamParser} from '../public/stream.js';
test('native HTTP: lab page, independent input and authenticated snapshots', {timeout:10000}, async t=>{
  const rooms=new Rooms({labFactory:(r,now)=>createFixtureMatch(r,now,{random:()=>0})});
  const server=createApp({rooms});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const controller=new AbortController();t.after(async()=>{controller.abort();await new Promise(r=>server.close(r));});
  const url='http://127.0.0.1:'+server.address().port;
  const post=(path,body,token)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const page=await fetch(url+'/lab');assert.equal(page.status,200);const html=await page.text();assert.match(html,/工程对局/);assert.match(html,/value="FULL"/);assert.match(html,/mobile-hud-open/);
  for(const [path,marker] of [['/task-controls.js',/activeChallenge/],['/aux-controls.js',/auxiliaryControls/],['/client-hud.css',/sg-joystick/]]){
   const asset=await fetch(url+path);assert.equal(asset.status,200,path);assert.match(await asset.text(),marker);
   assert.equal((await fetch(url+path,{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404,path);
  }
  const a=await(await post('/api/create',{name:'A'})).json(),b=await(await post('/api/join',{code:a.state.code,name:'B'})).json();
  for(const p of [a,b])await post('/api/command',{type:'READY',value:true},p.token);
  assert.equal((await post('/api/lab/command',{type:'LAB_START',generation:0,suite:'BAD'},a.token)).status,400);
  const g=(await(await post('/api/lab/command',{type:'LAB_START',generation:0},a.token)).json()).generation;
  assert.equal((await fetch(url+'/api/lab/stream')).status,401);
  const resp=await fetch(url+'/api/lab/stream',{headers:{Authorization:'Bearer '+b.token},signal:controller.signal});assert.equal(resp.status,200);
  const parser=new StreamParser(),reader=resp.body.getReader();let frame,frames=[];
  async function next(predicate){while(true){const i=frames.findIndex(predicate);if(i>=0)return frames.splice(0,i+1).at(-1);const data=await reader.read();assert.equal(data.done,false);frames.push(...parser.push(data.value));}}
  frame=await next(f=>f.type==='state');assert.equal(frame.state.state.round.self.id,b.state.self.id);
  const input=await post('/api/lab/input',{generation:g,seq:0,x:1,z:0,yaw:0},b.token);assert.equal(input.status,200);assert.equal((await input.json()).ackSeq,0);
  frame=await next(f=>f.type==='state'&&f.state.state.spatial.self.ackSeq===0);assert.equal(frame.state.lastSequence,0);
  assert.equal((await post('/api/lab/command',{type:'LAB_RESET',generation:g},a.token)).status,200);
  frame=await next(f=>f.type==='error');assert.equal(frame.code,'LAB_GENERATION');
});
test('lab assets and input remain inaccessible without explicit opt-in',async t=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const url='http://127.0.0.1:'+server.address().port;
 for(const path of ['/lab','/lab.js','/lab-client.js','/lab.css','/task-controls.js','/aux-controls.js','/client-hud.css','/client-bundle.js','/api/lab/state','/api/lab/stream'])assert.equal((await fetch(url+path)).status,404);
 assert.equal((await fetch(url+'/api/lab/input',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,404);
});

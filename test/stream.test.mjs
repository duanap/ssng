import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../src/server.mjs';
import {StreamParser,chooseState} from '../public/stream.js';
import {Rooms} from '../src/rooms.mjs';
import {RoomStreams} from '../src/room-stream.mjs';
import {EventEmitter} from 'node:events';
const encode=s=>new TextEncoder().encode(s);
test('NDJSON parser handles split multibyte characters and multiple frames',()=>{const p=new StreamParser(),bytes=encode('{"type":"state","name":"\u4f60\u597d"}\n{"type":"heartbeat"}\n');let output=[];for(const byte of bytes)output.push(...p.push(Uint8Array.of(byte)));assert.deepEqual(output,[{type:'state',name:'\u4f60\u597d'},{type:'heartbeat'}]);assert.throws(()=>new StreamParser().push(encode('{"type":"unknown"}\n')),/STREAM_INVALID_FRAME/);assert.throws(()=>new StreamParser().push(encode('x'.repeat(65537))),/STREAM_FRAME_TOO_LARGE/);});
test('state ordering rejects stale version and different room/session',()=>{const a={code:'ABC123',version:2,self:{id:'a'},players:[]};assert.equal(chooseState(null,a),a);assert.equal(chooseState(a,{...a,version:1}),a);assert.equal(chooseState(a,{...a,self:{id:'b'},version:3}),a);assert.equal(chooseState(a,{...a,code:'DEF123',version:3}),a);const b={...a,version:3};assert.equal(chooseState(a,b),b);assert.throws(()=>chooseState(a,{...b,version:NaN}),/STREAM_INVALID_STATE/);});
class FakeResponse extends EventEmitter{destroyed=false;writableEnded=false;frames=[];blocked=false;writeHead(){}flushHeaders(){}write(line){this.frames.push(JSON.parse(line));return !this.blocked;}destroy(){this.destroyed=true;this.emit('close');}end(line){if(line)this.frames.push(JSON.parse(line));this.writableEnded=true;this.emit('close');}}
test('stream replaces stale connection and drops backpressure without leaking session',()=>{let now=0;const rooms=new Rooms({now:()=>now}),hub=new RoomStreams(rooms,{now:()=>now});const a=rooms.create('A');const first=new FakeResponse();hub.open(a.token,first);const second=new FakeResponse();hub.open(a.token,second);assert.equal(first.writableEnded,true);assert.deepEqual(first.frames.at(-1),{type:'error',code:'TRANSPORT_REPLACED'});assert.equal(hub.size,1);assert.ok(!JSON.stringify(second.frames).includes(a.token));now=2000;hub.refresh();assert.equal(second.frames.at(-1).type,'heartbeat');second.blocked=true;rooms.command(a.token,{type:'READY',value:true});hub.refresh();assert.equal(second.destroyed,true);assert.equal(hub.size,0);});
test('actual HTTP stream pushes join, readiness, private preferences and leave',async t=>{
  const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const controllers=[];
  t.after(async()=>{for(const c of controllers)c.abort();await new Promise(r=>server.close(r));});
  const post=async(path,body,token)=>fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  async function open(token){const controller=new AbortController();controllers.push(controller);const res=await fetch(base+'/api/stream',{headers:{Authorization:'Bearer '+token},signal:controller.signal});assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/application\/x-ndjson/);const parser=new StreamParser(),reader=res.body.getReader(),frames=[];return {controller,async next(predicate){while(true){const index=frames.findIndex(predicate);if(index>=0)return frames.splice(0,index+1).at(-1);const result=await reader.read();assert.equal(result.done,false);frames.push(...parser.push(result.value));}}};}
  assert.equal((await fetch(base+'/api/stream')).status,401);
  const a=await (await post('create',{name:'Host'})).json(),sa=await open(a.token);assert.equal((await sa.next(f=>f.type==='state')).state.players.length,1);
  const b=await (await post('join',{name:'Guest',code:a.state.code})).json(),sb=await open(b.token);assert.equal((await sa.next(f=>f.type==='state')).state.players.length,2);await sb.next(f=>f.type==='state');
  await post('command',{type:'PREFERENCE',value:'IMPOSTOR'},b.token);const av=(await sa.next(f=>f.type==='state')).state,bv=(await sb.next(f=>f.type==='state')).state;assert.equal(av.self.preference,'ANY');assert.equal(bv.self.preference,'IMPOSTOR');assert.ok(!JSON.stringify(av).includes('IMPOSTOR'));assert.ok(!JSON.stringify(bv).includes(a.token));
  await post('command',{type:'READY',value:true},b.token);assert.equal((await sa.next(f=>f.type==='state')).state.players[1].ready,true);await sb.next(f=>f.type==='state');
  assert.equal((await post('command',{type:'START'},a.token)).status,409);
  await post('command',{type:'LEAVE'},b.token);assert.equal((await sa.next(f=>f.type==='state')).state.players.length,1);assert.equal((await sb.next(f=>f.type==='error')).code,'SESSION_EXPIRED');
},{timeout:10000});
test('room streams isolate rooms and restore the same seat after offline',()=>{
  let now=0;const rooms=new Rooms({now:()=>now}),hub=new RoomStreams(rooms,{now:()=>now});
  const a=rooms.create('A'),b=rooms.join(a.state.code,'B'),c=rooms.create('Other');
  const sa=new FakeResponse(),sb=new FakeResponse(),sc=new FakeResponse();hub.open(a.token,sa);hub.open(b.token,sb);hub.open(c.token,sc);
  rooms.command(b.token,{type:'READY',value:true});hub.refresh();
  assert.equal(sa.frames.at(-1).state.players[1].ready,true);assert.equal(sc.frames.length,1);
  sb.destroy();now=5000;hub.refresh();assert.equal(sa.frames.at(-1).state.players[1].connected,false);
  const restored=new FakeResponse();hub.open(b.token,restored);hub.refresh();
  assert.equal(restored.frames[0].state.self.id,b.state.self.id);assert.equal(restored.frames[0].state.players[1].ready,true);assert.equal(sa.frames.at(-1).state.players[1].connected,true);
  assert.ok(sc.frames.every(f=>f.type!=='state'||f.state.code===c.state.code));hub.closeAll();assert.equal(hub.size,0);
});

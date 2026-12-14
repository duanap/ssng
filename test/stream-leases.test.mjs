import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {Rooms} from '../src/rooms.mjs';
import {LabStreams} from '../src/lab-stream.mjs';
import {SocketSessions} from '../src/socket-sessions.mjs';

function fixture({idleMs=1500}={}){
 let now=0;const matches=[];
 const rooms=new Rooms({now:()=>now,offlineMs:100,hostTransferMs:200,graceMs:1000,idleMs,labFactory:roster=>{
  const m={syncs:0,views:0,fault:false,connected:new Set(roster.map(p=>p.id)),tick(){},setConnected(ids){this.syncs++;this.connected=new Set(ids);},view(id){this.views++;if(this.fault)throw Error('projection failed');return {round:{self:{id}},spatial:{self:{id,ackSeq:-1}}};},mediaPolicy(){return {epoch:1,members:roster.map(p=>({id:p.id,connected:this.connected.has(p.id),publish:false,subscribe:[]}))};},command(){return {ack:null};}};
  matches.push(m);return m;
 }});
 function make(){
  const a=rooms.create('A'),b=rooms.join(a.state.code,'B');
  const start=()=>{for(const p of [a,b])rooms.command(p.token,{type:'READY',value:true});return rooms.labCommand(a.token,{type:'LAB_START',generation:rooms.state(a.token).lab.generation}).generation;};
  const g=start();return {a,b,g,m:matches.at(-1),start};
 }
 return {rooms,make,advance:ms=>now+=ms,now:()=>now};
}
const denied=code=>e=>e.code===code;
const frame=(f,r,p=r.a,g=r.g)=>f.rooms.labFrame(p.token,g);
test('expired stream seat cannot revive at grace boundary before global sweep',()=>{
 const f=fixture(),r=f.make();
 f.advance(999);frame(f,r,r.b);f.advance(1);
 const before=r.m.views;
 assert.throws(()=>frame(f,r),denied('SESSION_EXPIRED'));
 assert.equal(r.m.views,before);
 assert.equal(f.rooms.metrics().sessions,1);
 assert.deepEqual(f.rooms.state(r.b.token).lab.lastEnd,{generation:r.g,reason:'PLAYER_EXPIRED'});
});
test('active seat cannot receive another frame when a teammate expires',()=>{
 const f=fixture(),r=f.make();
 f.advance(999);frame(f,r);f.advance(1);
 assert.throws(()=>frame(f,r),denied('LAB_GENERATION'));
 assert.throws(()=>f.rooms.state(r.b.token),denied('SESSION_EXPIRED'));
 assert.equal(f.rooms.state(r.a.token).lab.active,false);
});
test('idle deadline is checked even if grace has not elapsed',()=>{
 const f=fixture({idleMs:500}),r=f.make();f.advance(500);
 assert.throws(()=>frame(f,r),denied('SESSION_EXPIRED'));
 assert.deepEqual(f.rooms.metrics(),{rooms:0,sessions:0});
});
test('old generation stream does not renew a live seat in new generation',()=>{
 const f=fixture(),r=f.make();
 f.rooms.labCommand(r.a.token,{type:'LAB_RESET',generation:r.g});const next=r.start();
 f.advance(999);frame(f,r,r.b,next);
 assert.throws(()=>frame(f,r,r.a,r.g),denied('LAB_GENERATION'));
 f.advance(1);
 assert.throws(()=>frame(f,r,r.a,next),denied('SESSION_EXPIRED'));
});
test('healthy high-frequency frames keep seats alive without repeated connection sync',()=>{
 const f=fixture(),r=f.make();r.m.syncs=0;
 for(let i=0;i<40;i++){f.advance(50);frame(f,r);frame(f,r,r.b);}
 assert.equal(r.m.syncs,0);assert.equal(f.rooms.metrics().sessions,2);
 f.advance(100);frame(f,r);
 assert.ok(r.m.connected.has(r.a.state.self.id));assert.ok(!r.m.connected.has(r.b.state.self.id));
 frame(f,r,r.b);assert.ok(r.m.connected.has(r.b.state.self.id));
});
class Response{
 frames=[];destroyed=false;writableEnded=false;
 once(n,f){this.closed=f;}writeHead(){}flushHeaders(){}
 write(line){this.frames.push(JSON.parse(line));return true;}
 end(line){if(line)this.frames.push(JSON.parse(line));this.writableEnded=true;this.closed?.();}
 destroy(){this.destroyed=true;this.closed?.();}
}
class Socket{
 connected=true;conn={transport:{writable:true}};handlers=new Map();frames=[];
 constructor(p,g){this.handshake={auth:{token:p.token,generation:g}};this.volatile={emit:(n,v)=>this.emit(n,v)};}
 on(n,f){this.handlers.set(n,f);}emit(n,v){this.frames.push([n,v]);}
 disconnect(){this.connected=false;this.handlers.get('disconnect')?.();}
}
test('NDJSON and socket close expired leases; another active room stays online',()=>{
 const f=fixture(),bad=f.make(),good=f.make(),streams=new LabStreams(f.rooms),sockets=new SocketSessions(f.rooms,{now:f.now});
 const expired=new Response(),live=new Response(),socket=new Socket(bad.b,bad.g);
 streams.open(bad.a.token,expired);streams.open(good.a.token,live);assert.ok(sockets.open(socket));
 f.advance(999);frame(f,good);frame(f,good,good.b);
 f.advance(1);streams.refresh();sockets.refresh();
 assert.deepEqual(expired.frames.at(-1),{type:'error',code:'SESSION_EXPIRED'});
 assert.deepEqual(socket.frames.at(-1),['lab:error',{code:'SESSION_EXPIRED'}]);
 assert.equal(streams.size,1);assert.equal(sockets.size,0);assert.equal(live.frames.at(-1).state.generation,good.g);
 streams.closeAll();sockets.close();
});
test('projection fault during stream refresh revokes media policy immediately',()=>{
 const f=fixture(),a=f.make(),b=f.make();let policies;
 f.rooms.setMediaObserver(p=>{policies=p;});assert.equal(policies.length,2);
 a.m.fault=true;
 assert.throws(()=>frame(f,a),e=>e.code==='LAB_RUNTIME_FAILURE'&&e.status===503);
 assert.deepEqual(policies.map(p=>p.room),[b.a.state.code]);
 assert.equal(f.rooms.state(a.a.token).lab.lastEnd.reason,'RUNTIME_FAILURE');
});

test('native TCP: expired NDJSON lease ends with an error and never sends another projection',{timeout:8000},async t=>{
 const f=fixture(),bad=f.make(),good=f.make(),hub=new LabStreams(f.rooms);
 // Exercise the actual stream adapter over Node HTTP; the match and clock
 // remain deterministic fixtures. This is not the full createApp integration.
 const server=createServer((req,res)=>{
  try{hub.open(req.headers.authorization?.slice(7),res);}
  catch(e){res.writeHead(e.status??500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.code??'INTERNAL_ERROR'}));}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 t.after(()=>{hub.closeAll();server.closeAllConnections();return new Promise(r=>server.close(r));});
 const base='http://127.0.0.1:'+server.address().port;
 const open=p=>fetch(base,{headers:{Authorization:'Bearer '+p.token},signal:AbortSignal.timeout(5000)});
 const a=await open(bad.a),b=await open(bad.b),c=await open(good.a);
 for(const response of [a,b,c]){assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/x-ndjson/);}
 f.advance(999);frame(f,bad,bad.b);frame(f,good);frame(f,good,good.b);
 f.advance(1);hub.refresh();
 assert.equal(hub.size,1);
 hub.closeAll();
 const parse=async response=>(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
 const [af,bf,cf]=await Promise.all([a,b,c].map(parse));
 assert.deepEqual(af.map(x=>x.type),['state','error']);
 assert.equal(af.at(-1).code,'SESSION_EXPIRED');
 assert.deepEqual(bf.map(x=>x.type),['state','error']);
 assert.equal(bf.at(-1).code,'LAB_GENERATION');
 assert.deepEqual(cf.map(x=>x.type),['state','state']);
 assert.equal(cf.at(-1).state.state.round.self.id,good.a.state.self.id);
 assert.equal(f.rooms.metrics().sessions,3);
});

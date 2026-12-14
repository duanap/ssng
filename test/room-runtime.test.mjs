import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createApp} from '../src/server.mjs';
import {monotonicNow} from '../src/clock.mjs';
import {lastLabEndMessage} from '../public/lab-summary.js';

// Deliberate fault injection against the real Rooms and HTTP adapters. No
// game-rule claims are made by this match double.
function fixture(){
 let now=0;const matches=[];
 const rooms=new Rooms({now:()=>now,offlineMs:100,hostTransferMs:200,graceMs:1000,idleMs:1500,labFactory:(roster,at,options)=>{
  const m={options,fault:null,tick(){if(this.fault==='tick')throw Error('TEST_TICK');},setConnected(){if(this.fault==='connect')throw Error('TEST_CONNECTION');},view(id){if(this.fault==='view')throw Error('TEST_VIEW');return {round:{self:{id:this.fault==='wrong'?'wrong-seat':id}},spatial:{self:{id,ackSeq:-1}}};},command(){return {ack:null};}};matches.push(m);return m;
 }});
 const make=(n=3)=>{const a=rooms.create('Host'),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,'P'+i))];const ready=()=>all.forEach(p=>rooms.command(p.token,{type:'READY',value:true}));ready();return {a,all,ready,start:(options={})=>rooms.labCommand(a.token,{type:'LAB_START',generation:rooms.state(a.token).lab.generation,...options}),lobby:()=>rooms.state(a.token)};};
 return {rooms,matches,make,advance:ms=>{now+=ms;},now:()=>now};
}
function verifyEnded(f,room,generation,reason){const state=room.lobby();assert.deepEqual(state.lab.lastEnd,{generation,reason});assert.equal(state.lab.active,false);assert.equal(state.lab.spyMode,null);assert.ok(state.players.every(p=>!p.ready));assert.ok(lastLabEndMessage(state.lab));}
test('monotonic process clock does not read the adjustable Date.now wall clock',()=>{
 const original=Date.now,before=monotonicNow();try{Date.now=()=>1;assert.ok(monotonicNow()>=before);Date.now=()=>Number.MAX_SAFE_INTEGER;const after=monotonicNow();assert.ok(after>=before&&after-before<1000);}finally{Date.now=original;}
});
test('spy option is validated and carried into the factory; legacy defaults stay unchanged',()=>{
 const f=fixture(),a=f.make(2);assert.throws(()=>a.start({spyMode:true}),/LAB_SPY_MIN_PLAYERS/);assert.throws(()=>a.start({spyMode:'true'}),/INVALID_SPY_MODE/);assert.equal(f.matches.length,0);const v=a.start();assert.equal(v.spyMode,false);assert.equal(f.matches[0].options.spyMode,false);const b=f.make();const w=b.start({suite:'FULL',spyMode:true});assert.equal(w.spyMode,true);assert.equal(b.lobby().lab.spyMode,true);assert.equal(f.matches[1].options.spyMode,true);const c=f.make();assert.equal(c.start({suite:'EXTENDED'}).spyMode,true);const d=f.make();assert.equal(d.start({suite:'EXTENDED',spyMode:false}).spyMode,false);
});
test('host reset, leave and reconnect expiry expose only neutral end reason; new start clears it',()=>{
 const f=fixture(),a=f.make();let v=a.start();f.rooms.labCommand(a.a.token,{type:'LAB_RESET',generation:v.generation});verifyEnded(f,a,v.generation,'HOST_RESET');a.ready();v=a.start();assert.equal(a.lobby().lab.lastEnd,null);f.rooms.command(a.all[1].token,{type:'LEAVE'});verifyEnded(f,a,v.generation,'PLAYER_LEFT');const b=f.make(2);const s=b.start();f.advance(500);b.lobby();f.advance(501);f.rooms.sweep();verifyEnded(f,b,s.generation,'PLAYER_EXPIRED');
});
test('runtime failure in a connection update or periodic tick aborts only the affected room',()=>{
 const f=fixture(),a=f.make(),b=f.make();const av=a.start(),bv=b.start();f.matches[0].fault='connect';f.rooms.sweep();verifyEnded(f,a,av.generation,'RUNTIME_FAILURE');assert.equal(b.lobby().lab.active,true);f.matches[1].fault='tick';f.rooms.tickLabs();verifyEnded(f,b,bv.generation,'RUNTIME_FAILURE');
});
test('wrong-seat or thrown projections never escape through state, frame or input acknowledgements',()=>{
 for(const [fault,access] of [['wrong',(f,p,g)=>f.rooms.labState(p.token)],['view',(f,p,g)=>f.rooms.labFrame(p.token,g)],['wrong',(f,p,g)=>f.rooms.labInput(p.token,{generation:g,seq:0,x:0,z:0,yaw:0})]]){
  const f=fixture(),a=f.make(),b=f.make(),v=a.start();b.start();f.matches[0].fault=fault;assert.throws(()=>access(f,a.a,v.generation),e=>e.code==='LAB_RUNTIME_FAILURE'&&e.status===503);verifyEnded(f,a,v.generation,'RUNTIME_FAILURE');assert.equal(b.lobby().lab.active,true);
 }
});
test('native HTTP: wrong-seat projection returns 503 without leaking data, other room continues',async t=>{
 const f=fixture(),a=f.make(),b=f.make();const v=a.start({spyMode:true}),w=b.start();const server=createApp({rooms:f.rooms,now:f.now});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const base='http://127.0.0.1:'+server.address().port;
 const get=async(path,p)=>{const r=await fetch(base+path,{headers:{Authorization:'Bearer '+p.token},signal:AbortSignal.timeout(3000)});return {status:r.status,data:await r.json()};};
 assert.equal((await get('/api/lab/state',a.a)).data.spyMode,true);f.matches[0].fault='wrong';assert.deepEqual(await get('/api/lab/state',a.a),{status:503,data:{error:'LAB_RUNTIME_FAILURE'}});const l=await get('/api/state',a.a);assert.deepEqual(l.data.lab.lastEnd,{generation:v.generation,reason:'RUNTIME_FAILURE'});assert.equal((await get('/api/lab/state',b.a)).data.generation,w.generation);assert.equal((await get('/api/health',b.a)).status,200);const asset=await fetch(base+'/lab-summary.js');assert.equal(asset.status,200);assert.match(await asset.text(),/lastLabEndMessage/);
});
test('summary only recognizes current neutral termination and refuses unknown reasons',()=>{
 const l={active:false,generation:3,lastEnd:{generation:2,reason:'PLAYER_LEFT'}};assert.ok(lastLabEndMessage(l));for(const v of [null,{...l,active:true},{...l,generation:4},{...l,lastEnd:{generation:2,reason:'__proto__'}},{...l,lastEnd:null}])assert.equal(lastLabEndMessage(v),'');
});

test('host transfer and grace expiry occur at exact monotonic lease boundaries',()=>{
 const f=fixture(),a=f.make(2),hostId=a.a.state.self.id,guestId=a.all[1].state.self.id;
 f.advance(99);assert.equal(f.rooms.state(a.all[1].token).host,hostId);
 f.advance(1);assert.equal(f.rooms.state(a.all[1].token).host,hostId);
 f.advance(99);assert.equal(f.rooms.state(a.all[1].token).host,hostId);
 f.advance(1);assert.equal(f.rooms.state(a.all[1].token).host,guestId);
 f.advance(799);assert.deepEqual(f.rooms.metrics(),{rooms:1,sessions:2});
 f.advance(1);f.rooms.sweep();assert.deepEqual(f.rooms.metrics(),{rooms:1,sessions:1});
 f.advance(200);assert.throws(()=>f.rooms.state(a.all[1].token),e=>e.code==='SESSION_EXPIRED'&&e.status===401);
 assert.deepEqual(f.rooms.metrics(),{rooms:0,sessions:0});
});
test('idle room expiry is enforced at the exact idle deadline even before grace expiry',()=>{
 let now=0;const rooms=new Rooms({now:()=>now,offlineMs:500,hostTransferMs:1000,graceMs:5000,idleMs:1500});
 const a=rooms.create('Host');now=1499;assert.equal(rooms.state(a.token).self.id,a.state.self.id);
 now=2998;assert.deepEqual(rooms.metrics(),{rooms:1,sessions:1});
 now=2999;assert.throws(()=>rooms.state(a.token),e=>e.code==='SESSION_EXPIRED'&&e.status===401);
 assert.deepEqual(rooms.metrics(),{rooms:0,sessions:0});
});

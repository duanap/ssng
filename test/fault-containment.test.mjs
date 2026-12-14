import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {MatchRuntimeError,runtimeBoundary} from '../src/match-errors.mjs';
import {RoomStreams} from '../src/room-stream.mjs';
import {LabStreams} from '../src/lab-stream.mjs';
import {SocketSessions} from '../src/socket-sessions.mjs';

function fixture(){
 let now=0;const matches=[];
 const rooms=new Rooms({now:()=>now,labFactory:roster=>{
  const m={fault:null,policyFault:null,connected:roster.map(p=>p.id),calls:0,tick(){},setConnected(ids){this.connected=ids;},
   view(id){return {round:{self:{id}},spatial:{self:{id,ackSeq:0}}};},
   command(){this.calls++;if(this.fault==='rule')throw Error('TASK_FORBIDDEN');if(this.fault==='runtime')throw new MatchRuntimeError(Error('INVALID_TIME'));if(this.fault==='unexpected')throw TypeError('internal detail');if(this.fault==='ack')return {ack:()=>{}};if(this.fault==='missing')return {};return {ack:{accepted:true}};},
   mediaPolicy(){if(this.policyFault==='throw')throw Error('private detail');const members=roster.map(p=>({id:p.id,connected:this.connected.includes(p.id),publish:false,subscribe:[],hidden:'private'}));if(this.policyFault==='forged')members[0].id='other-room-seat';if(this.policyFault==='duplicate')members[1].id=members[0].id;if(this.policyFault==='subscribe')members[0].subscribe=[members[1].id];return {room:'forged',generation:999,epoch:1,members};}
  };matches.push(m);return m;
 }});
 const make=()=>{const a=rooms.create('A'),b=rooms.join(a.state.code,'B');for(const p of [a,b])rooms.command(p.token,{type:'READY',value:true});const g=rooms.labCommand(a.token,{type:'LAB_START',generation:0}).generation;return {a,b,g,m:matches.at(-1)};};
 const action=(r,seq=1)=>rooms.labCommand(r.a.token,{type:'LAB_ACTION',generation:r.g,seq,message:{type:'NOTE'}});
 return {rooms,make,action,advance:ms=>{now+=ms;}};
}
function ended(f,r){const l=f.rooms.state(r.a.token);assert.equal(l.lab.active,false);assert.deepEqual(l.lab.lastEnd,{generation:r.g,reason:'RUNTIME_FAILURE'});assert.ok(l.players.every(p=>!p.ready));}
test('internal command errors abort only the affected generation; ordinary rule rejection remains retryable',()=>{
 const f=fixture(),good=f.make(),bad=f.make();bad.m.fault='rule';
 assert.throws(()=>f.action(bad),e=>e.code==='TASK_FORBIDDEN'&&e.status===409);assert.equal(f.rooms.labState(bad.a.token).lastSequence,0);
 bad.m.fault='runtime';assert.throws(()=>f.action(bad),e=>e.code==='LAB_RUNTIME_FAILURE'&&e.status===503);ended(f,bad);assert.equal(f.action(good).lastSequence,1);
});
test('unexpected command and malformed acknowledgements fail closed without a reusable receipt',()=>{
 for(const fault of ['unexpected','ack','missing']){
  const f=fixture(),r=f.make();r.m.fault=fault;assert.throws(()=>f.action(r),e=>e.code==='LAB_RUNTIME_FAILURE'&&e.status===503);ended(f,r);
  assert.throws(()=>f.action(r),e=>e.code==='LAB_GENERATION');
 }
});
test('input runtime fault is isolated and internal error cause is not the client error',()=>{
 const f=fixture(),r=f.make(),other=f.make();r.m.fault='unexpected';
 assert.throws(()=>f.rooms.labInput(r.a.token,{generation:r.g,seq:0,x:0,z:0,yaw:0}),e=>e.code==='LAB_RUNTIME_FAILURE'&&e.status===503);ended(f,r);
 assert.equal(f.rooms.labState(other.a.token).generation,other.g);
 assert.throws(()=>runtimeBoundary(()=>{throw Error('PRIVATE_DETAIL');}),e=>e instanceof MatchRuntimeError&&e.message==='MATCH_RUNTIME_FAILURE'&&e.cause.message==='PRIVATE_DETAIL');
});
test('media policy is roster-scoped, allowlisted, and failure revokes only one room',()=>{
 const f=fixture(),a=f.make(),b=f.make();let policies;f.rooms.setMediaObserver(p=>{policies=p;});
 assert.equal(policies.length,2);const p=policies.find(p=>p.room===a.a.state.code);
 assert.equal(p.generation,a.g);assert.deepEqual(Object.keys(p).sort(),['epoch','generation','members','room']);
 assert.ok(p.members.every(m=>Object.keys(m).sort().join(',')==='connected,id,publish,subscribe'));
 for(const fault of ['throw','forged','duplicate','subscribe']){
  a.m.policyFault=fault;f.rooms.tickLabs();assert.deepEqual(policies.map(p=>p.room),[b.a.state.code]);
  assert.throws(()=>f.rooms.labMediaContext(a.a.token),e=>e.code==='MEDIA_UNAVAILABLE');
  assert.equal(f.rooms.labState(a.a.token).generation,a.g);
  assert.equal(f.rooms.labMediaContext(b.a.token).room,b.a.state.code);
 }
 a.m.policyFault=null;assert.equal(f.rooms.labMediaContext(a.a.token).epoch,1);assert.equal(policies.length,2);
});
class Response{
 destroyed=false;writableEnded=false;frames=[];fault=null;
 once(name,fn){this.closed=fn;}
 writeHead(){if(this.fault==='head')throw Error('head');}flushHeaders(){}
 write(line){if(this.fault==='write')throw Error('write');this.frames.push(JSON.parse(line));return true;}
 end(line){if(this.fault==='end')throw Error('end');if(line)this.frames.push(JSON.parse(line));this.writableEnded=true;this.closed?.();}
 destroy(){this.destroyed=true;this.closed?.();if(this.fault==='destroy')throw Error('destroy');}
}
test('lobby NDJSON failed write, replacement and initial headers never stop healthy streams',()=>{
 const f=fixture(),a=f.make(),b=f.make(),hub=new RoomStreams(f.rooms,{now:()=>0}),bad=new Response(),good=new Response();
 hub.open(a.a.token,bad);hub.open(b.a.token,good);bad.fault='end';const replacement=new Response();hub.open(a.a.token,replacement);assert.ok(bad.destroyed);assert.equal(hub.size,2);
 replacement.fault='write';f.rooms.labCommand(a.a.token,{type:'LAB_RESET',generation:a.g});f.rooms.labCommand(b.a.token,{type:'LAB_RESET',generation:b.g});hub.refresh();assert.ok(replacement.destroyed);assert.equal(hub.size,1);assert.equal(good.frames.at(-1).state.lab.active,false);
 const broken=new Response();broken.fault='head';hub.open(a.a.token,broken);assert.ok(broken.destroyed);assert.equal(hub.size,1);good.fault='end';hub.closeAll();assert.equal(hub.size,0);assert.ok(good.destroyed);
});
test('lab NDJSON failed write and error-frame close do not interrupt another seat',()=>{
 const f=fixture(),a=f.make(),b=f.make(),hub=new LabStreams(f.rooms),bad=new Response(),good=new Response();
 hub.open(a.a.token,bad);hub.open(b.a.token,good);bad.fault='write';const rev=good.frames.at(-1).state.revision;hub.refresh();assert.ok(bad.destroyed);assert.ok(good.frames.at(-1).state.revision>rev);
 const next=new Response();hub.open(a.a.token,next);next.fault='end';f.rooms.labCommand(a.a.token,{type:'LAB_RESET',generation:a.g});hub.refresh();assert.ok(next.destroyed);assert.equal(hub.size,1);
 const broken=new Response();broken.fault='head';hub.open(b.b.token,broken);assert.ok(broken.destroyed);good.fault='end';hub.closeAll();assert.equal(hub.size,0);
});
class Socket{
 connected=true;conn={transport:{writable:true}};handlers=new Map();sent=[];broken=false;
 constructor(p,g){this.handshake={auth:{token:p.token,generation:g}};this.volatile={emit:(n,b)=>this.emit(n,b)};}
 on(n,fn){this.handlers.set(n,fn);}
 emit(n,b){if(this.broken)throw Error('write');this.sent.push([n,b]);}
 disconnect(){this.connected=false;this.handlers.get('disconnect')?.();if(this.broken)throw Error('disconnect');}
}
test('socket emit/disconnect failure is contained and replacement revokes old event handlers',()=>{
 const f=fixture(),a=f.make(),b=f.make(),hub=new SocketSessions(f.rooms,{now:()=>0}),bad=new Socket(a.a,a.g),good=new Socket(b.a,b.g);
 assert.ok(hub.open(bad)&&hub.open(good));bad.broken=true;const rev=good.sent.at(-1)[1].revision;hub.refresh();assert.equal(hub.size,1);assert.ok(good.sent.at(-1)[1].revision>rev);
 const next=new Socket(a.a,a.g);assert.ok(hub.open(next));next.broken=true;const replacement=new Socket(a.a,a.g);assert.ok(hub.open(replacement));let response;next.handlers.get('lab:action')({type:'LAB_ACTION',generation:a.g,seq:1,message:{type:'NOTE'}},r=>{response=r;});assert.equal(response.error,'SOCKET_REVOKED');
 replacement.handlers.get('lab:action')({type:'LAB_ACTION',generation:a.g,seq:1,message:{type:'NOTE'}},()=>{throw Error('ack transport');});assert.equal(hub.size,1);assert.equal(f.rooms.labState(a.a.token).lastSequence,1);good.broken=true;hub.close();assert.equal(hub.size,0);
});

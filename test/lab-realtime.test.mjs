import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {LabStreams} from '../src/lab-stream.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let pass=false;try{fn();}catch(e){pass=e.code===code||e.message===code;}ok(pass);}
class FakeResponse{
  frames=[];destroyed=false;writableEnded=false;blocked=false;#close;
  once(event,fn){if(event==="close")this.#close=fn;}
  writeHead(){}flushHeaders(){}
  write(line){this.frames.push(JSON.parse(line));return !this.blocked;}
  destroy(){this.destroyed=true;this.#close?.();}
  end(line){if(line)this.frames.push(JSON.parse(line));this.writableEnded=true;this.#close?.();}
}
function fixture(n=3){
  let now=0;const rooms=new Rooms({now:()=>now,labFactory:(r,t)=>createFixtureMatch(r,t,{random:()=>0})});
  const a=rooms.create("Host"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
  for(const p of all)rooms.command(p.token,{type:"READY",value:true});
  const started=rooms.labCommand(a.token,{type:"LAB_START",generation:0}),g=started.generation;
  return {rooms,a,all,g,advance:ms=>{now+=ms;},state:p=>rooms.labState(p.token),input:(p,seq,x,z=0)=>rooms.labInput(p.token,{generation:g,seq,x,z,yaw:0}),action:(p,seq,message)=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq,message})};
}
test("independent high frequency input does not consume transactional sequence",()=>{const f=fixture();const p=f.all[1];eq(f.input(p,0,1).ackSeq,0);eq(f.state(p).lastSequence,0);throws(()=>f.input(p,1,1),"INPUT_RATE");f.advance(50);eq(f.input(p,1,0).ackSeq,1);f.advance(50);throws(()=>f.input(p,1,0),"INVALID_MOVEMENT");eq(f.state(p).lastSequence,0);throws(()=>f.rooms.labInput(p.token,{generation:f.g-1,seq:3,x:1,z:0,yaw:0}),"LAB_GENERATION");const start=f.action(p,1,{type:"BEGIN_TASK",taskId:f.state(p).state.round.tasks[0].id});eq(start.lastSequence,1);eq(start.state.round.activeTask.sessionId,start.ack.sessionId);});
test("task open freezes movement on server and resumes private task view after reconnect",()=>{const f=fixture();const p=f.all[1];const before=f.state(p).state.spatial.self.position;f.input(p,0,1);f.advance(50);const t=f.action(p,1,{type:"BEGIN_TASK",taskId:f.state(p).state.round.tasks[0].id});const pos=t.state.spatial.self.position;ok(pos.x>before.x);f.advance(100);f.rooms.tickLabs();eq(f.state(p).state.spatial.self.position,pos);throws(()=>f.input(p,1,1),"MOVEMENT_FORBIDDEN");eq(f.state(p).state.round.activeTask.sessionId,t.ack.sessionId);ok(!JSON.stringify(f.state(f.all[2])).includes(t.ack.sessionId));f.action(p,2,{type:"CANCEL_TASK",sessionId:t.ack.sessionId});eq(f.state(p).state.round.activeTask,null);f.advance(50);f.input(p,2,1);f.advance(50);f.rooms.tickLabs();ok(f.state(p).state.spatial.self.position.x>pos.x);});
test("stream snapshots private per seat, strictly increasing revision, generation fence and backpressure",()=>{const f=fixture();const hub=new LabStreams(f.rooms),a=new FakeResponse(),b=new FakeResponse();hub.open(f.a.token,a);hub.open(f.all[1].token,b);eq(hub.size,2);eq(a.frames[0].state.state.round.self.role,"IMPOSTOR");eq(b.frames[0].state.state.round.self.role,"SOLDIER");ok(!JSON.stringify(a.frames[0]).includes(f.all[1].token));const rev=b.frames[0].state.revision;f.advance(50);hub.refresh();ok(b.frames[1].state.revision>rev);eq(b.frames[1].state.state.spatial.at,50);const repl=new FakeResponse();hub.open(f.a.token,repl);ok(a.writableEnded);eq(a.frames.at(-1),{type:'error',code:'TRANSPORT_REPLACED'});b.blocked=true;f.advance(50);hub.refresh();ok(b.destroyed);eq(hub.size,1);f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:f.g});hub.refresh();eq(repl.frames.at(-1),{type:"error",code:"LAB_GENERATION"});eq(hub.size,0);});
test("ten-client stream tick and independent movement projections",()=>{const f=fixture(10),hub=new LabStreams(f.rooms);const streams=f.all.map(p=>{const r=new FakeResponse();hub.open(p.token,r);return r;});for(const p of f.all)f.input(p,0,1);for(let i=0;i<5;i++){f.advance(50);hub.refresh();}for(let i=0;i<10;i++){const view=streams[i].frames.at(-1).state;eq(view.state.round.self.id,f.all[i].state.self.id);eq(view.state.spatial.self.ackSeq,0);ok(view.state.spatial.others.every(p=>!Object.hasOwn(p,"role")));eq(view.lastSequence,0);}const before=f.state(f.all[0]).state.spatial.self.position;f.advance(100);hub.refresh();eq(f.state(f.all[0]).state.spatial.self.position,before);hub.closeAll();eq(hub.size,0);});
test("default and stale sessions cannot open high frequency endpoints",()=>{const rooms=new Rooms(),a=rooms.create("a");throws(()=>rooms.labInput(a.token,{generation:1,seq:0,x:1,z:0,yaw:0}),"NOT_FOUND");throws(()=>new LabStreams(rooms).open(a.token,new FakeResponse()),"NOT_FOUND");const f=fixture(),hub=new LabStreams(f.rooms),b=new FakeResponse();hub.open(f.all[1].token,b);f.rooms.command(f.all[1].token,{type:"LEAVE"});hub.refresh();eq(b.frames.at(-1),{type:"error",code:"SESSION_EXPIRED"});});

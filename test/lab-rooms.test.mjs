import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,c){let yes=false;try{fn();}catch(e){yes=e.code===c||e.message===c;}ok(yes);}
function setup(n=3){
 let now=0;const rooms=new Rooms({now:()=>now,labFactory:(r,t)=>createFixtureMatch(r,t,{random:()=>0})});
 const a=rooms.create("A"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
 return {rooms,all,a,advance:ms=>now+=ms,ready:()=>all.forEach(p=>rooms.command(p.token,{type:"READY",value:true})),start:()=>rooms.labCommand(a.token,{type:"LAB_START",generation:rooms.state(a.token).lab.generation})};
}
test("default rooms never enable lab and formal start remains gated",()=>{const r=new Rooms();const a=r.create("a");eq(r.labEnabled,false);throws(()=>r.labState(a.token),"NOT_FOUND");throws(()=>r.labCommand(a.token,{type:"LAB_START",generation:0}),"NOT_FOUND");throws(()=>r.command(a.token,{type:"START"}),"REPLICA_NOT_VERIFIED");ok(!Object.hasOwn(r.state(a.token),"lab"));});
test("lab start host and readiness authority, no late join or private preference/role leaks",()=>{const f=setup();const {rooms,all,a}=f;throws(()=>rooms.labCommand(all[1].token,{type:"LAB_START",generation:0}),"HOST_ONLY");throws(()=>f.start(),"LAB_NOT_READY");f.ready();const started=f.start();eq(started.state.round.self.role,"IMPOSTOR");eq(rooms.state(a.token).lab.active,true);throws(()=>rooms.join(a.state.code,"late"),"LAB_IN_PROGRESS");throws(()=>rooms.command(a.token,{type:"PREFERENCE",value:"SOLDIER"}),"LAB_IN_PROGRESS");for(const p of all){const v=rooms.labState(p.token);eq(v.state.round.self.id,p.state.self.id);ok(v.state.spatial.others.every(x=>!Object.hasOwn(x,"role")));ok(all.every(x=>!JSON.stringify(v).includes(x.token)));}throws(()=>rooms.command(a.token,{type:"START"}),"REPLICA_NOT_VERIFIED");});
test("lab real session: task-to-win for two clients, retransmit idempotent, generation and sequence isolation",()=>{const f=setup();f.ready();const start=f.start(),generation=start.generation;const {rooms,all}=f;
 for(const p of all.slice(1)){
   let seq=0;const cmd=message=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation,seq:++seq,message});
   const task=rooms.labState(p.token).state.round.tasks[0];const s=cmd({type:"BEGIN_TASK",taskId:task.id}).ack;
   throws(()=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation:generation-1,seq:2,message:{type:"MOVE"}}),"LAB_GENERATION");
   const message={type:"STEP_TASK",sessionId:s.sessionId,seq:1,action:{type:"CONNECT",left:0,right:2}};const first=cmd(message);
   const retry=rooms.labCommand(p.token,{type:"LAB_ACTION",generation,seq:2,message});eq(retry.ack,first.ack);eq(retry.lastSequence,2);
   throws(()=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation,seq:2,message:{...message,action:{type:"CONNECT",left:0,right:1}}}),"LAB_SEQUENCE_CONFLICT");
   throws(()=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation,seq:4,message:{type:"MOVE"}}),"LAB_SEQUENCE");
   f.advance(50);cmd({type:"STEP_TASK",sessionId:s.sessionId,seq:2,action:{type:"CONNECT",left:1,right:1}});
   f.advance(50);cmd({type:"STEP_TASK",sessionId:s.sessionId,seq:3,action:{type:"CONNECT",left:2,right:0}});
 }
 eq(rooms.labState(f.a.token).state.round.outcome.reason,"SOLDIER_TASKS");
 throws(()=>rooms.labCommand(all[1].token,{type:"LAB_RESET",generation}),"HOST_ONLY");eq(rooms.labCommand(f.a.token,{type:"LAB_RESET",generation}),{reset:true,generation:generation+1});throws(()=>rooms.labState(f.a.token),"LAB_NOT_STARTED");ok(rooms.state(f.a.token).players.every(p=>!p.ready));
});
test("lab reconnect keeps match and last command, expired/left seat resets fixture safely",()=>{const f=setup();f.ready();const start=f.start(),g=start.generation,p=f.all[1];f.rooms.labInput(p.token,{generation:g,seq:1,x:1,z:0,yaw:0});f.rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq:1,message:{type:"NOTE",target:f.a.state.self.id,text:"test"}});f.advance(6000);f.rooms.state(f.a.token);const restored=f.rooms.labState(p.token);eq(restored.generation,g);eq(restored.lastSequence,1);eq(restored.state.spatial.self.ackSeq,1);eq(restored.state.round.self.id,p.state.self.id);f.rooms.command(p.token,{type:"LEAVE"});eq(f.rooms.state(f.a.token).lab.active,false);throws(()=>f.rooms.labState(f.a.token),"LAB_NOT_STARTED");});
test("ten-player lab has exact roster and isolated role/task views",()=>{const f=setup(10);f.ready();f.start();const views=f.all.map(p=>f.rooms.labState(p.token).state.round);eq(views.filter(v=>v.self.role==="IMPOSTOR").length,2);eq(views.filter(v=>v.self.role==="SOLDIER").length,8);eq(views.flatMap(v=>v.tasks).length,8);ok(views.every(v=>v.tasks.length<=1));});

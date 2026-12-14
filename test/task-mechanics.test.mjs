import test from 'node:test';
import {TaskBook} from '../src/tasks.mjs';
import {passwordDefinition,wireDefinition,searchDefinition,motorDefinition,meterDefinition} from '../src/task-mechanics.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let pass=false;try{fn();}catch(e){pass=e.message===code;}ok(pass);}
test("password: hidden answer, wrong order reset, no fabricated success, explicit confirmation",()=>{
 const def=passwordDefinition({makeChallenge:()=>({digits:["1","2","3"],answer:["3","1","2"],clues:["fixture clue"]}),submitMode:"CONFIRM",minGapMs:10});
 const book=new TaskBook({tasks:[{id:"t",owner:"a",type:"P",counted:true}],definitions:new Map([["P",def]]),eligible:()=>true,ttlMs:1000});const s=book.begin("a","t",100);
 ok(!Object.hasOwn(s.challenge,"answer"));throws(()=>book.step("a",s.sessionId,1,{success:true},100),"INVALID_PASSWORD_ACTION");
 let ack=book.step("a",s.sessionId,1,{type:"DIGIT",index:0},100);throws(()=>book.step("a",s.sessionId,2,{type:"DIGIT",index:1},105),"TASK_RATE");
 ack=book.step("a",s.sessionId,2,{type:"DIGIT",index:1},110);ack=book.step("a",s.sessionId,3,{type:"DIGIT",index:2},120);ok(!ack.done);
 ack=book.step("a",s.sessionId,4,{type:"CONFIRM"},130);eq(ack.challenge.entry,[]);eq(ack.challenge.attempts,1);
 [2,0,1].forEach((index,i)=>book.step("a",s.sessionId,i+5,{type:"DIGIT",index},140+10*i));ack=book.step("a",s.sessionId,8,{type:"CONFIRM"},170);ok(ack.done);eq(book.progress(),{completed:1,total:1});
});
test("wire: three unique matched terminals and invalid connection does not count",()=>{
 const def=wireDefinition({makeChallenge:()=>({left:["red","green","blue"],right:["blue","red","green"]}),allowDisconnect:true,minGapMs:0});
 let d=def.create(0),r=def.step(d,{type:"CONNECT",left:0,right:0},1);eq(r.data.links,[null,null,null]);
 d=def.step(d,{type:"CONNECT",left:0,right:1},2).data;d=def.step(d,{type:"DISCONNECT",left:0},3).data;eq(d.links,[null,null,null]);
 for(const [left,right] of [[0,1],[1,2],[2,0]])r=def.step(d,{type:"CONNECT",left,right},4);ok(r.done);
 throws(()=>wireDefinition({makeChallenge:()=>({left:["a","a","b"],right:["a","b","c"]}),allowDisconnect:true,minGapMs:0}).create(0),"INVALID_WIRE_CHALLENGE");
});
test("search: three objects, server-only fixed target and repeat check",()=>{
 const def=searchDefinition({makeChallenge:()=>({objects:["toy1","toy2","toy3"],target:"toy3"}),minGapMs:5});
 const d=def.create(100);ok(!Object.hasOwn(def.view(d),"target"));ok(!def.step(d,{type:"SEARCH",object:"toy1"},100).done);throws(()=>def.step(d,{type:"SEARCH",object:"toy1"},105),"INVALID_SEARCH_ACTION");ok(def.step(d,{type:"SEARCH",object:"toy3"},110).done);
});
test("motor: server time drives three sequential stops, not client time",()=>{
 const def=motorDefinition({makeChallenge:()=>[1,1,1].map(()=>({periodMs:1000,offset:0,target:.25,tolerance:.01,direction:1})),missPolicy:"KEEP",minGapMs:1});
 const d=def.create(100);throws(()=>def.step(d,{type:"STOP",ring:1},100),"INVALID_MOTOR_ACTION");ok(!def.step(d,{type:"STOP",ring:0,clientTime:350},101).done);eq(d.index,0);
 ok(!def.step(d,{type:"STOP",ring:0},350).done);ok(!def.step(d,{type:"STOP",ring:1},1350).done);ok(def.step(d,{type:"STOP",ring:2},2350).done);
});
test("meter: continuous server-time dwell, no time injection or instantaneous completion",()=>{
 const def=meterDefinition({makeChallenge:()=>({initial:.1,gain:.5,decayPerMs:.0001,dwellMs:1000,slot:2}),minGapMs:50});
 let d=def.create(0);let r=def.step(d,{type:"TAP",claimedDwell:100000},0);ok(!r.done);ok(Math.abs(d.value-.6)<1e-9);throws(()=>def.step(d,{type:"TAP"},1),"TASK_RATE");r=def.step(d,{type:"UPDATE"},500);ok(!r.done);r=def.step(d,{type:"UPDATE"},1000);ok(r.done);
 d=def.create(0);ok(!def.step(d,{type:"UPDATE"},10000).done);throws(()=>def.step(d,{type:"UPDATE"},9999),"INVALID_METER_ACTION");
});
test("meter: continuous interval can be detected between delayed updates, crossing a boundary resets dwell",()=>{
 const def=meterDefinition({makeChallenge:()=>({initial:.9,gain:.1,decayPerMs:.001,dwellMs:200,slot:2}),minGapMs:50});
 const d=def.create(0);ok(def.step(d,{type:"UPDATE"},500).done);
 const slower=meterDefinition({makeChallenge:()=>({initial:.6,gain:.3,decayPerMs:.001,dwellMs:500,slot:2}),minGapMs:50});const q=slower.create(0);ok(!slower.step(q,{type:"TAP"},50).done);eq(q.dwell,0);ok(!slower.step(q,{type:"UPDATE"},1000).done);
});

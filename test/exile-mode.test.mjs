import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {exileNotice,exileModeName,isExileMode} from '../public/exile-mode.js';
import {mobileHud} from '../client3d/game-model.mjs';
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let e;try{fn();}catch(err){e=err;}eq(e?.code??e?.message,code);}
function setup(n=4){
 let now=0;const rooms=new Rooms({now:()=>now,offlineMs:60000,graceMs:90000,labFactory:(r,t,o)=>createFixtureMatch(r,t,{...o,random:()=>0})});
 const a=rooms.create("Host"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
 const ready=()=>all.forEach(p=>rooms.command(p.token,{type:"READY",value:true}));ready();
 const state=p=>rooms.labState(p.token);
 const start=(mode,suite="FULL")=>rooms.labCommand(a.token,{type:"LAB_START",generation:rooms.state(a.token).lab.generation,suite,...(mode===undefined?{}:{exileMode:mode})});
 const action=(p,message)=>{const f=state(p);return rooms.labCommand(p.token,{type:"LAB_ACTION",generation:f.generation,seq:f.lastSequence+1,message});};
 const meeting=target=>{const alive=all.filter(p=>state(p).state.round.self.alive);const caller=alive.find(p=>p!==target);
  action(caller,{type:"MEET",kind:"HALL"});now+=alive.length*3000;rooms.tickLabs();
  for(const p of alive)action(p,{type:"VOTE",target:p===target?null:target?.state.self.id??null,voteDeadline:state(p).state.round.meeting.deadline});
 };
 const context=()=>({connected:true,now,receivedAt:now,players:rooms.state(a.token).players});
 return {rooms,a,all,ready,start,state,action,meeting,context,advance:ms=>{now+=ms;rooms.tickLabs();}};
}
test("open and hidden games disclose only the configured exile result; verdict otherwise identical",()=>{for(const mode of ["OPEN","HIDDEN"]){const f=setup(),start=f.start(mode);eq(start.exileMode,mode);eq(f.rooms.state(f.all[1].token).lab.exileMode,mode);for(const p of f.all){const v=f.state(p);eq(v.state.round.lastExile,null);ok(v.state.spatial.others.every(x=>!Object.hasOwn(x,"role")));}f.meeting(f.a);for(const p of f.all){const v=f.state(p),expected={id:f.a.state.self.id,...(mode==="OPEN"?{role:"IMPOSTOR"}:{})};eq(v.state.round.lastExile,expected);eq(v.state.round.outcome.reason,"ALL_IMPOSTORS_OUT");const h=mobileHud(v,f.context());eq(h.exileNotice,"Host 被放逐 · "+(mode==="OPEN"?"身份：内鬼":"身份未公开"));eq(h.exileMode,exileModeName(mode));}}});
test("host-only immutable mode, malformed mode rejected and reset clears mode",()=>{const f=setup();for(const mode of [null,false,{},[],"open","UNKNOWN"])throws(()=>f.start(mode),"INVALID_EXILE_MODE");eq(f.rooms.state(f.a.token).lab.exileMode,null);throws(()=>f.rooms.labCommand(f.all[1].token,{type:"LAB_START",generation:0,exileMode:"OPEN"}),"HOST_ONLY");const first=f.start("OPEN");throws(()=>f.start("HIDDEN"),"LAB_IN_PROGRESS");f.action(f.all[1],{type:"NOTE",target:f.a.state.self.id,text:"x",exileMode:"HIDDEN"});eq(f.state(f.all[1]).exileMode,"OPEN");f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:first.generation});eq(f.rooms.state(f.a.token).lab.exileMode,null);f.ready();const next=f.start();eq(next.exileMode,"HIDDEN");ok(next.generation>first.generation);throws(()=>f.rooms.labCommand(f.a.token,{type:"LAB_ACTION",generation:first.generation,seq:1,message:{type:"NOTE",target:f.all[1].state.self.id,text:"x"}}),"LAB_GENERATION");throws(()=>f.rooms.command(f.a.token,{type:"START"}),"REPLICA_NOT_VERIFIED");});
test("no-exile meeting clears prior announcement, open mode reveals soldier but not living roles",()=>{const f=setup();f.start("OPEN");f.meeting(f.all[2]);const v=f.state(f.all[1]);eq(v.state.round.phase,"ACTION");eq(v.state.round.lastExile,{id:f.all[2].state.self.id,role:"SOLDIER"});ok(v.state.spatial.others.every(x=>!Object.hasOwn(x,"role")));f.meeting(null);eq(f.state(f.all[1]).state.round.lastExile,null);});
test("extended spy disclosure is limited to exile; promotion behavior unchanged",()=>{for(const mode of ["OPEN","HIDDEN"]){const f=setup();f.start(mode,"EXTENDED");f.meeting(f.a);const spy=f.state(f.all[1]);eq(spy.state.round.self.role,"SPY");eq(spy.state.round.self.promoted,true);eq(spy.state.round.phase,"ACTION");eq(spy.state.round.lastExile,{id:f.a.state.self.id,...(mode==="OPEN"?{role:"IMPOSTOR"}:{})});}});
test("display never derives role from player roster and fails closed on stale/unknown data",()=>{const players=[{id:"p",name:"Player",role:"IMPOSTOR"}];eq(exileNotice("HIDDEN",{id:"p",role:"IMPOSTOR"},players),"Player 被放逐 · 身份未公开");eq(exileNotice("OPEN",{id:"p"},players),"Player 被放逐 · 身份未公开");eq(exileNotice("OPEN",{id:"p",role:"UNKNOWN"},players),"Player 被放逐 · 身份未公开");eq(exileNotice("BAD",{id:"p",role:"IMPOSTOR"},players),null);eq(exileNotice("OPEN",null,players),null);ok(isExileMode("OPEN")&&!isExileMode(null));const f=setup();f.start("OPEN");f.meeting(f.a);const v=f.state(f.all[1]);eq(mobileHud(v,{...f.context(),connected:false}).exileNotice,null);eq(mobileHud(v,{...f.context(),now:f.context().now+1200}).exileNotice,null);});

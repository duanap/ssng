import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let e;try{fn();}catch(err){e=err;}ok((e?.code??e?.message)===code,"expected "+code+" got "+e?.message);}
function fixture(n=2){
 let now=0;
 const rooms=new Rooms({now:()=>now,labFactory:(r,t,options)=>createFixtureMatch(r,t,{...options,random:()=>0})});
 const a=rooms.create("Host"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
 for(const p of all)rooms.command(p.token,{type:"READY",value:true});
 return {rooms,a,all,now:()=>now,advance:ms=>{now+=ms;},start:suite=>rooms.labCommand(a.token,{type:"LAB_START",generation:rooms.state(a.token).lab.generation,suite})};
}
function solveRoomTask(f,p,g,task){
 const cmd=message=>f.rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq:f.rooms.labState(p.token).lastSequence+1,message});
 let s=cmd({type:"BEGIN_TASK",taskId:task.id}).ack;
 const act=(action,delta=100)=>{f.advance(delta);s=cmd({type:"STEP_TASK",sessionId:s.sessionId,seq:s.seq+1,action}).ack;};
 if(task.type==="WIRE"){for(let i=0;i<3;i++)act({type:"CONNECT",left:i,right:s.challenge.right.indexOf(s.challenge.left[i])});}
 else if(task.type==="PASSWORD"){
  const middle=s.challenge.clues[0].match(/^中间位是 ([0-9])$/)?.[1],ascending=s.challenge.clues[1]==="首位小于末位";
  const outer=s.challenge.digits.filter(d=>d!==middle).sort((a,b)=>Number(a)-Number(b));
  for(const digit of ascending?[outer[0],middle,outer[1]]:[outer[1],middle,outer[0]])act({type:"DIGIT",index:s.challenge.digits.indexOf(digit)});
  act({type:"CONFIRM"});
 }
 else if(task.type==="PIPE"){const solution=[12,0,0,3,10,12,0,0,3];for(let i=0;i<9&&!s.done;i++)for(let n=0;n<4&&!s.done&&s.challenge.grid[i]!==solution[i];n++)act({type:"ROTATE",index:i});}
 else if(task.type==="BUG_SEARCH"){for(const object of [...s.challenge.objects]){act({type:"SEARCH",object});if(s.done)break;}}
 else if(task.type==="MOTOR"){for(let i=0;i<3;i++){const c=s.challenge,r=c.rings[i],min=f.now()+100,phase=((r.direction*(r.target-r.offset))%1+1)%1;let at=c.start+phase*r.periodMs;if(at<min)at+=Math.ceil((min-at)/r.periodMs)*r.periodMs;act({type:"STOP",ring:i},Math.ceil(at)-f.now());}}
 else if(task.type==='ARCHIVE'){for(let i=0;i<4;i++)act({type:'SLIDE',index:i,value:50});}
 ok(s.done,task.type);return s;
}
test("full room profile reaches actual soldier win only after every ordinary task",()=>{const f=fixture(),start=f.start("FULL"),g=start.generation,p=f.all[1];eq(start.suite,"FULL");eq(f.rooms.state(p.token).lab.suite,"FULL");const r=f.rooms.labState(p.token).state.round;eq(r.tasks.length,6);eq(r.progress,{completed:0,total:6});eq(f.rooms.labState(f.a.token).state.round.tasks,[]);for(const [i,task] of r.tasks.entries()){solveRoomTask(f,p,g,task);const view=f.rooms.labState(p.token).state.round;eq(view.progress,{completed:i+1,total:6});eq(view.phase,i===5?"ENDED":"ACTION");}eq(f.rooms.labState(p.token).state.round.outcome.reason,"SOLDIER_TASKS");});
test("profile choice host-only, invalid suite rejected and reset restores quick default",()=>{const f=fixture();throws(()=>f.rooms.labCommand(f.all[1].token,{type:"LAB_START",generation:0,suite:"FULL"}),"HOST_ONLY");throws(()=>f.start("BAD"),"INVALID_LAB_SUITE");eq(f.rooms.state(f.a.token).lab.active,false);const start=f.start("FULL");eq(f.rooms.labState(f.all[1].token).suite,"FULL");f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:start.generation});eq(f.rooms.state(f.a.token).lab.suite,null);for(const p of f.all)f.rooms.command(p.token,{type:"READY",value:true});const next=f.start();eq(next.suite,"QUICK");eq(f.rooms.labState(f.all[1].token).state.round.tasks.length,1);throws(()=>f.rooms.command(f.a.token,{type:"START"}),"REPLICA_NOT_VERIFIED");});
test("ten seats receive only private full task sets and active challenge reconnects",()=>{const f=fixture(10),g=f.start("FULL").generation;const views=f.all.map(p=>f.rooms.labState(p.token).state.round);eq(views.filter(v=>v.self.role==="IMPOSTOR").length,2);eq(views.flatMap(v=>v.tasks).length,48);ok(views.every(v=>v.tasks.length===(v.self.role==="SOLDIER"?6:0)));eq(new Set(views.flatMap(v=>v.tasks.map(t=>t.id))).size,48);const p=f.all.find((p,i)=>views[i].self.role==="SOLDIER"),task=f.rooms.labState(p.token).state.round.tasks.find(t=>t.type==="PASSWORD");const begin=f.rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq:1,message:{type:"BEGIN_TASK",taskId:task.id}});f.advance(6000);const restored=f.rooms.labState(p.token);eq(restored.state.round.activeTask.sessionId,begin.ack.sessionId);eq(restored.lastSequence,1);for(const other of f.all.filter(x=>x!==p))ok(!JSON.stringify(f.rooms.labState(other.token)).includes(begin.ack.sessionId));f.rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq:2,message:{type:"CANCEL_TASK",sessionId:begin.ack.sessionId}});eq(f.rooms.labState(p.token).state.round.activeTask,null);});

import test from 'node:test';
import {geometry} from '../src/spatial.mjs';
import {wireDefinition} from '../src/task-mechanics.mjs';
import {assignRoles,MatchSession} from '../src/match-session.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let pass=false;try{fn();}catch(e){pass=e.message===code;}ok(pass);}
function fixture({walls=[],aPosition={x:1,z:1},bPosition={x:2,z:1},gPosition={x:3,z:1},taskPosition={x:1,z:1},hall={x:1,z:1}}={}){
 const players=[{id:"a",role:"SOLDIER",position:aPosition},{id:"b",role:"SOLDIER",position:bPosition},{id:"g",role:"IMPOSTOR",position:gPosition}];
 const resolve=(ids,votes)=>{const scores=new Map(ids.map(id=>[id,0]));for(const v of votes.values())if(v!==null)scores.set(v,scores.get(v)+1);const leaders=ids.filter(id=>scores.get(id)>=2);return leaders.length===1?leaders[0]:null;};
 const params={label:"ENGINEERING_FIXTURE",productionAllowed:false,players,geometry:geometry({bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls,radius:.2}),now:0,spatialPolicy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:10},interaction:{eliminateRange:1.2,reportRange:1.2,taskRange:1.2,hallRange:1.2,defuseRange:1.2,visibleDistance:r=>r.sabotage.smokeMs&&r.self.role==="SOLDIER"?.5:10,speedMultiplier:r=>r.sabotage.smokeMs&&r.self.role==="IMPOSTOR"?1.25:1},tasks:[{id:"t",owner:"a",type:"WIRE",counted:true}],definitions:new Map([["WIRE",wireDefinition({makeChallenge:()=>({left:["r","g","b"],right:["b","g","r"]}),allowDisconnect:false,minGapMs:0})]]),stations:{hall,tasks:new Map([["t",taskPosition]]),bombs:new Map([["p1",{x:1,z:1}],["p2",{x:2,z:1}]])},roundPolicy:{actionMs:480000,initialCooldownMs:0,eliminateCooldownMs:60000,taskTtlMs:45000,canEliminate:()=>true,canMeet:()=>true,canTask:p=>p.alive,speakerOrder:ids=>ids,resolveOutcome:cs=>cs[0],clearBodiesOnMeeting:true,revealExile:false,timeoutWinner:"IMPOSTOR",meeting:{speechMs:100,voteMs:100,allowSelf:false,allowChange:false,earlyClose:true,resolve},sabotage:{initialMs:0,cooldownMs:90000,bombMs:60000,smokeMs:12000,taskTtlMs:90000,meetingClock:"PAUSE",blockMeetingDuringBomb:true,endSmokeOnMeeting:true,selectBombPoints:()=>["p1","p2"],canSabotage:()=>true,canDefuse:()=>true,bombDefinition:{create:()=>({n:0}),view:d=>({n:d.n}),step:(d,a)=>({data:{n:d.n+1},done:a?.type==="FIXTURE_VALID_STEP"})}}}};
 return new MatchSession(params);
}
test("weighted role allocation uses supplied counts and deterministic random, not client assignment",()=>{
 const players=Array.from({length:10},(_,i)=>({id:"p"+i,preference:i<2?"IMPOSTOR":"SOLDIER",role:"forged"}));
 const params={players,counts:{SOLDIER:7,IMPOSTOR:2,SPY:1},order:["IMPOSTOR","SPY","SOLDIER"],weight:(r,p)=>r===p?4:1,random:n=>0};
 const assigned=assignRoles(params);eq(assigned.filter(p=>p.role==="IMPOSTOR").map(p=>p.id),["p0","p1"]);eq(assigned.filter(p=>p.role==="SOLDIER").length,7);eq(assigned.filter(p=>p.role==="SPY").length,1);ok(!Object.hasOwn(assigned[0],"preference"));throws(()=>assignRoles({...params,counts:{SOLDIER:8,IMPOSTOR:3}}),"INVALID_ROLE_COUNTS");throws(()=>assignRoles({...params,weight:()=>0}),"INVALID_ROLE_WEIGHT");
 let seed=17;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};for(let i=0;i<1000;i++){const a=assignRoles({...params,random});eq(a.filter(p=>p.role==="IMPOSTOR").length,2);eq(a.filter(p=>p.role==="SPY").length,1);}
});
test("integrated match: wall/interaction authority, private views and actual task-to-win",()=>{
 const s=fixture({walls:[{minX:1.45,maxX:1.5,minZ:0,maxZ:5}],taskPosition:{x:1,z:1}});
 eq(s.view("a").spatial.others,[]);throws(()=>s.command("a",{type:"ELIMINATE",target:"b"},0),"ELIMINATION_FORBIDDEN");
 const t=s.command("a",{type:"BEGIN_TASK",taskId:"t"},1).ack;throws(()=>s.command("b",{type:"STEP_TASK",sessionId:t.sessionId,seq:1,action:{type:"CONNECT",left:0,right:2}},2),"TASK_SESSION");
 for(const [i,right] of [2,1,0].entries())s.command("a",{type:"STEP_TASK",sessionId:t.sessionId,seq:i+1,action:{type:"CONNECT",left:i,right}},3+i);
 eq(s.view("a").round.outcome.reason,"SOLDIER_TASKS");throws(()=>s.command("a",{type:"MOVE",seq:1,x:1,z:0,yaw:0},10),"MOVEMENT_FORBIDDEN");
});
test("integrated match: elimination, body proximity, report and vote",()=>{
 const s=fixture();s.command("g",{type:"ELIMINATE",target:"b"},0);eq(s.view("a").bodies.map(p=>p.id),["b"]);eq(s.view("b").spatial.others,[]);
 s.command("a",{type:"MEET",kind:"REPORT",bodyId:"b"},1);throws(()=>s.command("a",{type:"MOVE",seq:1,x:1,z:0,yaw:0},2),"MOVEMENT_FORBIDDEN");eq(s.view("a").spatial.others,[]);s.tick(201);s.command("a",{type:"VOTE",target:"g",voteDeadline:s.view("a").round.meeting.deadline},202);s.command("g",{type:"VOTE",target:null,voteDeadline:s.view("g").round.meeting.deadline},203);eq(s.view("a").round.lastExile,null);eq(s.view("a").round.phase,"ACTION");eq(s.view("a").bodies,[]);
});
test("integrated match: server position gates task and stale movement, smoke limits soldier view",()=>{
 const s=fixture({taskPosition:{x:5,z:1}});
 throws(()=>s.command("a",{type:"BEGIN_TASK",taskId:"t"},0),"TASK_FORBIDDEN");
 s.command("a",{type:"MOVE",seq:1,x:1,z:0,yaw:0,position:{x:5,z:1}},0);eq(s.view("a").spatial.self.position,{x:1,z:1});s.tick(100);eq(s.view("a").spatial.self.position,{x:1.4,z:1});throws(()=>s.command("a",{type:"MOVE",seq:1,x:1,z:0,yaw:0},100),"INVALID_MOVEMENT");
 s.command("g",{type:"SABOTAGE",kind:"SMOKE"},100);eq(s.view("a").spatial.others,[]);ok(s.view("g").spatial.others.length>0);
});
test("integrated match: double-point emergency requires actual proximity",()=>{
 const s=fixture({aPosition:{x:1,z:1},bPosition:{x:8,z:1},gPosition:{x:4,z:1}});
 s.command("g",{type:"SABOTAGE",kind:"BOMB"},0);throws(()=>s.command("b",{type:"BEGIN_DEFUSE",point:"p2"},1),"DEFUSE_FORBIDDEN");const t=s.command("a",{type:"BEGIN_DEFUSE",point:"p1"},2).ack;s.command("a",{type:"STEP_DEFUSE",sessionId:t.sessionId,seq:1,action:{type:"FIXTURE_VALID_STEP"}},3);eq(s.view("a").round.sabotage.bomb.pending,["p2"]);const q=s.command("a",{type:"BEGIN_DEFUSE",point:"p2"},4).ack;s.command("a",{type:"STEP_DEFUSE",sessionId:q.sessionId,seq:1,action:{type:"FIXTURE_VALID_STEP"}},5);eq(s.view("a").round.sabotage.bomb,null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Meeting} from '../src/meeting.mjs';
import {TaskBook,pipeDefinition,pipeConnected,rotatePipe} from '../src/tasks.mjs';
import {Round} from '../src/round.mjs';
import {validateReferenceMap} from '../src/map-reference.mjs';
// Explicit test convention, not a verified original voting rule.
const resolve=(ids,votes)=>{const scores=new Map(ids.map(id=>[id,0]));for(const v of votes.values())if(v!==null)scores.set(v,scores.get(v)+1);const max=Math.max(...scores.values());const leaders=ids.filter(id=>scores.get(id)===max);return max>ids.length/2&&leaders.length===1?leaders[0]:null;};
const meetingPolicy={speechMs:100,voteMs:200,allowSelf:false,allowChange:false,earlyClose:true,resolve};
const makeMeeting=(policy={})=>new Meeting({voters:['a','b','c'],speakers:['c','a','b'],policy:{...meetingPolicy,...policy},now:0});
test('meeting speech order, skipped time and exact voting deadline',()=>{const m=makeMeeting();assert.equal(m.view('a').speaker,'c');assert.throws(()=>m.vote('a','b',99),/VOTE_FORBIDDEN/);m.tick(100);assert.equal(m.view('a').speaker,'a');m.tick(299);assert.equal(m.view('a').speaker,'b');m.tick(300);assert.equal(m.phase,'VOTE');assert.equal(m.view('a').deadline,500);assert.throws(()=>m.vote('a','b',500),/VOTE_FORBIDDEN/);assert.deepEqual(m.result,{exile:null,endedAt:500});});
test('private ballots, self/duplicate/change checks and explicit early close',()=>{const m=makeMeeting();m.tick(300);assert.throws(()=>m.vote('a','a',301),/SELF_VOTE/);m.vote('a','b',302);m.vote('a','b',302);assert.throws(()=>m.vote('a','c',302),/VOTE_LOCKED/);assert.equal(m.view('a').ownVote,'b');assert.equal(m.view('b').ownVote,null);assert.equal(m.view('b').voted,false);assert.ok(!Object.hasOwn(m.view('b'),'votes'));assert.throws(()=>m.view('x'),/NOT_PARTICIPANT/);m.vote('b',null,303);m.vote('c','b',304);assert.deepEqual(m.result,{exile:'b',endedAt:304});});
test('missing/tied votes resolved by injected policy; cannot change time backwards',()=>{const m=makeMeeting({earlyClose:false});m.tick(300);m.vote('a','b',301);m.vote('b','a',302);assert.throws(()=>m.tick(301),/INVALID_TIME/);m.tick(2000);assert.deepEqual(m.result,{exile:null,endedAt:500});});
const solution=[0,0,0,10,10,10,0,0,0];
const makePipe=(rand=()=>1)=>pipeDefinition({solution,entry:1,exit:1,requireAll:false,rand});
const definitions=new Map([['PIPE',makePipe()],['PRIVATE',{create:()=>({answer:'server-only',attempts:0}),view:d=>({attempts:d.attempts}),step:(d,a)=>({data:{...d,attempts:d.attempts+1},done:a?.value===d.answer})}]]);
test('pipe connectivity checks reciprocal directions and rotation',()=>{assert.equal(pipeConnected(solution,1,1,false),true);assert.equal(pipeConnected([0,0,0,10,5,10,0,0,0],1,1,false),false);assert.equal(rotatePipe(10),5);assert.equal(rotatePipe(5),10);assert.equal(pipeConnected([1,0,0,10,10,10,0,0,0],1,1,true),false);assert.throws(()=>makePipe(()=>9).create(),/INVALID_RANDOM/);assert.throws(()=>pipeDefinition({solution:Array(9).fill(0),entry:1,exit:1,requireAll:false}),/UNSOLVABLE_PIPE/);});
test('1000 seeded pipe challenges are scrambled and retain a solution',()=>{let seed=123456789;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>16)%n;};const def=makePipe(rand);for(let i=0;i<1000;i++){let data=def.create();assert.equal(pipeConnected(data.grid,1,1,false),false);for(let index=0;index<9;index++){let turns=0;while(data.grid[index]!==solution[index]&&turns++<4)data=def.step(data,{type:'ROTATE',index}).data;assert.equal(data.grid[index],solution[index]);}assert.equal(pipeConnected(data.grid,1,1,false),true);}});
const task=(id,owner,type='PIPE',counted=true)=>({id,owner,type,counted});
test('task authority, secret projection, sequential steps and idempotent completion',()=>{const book=new TaskBook({tasks:[task('t','a','PRIVATE'),task('fake','b','PRIVATE',false)],definitions,eligible:()=>true,ttlMs:100});assert.throws(()=>book.begin('b','t',0),/TASK_FORBIDDEN/);const session=book.begin('a','t',0);assert.ok(!JSON.stringify(session).includes('server-only'));assert.throws(()=>book.begin('a','t',1),/TASK_ACTIVE/);assert.throws(()=>book.step('b',session.sessionId,1,{},1),/TASK_SESSION/);assert.throws(()=>book.step('a',session.sessionId,2,{},1),/TASK_SEQUENCE/);let ack=book.step('a',session.sessionId,1,{success:true},1);assert.equal(ack.done,false);assert.throws(()=>book.step('a',session.sessionId,1,{value:'server-only'},2),/TASK_SEQUENCE_CONFLICT/);assert.deepEqual(book.step('a',session.sessionId,1,{success:true},2),ack);ack=book.step('a',session.sessionId,2,{value:'server-only'},2);assert.equal(ack.done,true);assert.throws(()=>book.step('a',session.sessionId,2,{},3),/TASK_SEQUENCE_CONFLICT/);assert.deepEqual(book.step('a',session.sessionId,2,{value:'server-only'},3),ack);assert.deepEqual(book.progress(),{completed:1,total:1});assert.throws(()=>book.begin('a','t',4),/TASK_COMPLETED/);const fake=book.begin('b','fake',5);book.step('b',fake.sessionId,1,{value:'server-only'},6);assert.deepEqual(book.progress(),{completed:1,total:1});});
test('task cancellation, eligibility recheck and exact expiration',()=>{let allowed=true;const book=new TaskBook({tasks:[task('t','a')],definitions,eligible:()=>allowed,ttlMs:10});let s=book.begin('a','t',0);allowed=false;assert.throws(()=>book.step('a',s.sessionId,1,{type:'ROTATE',index:3},1),/TASK_FORBIDDEN/);allowed=true;assert.throws(()=>book.step('a',s.sessionId,1,{type:'ROTATE',index:3},10),/TASK_EXPIRED/);s=book.begin('a','t',10);book.cancelAll();assert.throws(()=>book.step('a',s.sessionId,1,{type:'ROTATE',index:3},11),/TASK_SESSION/);assert.deepEqual(book.progress(),{completed:0,total:1});});
const players=[{id:'a',role:'SOLDIER'},{id:'b',role:'SOLDIER'},{id:'c',role:'SOLDIER'},{id:'g',role:'IMPOSTOR'}];
const policy={actionMs:480000,initialCooldownMs:20,eliminateCooldownMs:60000,taskTtlMs:45000,canEliminate:()=>true,canMeet:()=>true,canTask:p=>p.alive,speakerOrder:ids=>ids,resolveOutcome:cs=>cs[0],clearBodiesOnMeeting:true,revealExile:false,timeoutWinner:'IMPOSTOR',meeting:meetingPolicy};
const makeRound=(over={},tasks=[task('t','a')],roster=players)=>new Round({players:roster,policy:{...policy,...over},tasks,definitions,now:0});
test('round full report-to-exile flow, hidden identities and meeting freeze',()=>{const r=makeRound();assert.equal(r.view('a').self.role,'SOLDIER');assert.ok(!JSON.stringify(r.view('a')).includes('IMPOSTOR'));assert.throws(()=>r.eliminate('a','b',0),/ELIMINATION_FORBIDDEN/);assert.throws(()=>r.eliminate('g','b',19),/ELIMINATION_FORBIDDEN/);r.eliminate('g','b',20);assert.equal(r.view('b').self.alive,false);assert.throws(()=>r.eliminate('g','c',21),/ELIMINATION_FORBIDDEN/);assert.throws(()=>r.meet('a',{kind:'REPORT',bodyId:'unknown'},22),/MEETING_FORBIDDEN/);const s=r.beginTask('a','t',23);r.meet('a',{kind:'REPORT',bodyId:'b'},24);assert.equal(r.view('a').remaining,479976);assert.equal(r.view('b').meeting,null);assert.throws(()=>r.stepTask('a',s.sessionId,1,{type:'ROTATE',index:3},25),/TASK_FORBIDDEN/);r.tick(324);assert.equal(r.view('a').remaining,479976);assert.equal(r.view('a').meeting.phase,'VOTE');r.vote('a','g',325);r.vote('c','g',326);r.vote('g',null,327);assert.equal(r.phase,'ENDED');assert.equal(r.view('a').outcome.winner,'SOLDIER');assert.deepEqual(r.view('a').lastExile,{id:'g'});assert.throws(()=>r.eliminate('g','a',328),/ELIMINATION_FORBIDDEN/);});
test('round meeting overrun charges only post-meeting action time',()=>{const r=makeRound();r.meet('a',{kind:'HALL'},100);r.tick(1000);assert.equal(r.phase,'ACTION');assert.equal(r.view('a').remaining,479600);assert.equal(r.view('a').lastExile,null);});
test('round task solve wins with server actions, not success flag',()=>{const r=makeRound();const s=r.beginTask('a','t',1);assert.throws(()=>r.stepTask('a',s.sessionId,1,{success:true},2),/INVALID_PIPE_ACTION/);for(let i=0;i<3;i++)r.stepTask('a',s.sessionId,i+1,{type:'ROTATE',index:i+3},3+i);assert.equal(r.phase,'ENDED');assert.deepEqual(r.view('a').progress,{completed:1,total:1});assert.equal(r.view('g').outcome.reason,'SOLDIER_TASKS');});
test('round explicit permissions and timeout policy, no implicit parity victory',()=>{const r=makeRound({canMeet:()=>false,canEliminate:()=>false,canTask:()=>false,timeoutWinner:'SOLDIER'});assert.throws(()=>r.meet('a',{kind:'HALL'},0),/MEETING_FORBIDDEN/);assert.throws(()=>r.beginTask('a','t',0),/TASK_FORBIDDEN/);assert.throws(()=>r.eliminate('g','a',20),/ELIMINATION_FORBIDDEN/);r.tick(500000);assert.deepEqual(r.view('a').outcome,{reason:'ACTION_TIMEOUT',winner:'SOLDIER',at:480000});const parity=makeRound({},[],[{id:'a',role:'SOLDIER'},{id:'g',role:'IMPOSTOR'}]);parity.tick(1);assert.equal(parity.phase,'ACTION');parity.eliminate('g','a',20);assert.equal(parity.view('g').outcome.reason,'ALL_SOLDIERS_OUT');});
test('reference data stays evidence-only and rejects invented geometry',()=>{const map=JSON.parse(readFileSync(new URL('../docs/data/map.reference.v0.2.json',import.meta.url),'utf8'));assert.deepEqual(validateReferenceMap(map),{roomCount:8,observedRoutes:7,interiorBranchesPending:['STORAGE','LAB'],geometryReady:false,productionAllowed:false});assert.throws(()=>validateReferenceMap({...map,geometryReady:true}),/INVALID_REFERENCE_STATUS/);assert.throws(()=>validateReferenceMap({...map,doors:[]}),/UNVERIFIED_GEOMETRY/);assert.throws(()=>validateReferenceMap({...map,interiorBranchesPending:[]}),/MISSING_INTERIOR_UNCERTAINTY/);});

test('meeting deadline matrix remains private and resolves only at the exact vote deadline for 2–10 voters',()=>{
 for(let count=2;count<=10;count++){
  const ids=Array.from({length:count},(_,i)=>'p'+i),speakers=[...ids].reverse(),speechMs=10,voteMs=20;
  const resolve=(voters,votes)=>{
   const scores=new Map(voters.map(id=>[id,0]));
   for(const target of votes.values())if(target!==null)scores.set(target,scores.get(target)+1);
   const max=Math.max(...scores.values()),leaders=voters.filter(id=>scores.get(id)===max);
   return max>count/2&&leaders.length===1?leaders[0]:null;
  };
  const policy={speechMs,voteMs,allowSelf:true,allowChange:true,earlyClose:false,resolve};
  const m=new Meeting({voters:ids,speakers,policy,now:0});
  policy.speechMs=999;speakers.reverse();ids.reverse();
  m.tick(count*speechMs);
  assert.equal(m.phase,'VOTE','count '+count);
  const voteStart=count*speechMs,deadline=voteStart+voteMs;
  assert.equal(m.view('p0').deadline,deadline);
  for(const id of Array.from({length:count},(_,i)=>'p'+i)){
   assert.equal(m.view(id).voted,false);
   assert.ok(!Object.hasOwn(m.view(id),'votes'));
  }
  m.vote('p0','p1',voteStart);
  assert.equal(m.view('p0').ownVote,'p1');
  assert.equal(m.view('p1').ownVote,null);
  m.vote('p0','p0',voteStart);
  for(let i=1;i<count;i++)m.vote('p'+i,'p0',voteStart);
  assert.equal(m.phase,'VOTE','earlyClose disabled for count '+count);
  assert.equal(m.view('p0').ownVote,'p0');
  assert.equal(m.view('p1').ownVote,'p0');
  m.tick(deadline-1);assert.equal(m.phase,'VOTE');
  m.tick(deadline);assert.equal(m.phase,'DONE');
  assert.deepEqual(m.result,{exile:'p0',endedAt:deadline});
 }
});

test('task view adapters receive an isolated copy and cannot mutate authoritative challenge state',()=>{
 const definition={
  create:()=>({value:1}),
  view:data=>{const result={value:data.value};data.value=999;return result;},
  step:data=>({data:{value:data.value+1},done:false})
 };
 const book=new TaskBook({tasks:[task('isolated','a','PRIVATE')],definitions:new Map([['PRIVATE',definition]]),eligible:()=>true,ttlMs:100});
 const first=book.begin('a','isolated',0);assert.equal(first.challenge.value,1);
 assert.equal(book.active('a',1).challenge.value,1);
 const next=book.step('a',first.sessionId,1,{type:'ADVANCE'},2);assert.equal(next.challenge.value,2);
 assert.equal(book.active('a',3).challenge.value,2);
});

test('task session expires exactly at TTL and an expired session cannot be revived',()=>{
 const book=new TaskBook({tasks:[task('ttl','a')],definitions:new Map([['PIPE',makePipe()]]),eligible:()=>true,ttlMs:10});
 const first=book.begin('a','ttl',0);
 assert.ok(book.active('a',9));
 assert.equal(book.active('a',10),null);
 assert.throws(()=>book.step('a',first.sessionId,1,{type:'ROTATE',index:3},10),/TASK_EXPIRED/);
 const next=book.begin('a','ttl',10);
 assert.notEqual(next.sessionId,first.sessionId);
 assert.throws(()=>book.step('a',first.sessionId,1,{type:'ROTATE',index:3},10),/TASK_SESSION/);
});

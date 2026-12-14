import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';

function seeded(seed){return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>16)%n;};}
function fixture({random=()=>0,offlineMs=600000,hostTransferMs=15000,graceMs=900000,idleMs=1200000}={}){
 let now=0;
 const rooms=new Rooms({now:()=>now,offlineMs,hostTransferMs,graceMs,idleMs,labFactory:(r,t,o)=>createFixtureMatch(r,t,{...o,random})});
 const host=rooms.create('Host'),all=[host,...Array.from({length:9},(_,i)=>rooms.join(host.state.code,'P'+(i+1)))];
 const ready=()=>all.forEach(p=>rooms.command(p.token,{type:'READY',value:true}));
 const lobby=(p=host)=>rooms.state(p.token);
 const state=p=>rooms.labState(p.token);
 const start=({suite='QUICK',spyMode=false,exileMode='HIDDEN'}={})=>{ready();const l=lobby();const actor=all.find(p=>p.state.self.id===l.host);return rooms.labCommand(actor.token,{type:'LAB_START',generation:l.lab.generation,suite,spyMode,exileMode});};
 const packet=(p,message)=>{const v=state(p);return {type:'LAB_ACTION',generation:v.generation,seq:v.lastSequence+1,message};};
 const send=(p,body)=>rooms.labCommand(p.token,body);
 const act=(p,message)=>send(p,packet(p,message));
 const advance=ms=>{now+=ms;rooms.tickLabs();};
 return {rooms,host,all,ready,lobby,state,start,packet,send,act,advance,now:()=>now};
}
const error=(code)=>e=>e.code===code&&e.status===409;
const identity=p=>p.state.self.id;
function audit(f,{generation,phase,outcome,progress}={}){
 const frames=f.all.map(p=>f.state(p));
 for(const [i,v] of frames.entries()){
  const r=v.state.round;assert.equal(r.self.id,identity(f.all[i]));assert.equal(v.state.spatial.self.id,identity(f.all[i]));
  assert.ok(v.state.spatial.others.every(p=>!Object.hasOwn(p,'role')));
  const json=JSON.stringify(v);
  for(const p of f.all)assert.ok(!json.includes(p.token));
  if(generation!==undefined)assert.equal(v.generation,generation);
  if(phase!==undefined)assert.equal(r.phase,phase);
  if(outcome!==undefined)assert.deepEqual(r.outcome,outcome);
  if(progress!==undefined)assert.deepEqual(r.progress,progress);
 }
 return frames;
}
function solve(f,p,task,{retry=false}={}){
 const begin=f.packet(p,{type:'BEGIN_TASK',taskId:task.id});
 let s=f.send(p,begin).ack;
 assert.deepEqual(f.send(p,begin).ack,s);
 assert.ok(!Object.hasOwn(s.challenge,'answer')&&!Object.hasOwn(s.challenge,'target'));
 if(retry){
  const other=f.all.find(q=>q!==p);assert.ok(!JSON.stringify(f.state(other)).includes(s.sessionId));
  assert.throws(()=>f.act(other,{type:'STEP_TASK',sessionId:s.sessionId,seq:1,action:{type:'CONNECT',left:0,right:0}}),error('TASK_SESSION'));
 }
 function step(action,at=f.now()+100){
  f.advance(at-f.now());
  const body=f.packet(p,{type:'STEP_TASK',sessionId:s.sessionId,seq:s.seq+1,action});
  s=f.send(p,body).ack;
  assert.deepEqual(f.send(p,body).ack,s);
 }
 if(task.type==='WIRE')for(let i=0;i<3;i++)step({type:'CONNECT',left:i,right:s.challenge.right.indexOf(s.challenge.left[i])});
 else if(task.type==='PASSWORD'){
  const middle=s.challenge.clues[0].match(/^中间位是 ([0-9])$/)?.[1],ascending=s.challenge.clues[1]==='首位小于末位';
  const outer=s.challenge.digits.filter(d=>d!==middle).sort((x,y)=>Number(x)-Number(y));
  const answer=ascending?[outer[0],middle,outer[1]]:[outer[1],middle,outer[0]];
  for(const digit of answer)step({type:'DIGIT',index:s.challenge.digits.indexOf(digit)});
  step({type:'CONFIRM'});
 }
 else if(task.type==='PIPE'){const solution=[12,0,0,3,10,12,0,0,3];for(let i=0;i<9&&!s.done;i++)for(let j=0;j<4&&!s.done&&s.challenge.grid[i]!==solution[i];j++)step({type:'ROTATE',index:i});}
 else if(task.type==='BUG_SEARCH'){for(const object of [...s.challenge.objects]){step({type:'SEARCH',object});if(s.done)break;}}
 else if(task.type==='MOTOR'){for(let i=0;i<3;i++){const c=s.challenge,r=c.rings[i],phase=((r.direction*(r.target-r.offset))%1+1)%1,min=f.now()+100;let at=c.start+phase*r.periodMs;if(at<min)at+=Math.ceil((min-at)/r.periodMs)*r.periodMs;step({type:'STOP',ring:i},Math.ceil(at));}}
 else if(task.type==='ARCHIVE')for(let i=0;i<4;i++)step({type:'SLIDE',index:i,value:50});
 else assert.fail('Unknown task '+task.type);
 assert.equal(s.done,true,task.type);
}
for(const spyMode of [false,true])test('ten-seat FULL task victory, seeded challenges, spy='+spyMode,()=>{
 const f=fixture({random:seeded(spyMode?6789:1234)}),g=f.start({suite:'FULL',spyMode}).generation;
 const initial=audit(f,{generation:g,phase:'ACTION',progress:{completed:0,total:spyMode?42:48}});
 assert.equal(initial.filter(v=>v.state.round.self.role==='IMPOSTOR').length,2);
 assert.equal(initial.filter(v=>v.state.round.self.role==='SPY').length,spyMode?1:0);
 const ids=initial.flatMap(v=>v.state.round.tasks.map(t=>t.id));assert.equal(new Set(ids).size,spyMode?43:48);
 if(spyMode){const i=initial.findIndex(v=>v.state.round.self.role==='SPY');solve(f,f.all[i],initial[i].state.round.tasks[0],{retry:true});assert.equal(f.state(f.host).state.round.progress.completed,0);}
 let done=0,total=spyMode?42:48;
 for(const [i,v] of initial.entries())if(v.state.round.self.role==='SOLDIER'){
  for(const task of v.state.round.tasks){solve(f,f.all[i],task,{retry:done===0});done++;const r=f.state(f.all[i]).state.round;assert.deepEqual(r.progress,{completed:done,total});assert.equal(r.phase,done===total?'ENDED':'ACTION');}
 }
 assert.equal(done,total);
 const outcome=f.state(f.host).state.round.outcome;assert.equal(outcome.reason,'SOLDIER_TASKS');assert.equal(outcome.winner,'SOLDIER');
 audit(f,{generation:g,phase:'ENDED',outcome,progress:{completed:total,total}});
});
for(const suite of ['QUICK','FULL','EXTENDED'])for(const spyMode of [false,true])for(const exileMode of ['OPEN','HIDDEN'])test('ten-seat vote victory '+suite+' '+spyMode+' '+exileMode,()=>{
 const f=fixture(),g=f.start({suite,spyMode,exileMode}).generation;
 const initial=audit(f,{generation:g,phase:'ACTION'});
 const enemies=f.all.filter((_,i)=>initial[i].state.round.self.role==='IMPOSTOR'),spy=f.all.find((_,i)=>initial[i].state.round.self.role==='SPY');
 const targets=[...enemies,...(spy?[spy]:[])];
 for(const [i,target] of targets.entries()){
  const alive=f.all.filter(p=>f.state(p).state.round.self.alive);
  const caller=alive.find(p=>p!==target&&f.state(p).state.nearby?.hall);assert.ok(caller);
  const remaining=f.state(caller).state.round.remaining;
  f.act(caller,{type:'MEET',kind:'HALL'});
  assert.equal(f.state(caller).state.round.meeting.phase,'SPEECH');
  f.advance(alive.length*3000);
  const m=f.state(caller).state.round.meeting;assert.equal(m.phase,'VOTE');assert.equal(f.state(caller).state.round.remaining,remaining);
  for(const p of alive)f.act(p,{type:'VOTE',target:p===target?null:identity(target),voteDeadline:m.deadline});
  const views=audit(f,{generation:g,phase:i===targets.length-1?'ENDED':'ACTION'});
  for(const v of views)assert.deepEqual(v.state.round.lastExile,exileMode==='OPEN'?{id:identity(target),role:initial[f.all.indexOf(target)].state.round.self.role}:{id:identity(target)});
  if(spy&&i===1)assert.equal(f.state(spy).state.round.self.promoted,true);
  assert.equal(f.state(target).state.round.self.alive,false);
 }
 const outcome=f.state(f.host).state.round.outcome;assert.equal(outcome.reason,'ALL_IMPOSTORS_OUT');assert.equal(outcome.winner,'SOLDIER');
 audit(f,{generation:g,phase:'ENDED',outcome});
 const old=f.packet(f.all[9],{type:'NOTE',target:identity(f.host),text:'old'});
 f.rooms.labCommand(f.host.token,{type:'LAB_RESET',generation:g});assert.ok(f.lobby().players.every(p=>!p.ready));
 const next=f.start({suite,spyMode,exileMode});assert.equal(next.generation,g+2);assert.equal(f.lobby().lab.lastEnd,null);
 assert.throws(()=>f.send(f.all[9],old),error('LAB_GENERATION'));audit(f,{generation:next.generation,phase:'ACTION'});
});
test('ten-seat timeout and emergency timeout produce stable common settlement',()=>{
 for(const bomb of [false,true]){
  const f=fixture(),g=f.start().generation;
  if(bomb)f.act(f.host,{type:'SABOTAGE',kind:'BOMB'});
  f.advance(bomb?60000:480000);
  const outcome=f.state(f.host).state.round.outcome;
  assert.equal(outcome.reason,bomb?'BOMB_TIMEOUT':'ACTION_TIMEOUT');assert.equal(outcome.winner,'IMPOSTOR');
  audit(f,{generation:g,phase:'ENDED',outcome});f.advance(1000);audit(f,{generation:g,phase:'ENDED',outcome});
 }
});
test('nested task retries reject conflicts without advancing transaction or task sequence',()=>{
 const f=fixture();f.start();const p=f.all[2],task=f.state(p).state.round.tasks[0];
 let s=f.act(p,{type:'BEGIN_TASK',taskId:task.id}).ack;
 const action={type:'CONNECT',left:0,right:s.challenge.right.indexOf(s.challenge.left[0])};
 const step={type:'STEP_TASK',sessionId:s.sessionId,seq:1,action};s=f.act(p,step).ack;
 const before=f.state(p).lastSequence;
 assert.throws(()=>f.act(p,{...step,action:{...action,right:(action.right+1)%3}}),error('TASK_SEQUENCE_CONFLICT'));
 assert.equal(f.state(p).lastSequence,before);
 assert.deepEqual(f.act(p,step).ack,s);
 assert.equal(f.state(p).state.round.activeTask.seq,1);
});
test('ten-seat emergency final receipt conflict, failed begin, then second point resolved',()=>{
 const f=fixture(),g=f.start().generation,west=f.all[2],east=f.all[5];
 f.act(f.host,{type:'SABOTAGE',kind:'BOMB'});
 const defuse=(p,point)=>{
  let s=f.act(p,{type:'BEGIN_DEFUSE',point}).ack;
  const step=(action)=>f.act(p,{type:'STEP_DEFUSE',sessionId:s.sessionId,seq:s.seq+1,action}).ack;
  s=step({type:'TAP'});f.advance(1000);const final={type:'STEP_DEFUSE',sessionId:s.sessionId,seq:s.seq+1,action:{type:'UPDATE'}};s=f.act(p,final).ack;assert.equal(s.done,true);return {s,final};
 };
 const {s,final}=defuse(west,'fixture-west');
 assert.deepEqual(f.state(west).state.round.sabotage.bomb.pending,['fixture-east']);
 assert.throws(()=>f.act(west,{type:'BEGIN_DEFUSE',point:'fixture-west'}),error('DEFUSE_FORBIDDEN'));
 assert.throws(()=>f.act(west,{...final,action:{type:'TAP'}}),error('TASK_SEQUENCE_CONFLICT'));
 assert.deepEqual(f.act(west,final).ack,s);
 defuse(east,'fixture-east');assert.equal(f.state(f.host).state.round.sabotage.bomb,null);
 audit(f,{generation:g,phase:'ACTION',progress:{completed:0,total:8}});
});
test('ten-seat reconnect preserves challenge; expiry aborts only its generation and transfers host',()=>{
 const f=fixture({offlineMs:1000,hostTransferMs:2000,graceMs:10000,idleMs:20000}),g=f.start().generation;
 const p=f.all[2],t=f.state(p).state.round.tasks[0],s=f.act(p,{type:'BEGIN_TASK',taskId:t.id}).ack;
 f.advance(1000);for(const q of f.all.filter(q=>q!==p&&q!==f.host))f.lobby(q);
 assert.equal(f.lobby(f.all[1]).players.find(q=>q.id===identity(p)).connected,false);
 const restored=f.state(p);assert.equal(restored.state.round.activeTask.sessionId,s.sessionId);assert.equal(restored.lastSequence,1);
 for(let i=0;i<10;i++){f.advance(1000);for(const q of f.all.filter(q=>q!==f.host))f.lobby(q);}
 const l=f.lobby(f.all[1]);assert.equal(l.host,identity(f.all[1]));assert.equal(l.players.length,9);assert.deepEqual(l.lab.lastEnd,{generation:g,reason:'PLAYER_EXPIRED'});
 assert.ok(l.players.every(q=>!q.ready));assert.throws(()=>f.rooms.state(f.host.token),e=>e.code==='SESSION_EXPIRED');
 for(const q of f.all.slice(1))f.rooms.command(q.token,{type:'READY',value:true});
 const next=f.rooms.labCommand(f.all[1].token,{type:'LAB_START',generation:l.lab.generation});assert.equal(next.generation,g+2);
 assert.equal(f.state(p).state.round.activeTask,null);assert.equal(f.state(p).lastSequence,0);
});

test('ten-seat task sessions and meeting ballots are private to each authenticated seat',()=>{
 const f=fixture({random:seeded(919)}),g=f.start({suite:'FULL'}).generation;
 const frames=audit(f,{generation:g,phase:'ACTION'});
 const ownerIndex=frames.findIndex(v=>v.state.round.self.role==='SOLDIER'),owner=f.all[ownerIndex];
 const task=frames[ownerIndex].state.round.tasks[0],session=f.act(owner,{type:'BEGIN_TASK',taskId:task.id}).ack;
 const privateFrames=f.all.map(p=>f.state(p));
 const taskIds=privateFrames.map(view=>new Set(view.state.round.tasks.map(task=>task.id)));
 for(const [i,view] of privateFrames.entries()){
  const round=view.state.round;
  if(i===ownerIndex)assert.equal(round.activeTask.sessionId,session.sessionId);
  else{assert.equal(round.activeTask,null);assert.ok(!JSON.stringify(view).includes(session.sessionId));}
  for(let j=0;j<frames.length;j++)if(i!==j)for(const task of frames[j].state.round.tasks)assert.ok(!taskIds[i].has(task.id),'another seat task ID leaked into this seat');
 }
 const living=f.all.filter(p=>f.state(p).state.round.self.alive);
 const caller=living.find(p=>p!==owner&&f.state(p).state.nearby?.hall);assert.ok(caller);
 f.act(caller,{type:'MEET',kind:'HALL'});f.advance(living.length*3000);
 const meeting=f.state(caller).state.round.meeting;assert.equal(meeting.phase,'VOTE');
 assert.equal(f.state(owner).state.round.activeTask,null);
 for(const p of living){
  const ballot=f.state(p).state.round.meeting;
  assert.equal(ballot.voted,false);assert.equal(ballot.ownVote,null);assert.ok(!Object.hasOwn(ballot,'votes'));
 }
 const target=living.find(p=>p!==caller);
 f.act(caller,{type:'VOTE',target:identity(target),voteDeadline:meeting.deadline});
 for(const p of living){
  const ballot=f.state(p).state.round.meeting;
  assert.equal(ballot.voted,p===caller);
  assert.equal(ballot.ownVote,p===caller?identity(target):null);
  assert.ok(!Object.hasOwn(ballot,'votes'));
 }
});

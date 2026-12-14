import test from 'node:test';
import {TaskBook,pipeConnected,rotatePipe} from '../src/tasks.mjs';
import {createLabTaskSuite,fixtureTasks} from '../src/lab-task-suite.mjs';
import {taskName,activeChallenge,taskCommand,pipePorts,motorPhase,displayMeter} from '../public/task-controls.js';
function ok(v,label="assertion failed"){if(!v)throw Error(label);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let yes=false;try{fn();}catch(e){yes=e.message===code;}ok(yes,code);}
function seeded(seed){return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};}
function roundView(type,s){return {phase:"ACTION",self:{alive:true},tasks:[{id:s.taskId,type,completed:false}],activeTask:type==="BOMB_DEFUSE"?null:s,activeDefuse:type==="BOMB_DEFUSE"?s:null};}
function solveTask(type,view,step,now){
 let s=view(),t=now();
 const act=(action,at=now()+100)=>{s=step(s,action,at);return s;};
 if(type==="WIRE"){for(let i=0;i<3;i++)act({type:"CONNECT",left:i,right:s.challenge.right.indexOf(s.challenge.left[i])});}
 else if(type==="PASSWORD"){
  const middle=s.challenge.clues[0].match(/^中间位是 ([0-9])$/)?.[1];
  const ascending=s.challenge.clues[1]==="首位小于末位";
  const outer=s.challenge.digits.filter(d=>d!==middle).sort((a,b)=>Number(a)-Number(b));
  const answer=ascending?[outer[0],middle,outer[1]]:[outer[1],middle,outer[0]];
  for(const digit of answer)act({type:"DIGIT",index:s.challenge.digits.indexOf(digit)});
  act({type:"CONFIRM"});
 }
 else if(type==="PIPE"){const solution=[12,0,0,3,10,12,0,0,3];for(let i=0;i<9&&!s.done;i++)for(let n=0;n<4&&!s.done&&s.challenge.grid[i]!==solution[i];n++)act({type:"ROTATE",index:i});}
 else if(type==="BUG_SEARCH"){for(const object of [...s.challenge.objects]){act({type:"SEARCH",object});if(s.done)break;}}
 else if(type==="MOTOR"){for(let i=0;i<3;i++){const c=s.challenge,r=c.rings[i],min=now()+100,phase=((r.direction*(r.target-r.offset))%1+1)%1;let at=c.start+phase*r.periodMs;if(at<min)at+=Math.ceil((min-at)/r.periodMs)*r.periodMs;act({type:"STOP",ring:i},Math.ceil(at));}}
 else if(type==="ARCHIVE"){for(let i=0;i<4;i++)act({type:"SLIDE",index:i,value:50});}
 else if(type==="BOMB_DEFUSE"){act({type:"TAP"},t);act({type:"UPDATE"},t+1000);}
 else throw Error("UNSUPPORTED_FIXTURE");
 ok(s.done,"failed to solve "+type);return s;
}
test("quick profile preserves old fixture IDs and layout",()=>{const p=createLabTaskSuite({suite:"QUICK",random:()=>0});eq(p.types,["WIRE"]);eq(p.definitions.get("WIRE").view(p.definitions.get("WIRE").create(0)).right,["blue","green","red"]);const f=fixtureTasks([{id:"a",role:"SOLDIER",position:{x:2,z:2}},{id:"g",role:"IMPOSTOR",position:{x:3,z:2}}],"QUICK",p.types);eq(f.tasks,[{id:"fixture-task-0",owner:"a",type:"WIRE",counted:true}]);throws(()=>createLabTaskSuite({suite:"FAKE"}),"INVALID_LAB_SUITE");});
test("full profile includes six ordinary tasks and separate emergency with private ownership",()=>{const p=createLabTaskSuite({suite:"FULL",random:seeded(3)});eq(p.types,["WIRE","PASSWORD","PIPE","BUG_SEARCH","MOTOR","ARCHIVE"]);const f=fixtureTasks([{id:"a",role:"SOLDIER",position:{x:2,z:2}},{id:"b",role:"SOLDIER",position:{x:3,z:2}},{id:"g",role:"IMPOSTOR",position:{x:4,z:2}}],"FULL",p.types);eq(f.tasks.length,12);eq(new Set(f.tasks.map(t=>t.id)).size,12);const book=new TaskBook({tasks:f.tasks,definitions:p.definitions,eligible:()=>true,ttlMs:45000});eq(book.list("a").length,6);eq(book.list("g"),[]);eq(book.progress(),{completed:0,total:12});throws(()=>book.begin("b",book.list("a")[0].id,0),"TASK_FORBIDDEN");});
test("all seven adapters solve using actual TaskBook and client command envelopes",()=>{let now=0;const p=createLabTaskSuite({suite:"FULL",random:seeded(31)});const types=[...p.types,"BOMB_DEFUSE"],defs=new Map([...p.definitions,["BOMB_DEFUSE",p.emergency]]),book=new TaskBook({tasks:types.map(type=>({id:type,owner:"a",type,counted:type!=="BOMB_DEFUSE"})),definitions:defs,eligible:()=>true,ttlMs:45000});
 for(const type of types){let s=book.begin("a",type,now);const old=s;ok(!Object.hasOwn(s.challenge,"answer")&&!Object.hasOwn(s.challenge,"target"),"private answer");solveTask(type,()=>s,(prior,act,at)=>{now=at;const cmd=taskCommand(roundView(type,prior),prior.sessionId,prior.seq,act);ok(cmd,"command "+type);s=book.step("a",cmd.sessionId,cmd.seq,cmd.action,now);eq(taskCommand(roundView(type,s),old.sessionId,old.seq,act),null);return s;},()=>now);now+=100;}eq(book.progress(),{completed:6,total:6});});
test("1000 seeded pipe challenges are nontrivial and solvable",()=>{const p=createLabTaskSuite({suite:"FULL",random:seeded(7)}),def=p.definitions.get("PIPE"),solution=[12,0,0,3,10,12,0,0,3];for(let n=0;n<1000;n++){const d=def.create(0);ok(!pipeConnected(d.grid,0,2,true));for(let i=0;i<9;i++){let turns=0;while(d.grid[i]!==solution[i]&&turns++<4)d.grid[i]=rotatePipe(d.grid[i]);eq(d.grid[i],solution[i]);}ok(pipeConnected(d.grid,0,2,true));}});
test("stale session and sequence, invalid action, meeting and dead player rejected by client",()=>{const s={sessionId:"session",taskId:"t",seq:2,done:false,challenge:{}},r=roundView("WIRE",s);eq(taskCommand(r,"session",2,{type:"CONNECT",left:0,right:1}),{type:"STEP_TASK",sessionId:"session",seq:3,action:{type:"CONNECT",left:0,right:1}});eq(taskCommand(r,"old",2,{type:"CONNECT"}),null);eq(taskCommand(r,"session",1,{type:"CONNECT"}),null);eq(taskCommand(r,"session",2,{type:"TAP"}),null);eq(activeChallenge({...r,phase:"MEETING"}),null);eq(activeChallenge({...r,self:{alive:false}}),null);eq(activeChallenge({...r,activeTask:{...s,done:true}}),null);eq(taskCommand(roundView("BOMB_DEFUSE",s),"session",2,{type:"UPDATE"}).type,"STEP_DEFUSE");});
test("display time is wrapped and meter dwell stays server-confirmed",()=>{eq(pipePorts(12),[4,8]);eq(pipePorts(0),[]);throws(()=>pipePorts(16),"INVALID_PIPE_MASK");eq(motorPhase({periodMs:1000,offset:.25,direction:1},100,1100),.25);eq(motorPhase({periodMs:1000,offset:0,direction:-1},0,250),.75);eq(displayMeter({value:.6,at:100,decayPerMs:.001,dwell:100,dwellMs:500,slot:2},200),{value:.5,lo:.5,hi:.75,confirmedDwell:100,requiredDwell:500});eq(taskName("UNKNOWN"),"未知任务");});
test("meter exact deadline completes but one millisecond early does not",()=>{const {emergency:d}=createLabTaskSuite({suite:"FULL"});let a=d.step(d.create(0),{type:"TAP"},0).data;ok(d.step(a,{type:"UPDATE"},1000).done);a=d.step(d.create(0),{type:"TAP"},0).data;ok(!d.step(a,{type:"UPDATE"},999).done);});

test("password challenge clues uniquely determine an answer without disclosing the full code",()=>{
 const p=createLabTaskSuite({suite:"FULL",random:seeded(991)});
 const def=p.definitions.get("PASSWORD");
 const permutations=values=>{
  if(values.length<2)return [values];
  return values.flatMap((v,i)=>permutations([...values.slice(0,i),...values.slice(i+1)]).map(rest=>[v,...rest]));
 };
 for(let n=0;n<1000;n++){
  const data=def.create(n),view=def.view(data);
  ok(!Object.hasOwn(view,"answer"));
  ok(view.clues.length===2&&!view.clues.join(" ").includes(data.answer.join("")));
  const middle=view.clues[0].match(/^中间位是 ([0-9])$/)?.[1];
  const ascending=view.clues[1]==="首位小于末位";
  const candidates=permutations(view.digits).filter(code=>code[1]===middle&&(ascending?Number(code[0])<Number(code[2]):Number(code[0])>Number(code[2])));
  eq(candidates.length,1);
  eq(candidates[0],data.answer);
 }
});

test("1000 seeded FULL profiles preserve all seven task challenge invariants",()=>{
 const permutations=values=>values.length<2?[values]:values.flatMap((v,i)=>permutations([...values.slice(0,i),...values.slice(i+1)]).map(rest=>[v,...rest]));
 for(let seed=0;seed<1000;seed++){
  const p=createLabTaskSuite({suite:"FULL",random:seeded(seed)});
  const wire=p.definitions.get("WIRE"),w=wire.view(wire.create(seed));
  ok(w.left.length===3&&w.right.length===3&&new Set(w.left).size===3&&new Set(w.right).size===3);
  eq([...w.left].sort(),[...w.right].sort());eq(w.links,[null,null,null]);
  const password=p.definitions.get("PASSWORD"),pd=password.create(seed),pv=password.view(pd);
  const middle=pv.clues[0].match(/^中间位是 ([0-9])$/)?.[1],ascending=pv.clues[1]==="首位小于末位";
  const solutions=permutations(pv.digits).filter(code=>code[1]===middle&&(ascending?Number(code[0])<Number(code[2]):Number(code[0])>Number(code[2])));
  eq(solutions.length,1);eq(solutions[0],pd.answer);ok(!pv.clues.join(" ").includes(pd.answer.join("")));
  const search=p.definitions.get("BUG_SEARCH"),sd=search.create(seed),sv=search.view(sd);
  ok(sv.objects.length===3&&new Set(sv.objects).size===3&&sv.objects.includes(sd.target)&&!Object.hasOwn(sv,"target"));
  const motor=p.definitions.get("MOTOR"),md=motor.create(seed),mv=motor.view(md);
  ok(mv.rings.length===3&&mv.index===0&&mv.rings.every(r=>r.periodMs>=200&&r.offset>=0&&r.offset<1&&r.target>=0&&r.target<1));
  const archive=p.definitions.get("ARCHIVE"),av=archive.view(archive.create(seed));
  ok(av.values.length===4&&av.values.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&av.center===50);
  const pipe=p.definitions.get("PIPE"),pv2=pipe.view(pipe.create(seed));
  ok(pv2.grid.length===9&&!pipeConnected(pv2.grid,pv2.entry,pv2.exit,true));
  const bomb=p.emergency.view(p.emergency.create(seed));
  ok(bomb.slot>=0&&bomb.slot<=3&&bomb.dwellMs>0&&bomb.decayPerMs>0);
 }
});

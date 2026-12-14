import test from 'node:test';
import {Round} from '../src/round.mjs';
function ok(value){if(!value)throw new Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,expected){let match=false;try{fn();}catch(e){match=expected instanceof RegExp?expected.test(e.message):e.message===expected;}ok(match);}
function roundFixture(over={},sabotage={},players=[{id:"a",role:"SOLDIER"},{id:"b",role:"SOLDIER"},{id:"g",role:"IMPOSTOR"},{id:"h",role:"IMPOSTOR"}]){
 const resolve=(ids,votes)=>{const scores=new Map(ids.map(id=>[id,0]));for(const v of votes.values())if(v!==null)scores.set(v,scores.get(v)+1);const max=Math.max(...scores.values());const leaders=ids.filter(id=>scores.get(id)===max);return max>=2&&leaders.length===1?leaders[0]:null;};
 const policy={actionMs:480000,initialCooldownMs:0,eliminateCooldownMs:60000,taskTtlMs:45000,canEliminate:()=>true,canMeet:()=>true,canTask:p=>p.alive,speakerOrder:ids=>ids,resolveOutcome:cs=>cs[0],clearBodiesOnMeeting:true,revealExile:false,timeoutWinner:"IMPOSTOR",meeting:{speechMs:100,voteMs:100,allowSelf:false,allowChange:false,earlyClose:true,resolve},sabotage:{initialMs:0,cooldownMs:90000,bombMs:60000,smokeMs:12000,taskTtlMs:90000,meetingClock:"PAUSE",blockMeetingDuringBomb:false,endSmokeOnMeeting:true,selectBombPoints:()=>["p1","p2"],canSabotage:()=>true,canDefuse:()=>true,bombDefinition:{create:()=>({answer:"answer",attempts:0}),view:d=>({attempts:d.attempts}),step:(d,a)=>({data:{...d,attempts:d.attempts+1},done:a?.code===d.answer})},...sabotage},...over};
 return new Round({players,policy,tasks:[],definitions:new Map(),now:0});
}
test("bomb uses two server-selected points, private shared cooldown and verified defuse",()=>{
 const r=roundFixture();throws(()=>r.sabotage("a","BOMB",0),"SABOTAGE_FORBIDDEN");r.sabotage("g","BOMB",0);eq(r.view("a").sabotage.bomb,{pending:["p1","p2"],remainingMs:60000});ok(!Object.hasOwn(r.view("a").sabotage,"cooldownMs"));eq(r.view("h").sabotage.cooldownMs,90000);throws(()=>r.sabotage("h","SMOKE",1),"SABOTAGE_FORBIDDEN");throws(()=>r.beginDefuse("g","p1",2),"DEFUSE_FORBIDDEN");throws(()=>r.beginDefuse("a","forged",2),"DEFUSE_FORBIDDEN");const s=r.beginDefuse("a","p1",2);ok(!JSON.stringify(s).includes("answer"));let ack=r.stepDefuse("a",s.sessionId,1,{success:true},3);ok(!ack.done);ack=r.stepDefuse("a",s.sessionId,2,{code:"answer"},4);ok(ack.done);throws(()=>r.stepDefuse("a",s.sessionId,2,{},5),"TASK_SEQUENCE_CONFLICT");eq(r.stepDefuse("a",s.sessionId,2,{code:"answer"},5),ack);eq(r.view("a").sabotage.bomb.pending,["p2"]);const b=r.beginDefuse("b","p2",6);r.stepDefuse("b",b.sessionId,1,{code:"answer"},7);eq(r.view("a").sabotage.bomb,null);eq(r.view("a").progress,{completed:0,total:0});r.tick(90000);r.sabotage("h","SMOKE",90000);eq(r.view("a").sabotage.smokeMs,12000);
});
test("bomb expiry precedes later action timeout and exact defuse deadline",()=>{
 const r=roundFixture();r.sabotage("g","BOMB",0);const s=r.beginDefuse("a","p1",1);r.stepDefuse("a",s.sessionId,1,{code:"answer"},2);const b=r.beginDefuse("b","p2",3);throws(()=>r.stepDefuse("b",b.sessionId,1,{code:"answer"},60000),"DEFUSE_FORBIDDEN");eq(r.view("a").outcome,{reason:"BOMB_TIMEOUT",winner:"IMPOSTOR",at:60000});
 const q=roundFixture({actionMs:60000});q.sabotage("g","BOMB",0);q.tick(100000);eq(q.view("a").outcome.reason,"ACTION_TIMEOUT");
});
test("explicit bomb-meeting policy supports block, pause, and continue",()=>{
 const blocked=roundFixture({}, {blockMeetingDuringBomb:true});blocked.sabotage("g","BOMB",0);throws(()=>blocked.meet("a",{kind:"HALL"},1),"MEETING_FORBIDDEN");
 const paused=roundFixture();paused.sabotage("g","BOMB",0);paused.meet("a",{kind:"HALL"},100);paused.tick(600);eq(paused.phase,"ACTION");eq(paused.view("a").sabotage.bomb.remainingMs,59900);paused.tick(60500);eq(paused.view("a").outcome.at,60500);
 const ongoing=roundFixture({}, {meetingClock:"CONTINUE",bombMs:200});ongoing.sabotage("g","BOMB",0);ongoing.meet("a",{kind:"HALL"},100);ongoing.tick(1000);eq(ongoing.view("a").outcome,{reason:"BOMB_TIMEOUT",winner:"IMPOSTOR",at:200});eq(ongoing.view("a").meeting,null);
});
test("spy initial isolation, non-counting tasks, promotion and post-promotion cooldown",()=>{
 const r=roundFixture({spy:{promotionCooldownMs:10}}, {}, [{id:"a",role:"SOLDIER"},{id:"b",role:"SOLDIER"},{id:"g",role:"IMPOSTOR"},{id:"s",role:"SPY"}]);
 ok(!JSON.stringify(r.view("g")).includes("SPY"));eq(r.view("s").self.promoted,false);throws(()=>r.eliminate("s","a",0),"ELIMINATION_FORBIDDEN");throws(()=>r.eliminate("g","s",0),"ELIMINATION_FORBIDDEN");throws(()=>r.sabotage("s","BOMB",0),"SABOTAGE_FORBIDDEN");
 r.meet("a",{kind:"HALL"},0);r.tick(400);r.vote("a","g",401);r.vote("b","g",402);r.vote("g",null,403);r.vote("s","a",404);eq(r.phase,"ACTION");eq(r.view("s").self.promoted,true);throws(()=>r.eliminate("s","a",413),"ELIMINATION_FORBIDDEN");r.eliminate("s","a",414);eq(r.view("a").self.alive,false);
});
test("defuse task eligibility is rechecked and concurrent completion cannot double count",()=>{
 let allowed=true;const r=roundFixture({}, {canDefuse:()=>allowed});r.sabotage("g","BOMB",0);const a=r.beginDefuse("a","p1",1),b=r.beginDefuse("b","p1",2);allowed=false;throws(()=>r.stepDefuse("a",a.sessionId,1,{code:"answer"},3),"TASK_FORBIDDEN");allowed=true;r.stepDefuse("a",a.sessionId,1,{code:"answer"},4);throws(()=>r.stepDefuse("b",b.sessionId,1,{code:"answer"},5),"TASK_FORBIDDEN");eq(r.view("b").sabotage.bomb.pending,["p2"]);
});

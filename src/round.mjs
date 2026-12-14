import {Meeting} from './meeting.mjs';
import {TaskBook} from './tasks.mjs';
const ensure = (ok,code)=>{if(!ok)throw new Error(code);};
// Isolated standard-mode domain engine. Not wired to public START. No implicit
// original-game policy: geometry, eligibility, order, tie and outcome are adapters.
export class Round {
  #players; #policy; #book; #phase='ACTION'; #now; #remaining; #meeting=null; #outcome=null; #bodies=new Set(); #lastExile=null;
  constructor({players,policy,tasks,definitions,now}) {
    ensure(Array.isArray(players)&&players.length>=2&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==='string'&&p.id&&['SOLDIER','IMPOSTOR'].includes(p.role))&&new Set(players.map(p=>p.role)).size===2,'INVALID_PLAYERS');
    ensure(policy&&['actionMs','initialCooldownMs','eliminateCooldownMs','taskTtlMs'].every(k=>Number.isSafeInteger(policy[k])&&policy[k]>=0)&&policy.actionMs>0&&policy.taskTtlMs>0&&['canEliminate','canMeet','canTask','speakerOrder','resolveOutcome'].every(k=>typeof policy[k]==='function')&&typeof policy.clearBodiesOnMeeting==='boolean'&&typeof policy.revealExile==='boolean'&&['SOLDIER','IMPOSTOR'].includes(policy.timeoutWinner),'INVALID_ROUND_POLICY');
    ensure(Number.isFinite(now),'INVALID_TIME'); this.#policy={...policy,meeting:{...policy.meeting}}; this.#now=now; this.#remaining=policy.actionMs;
    this.#players=new Map(players.map(p=>[p.id,{id:p.id,role:p.role,alive:true,readyAt:now+policy.initialCooldownMs}]));
    ensure(Array.isArray(tasks)&&tasks.every(t=>this.#players.has(t.owner)&&(!t.counted||this.#players.get(t.owner).role==='SOLDIER')),'INVALID_TASK_OWNERS');
    this.#book=new TaskBook({tasks,definitions,ttlMs:policy.taskTtlMs,eligible:(id,t,at)=>this.#phase==='ACTION'&&this.#policy.canTask(this.#actor(id),t,at)===true});
  }
  get phase(){return this.#phase;}
  #actor(id){const p=this.#players.get(id);ensure(p,'UNKNOWN_PLAYER');return {...p};}
  #living(){return [...this.#players.values()].filter(p=>p.alive);}
  #finishIfNeeded(at){
    const living=this.#living(), progress=this.#book.progress(), candidates=[];
    if(progress.total>0&&progress.completed===progress.total)candidates.push('SOLDIER_TASKS');
    if(!living.some(p=>p.role==='IMPOSTOR'))candidates.push('ALL_IMPOSTORS_OUT');
    if(!living.some(p=>p.role==='SOLDIER'))candidates.push('ALL_SOLDIERS_OUT');
    if(this.#remaining===0)candidates.push('ACTION_TIMEOUT');
    if(!candidates.length)return;
    const selected=this.#policy.resolveOutcome([...candidates]);ensure(candidates.includes(selected),'INVALID_OUTCOME');
    this.#outcome={reason:selected,winner:['SOLDIER_TASKS','ALL_IMPOSTORS_OUT'].includes(selected)?'SOLDIER':selected==='ACTION_TIMEOUT'?this.#policy.timeoutWinner:'IMPOSTOR',at};this.#phase='ENDED';this.#book.cancelAll();
  }
  tick(now){
    ensure(Number.isFinite(now)&&now>=this.#now,'INVALID_TIME');
    if(this.#phase==='MEETING'){
      const result=this.#meeting.tick(now);
      if(result){
        if(result.exile!==null){const p=this.#players.get(result.exile);p.alive=false;this.#lastExile={id:p.id,...(this.#policy.revealExile?{role:p.role}:{})};}else this.#lastExile=null;
        if(this.#policy.clearBodiesOnMeeting)this.#bodies.clear();
        this.#meeting=null;this.#phase='ACTION';this.#now=result.endedAt;this.#finishIfNeeded(result.endedAt);
      }
    }
    if(this.#phase==='ACTION'){
      const deadline=this.#now+this.#remaining;
      this.#remaining=Math.max(0,this.#remaining-(now-this.#now));
      this.#finishIfNeeded(Math.min(now,deadline));
    }
    this.#now=now;
  }
  eliminate(actor,target,now){
    this.tick(now);const a=this.#actor(actor),b=this.#actor(target);
    ensure(this.#phase==='ACTION'&&a.alive&&b.alive&&a.role==='IMPOSTOR'&&b.role==='SOLDIER'&&now>=a.readyAt&&this.#policy.canEliminate(a,b,now)===true,'ELIMINATION_FORBIDDEN');
    this.#players.get(target).alive=false;this.#players.get(actor).readyAt=now+this.#policy.eliminateCooldownMs;this.#bodies.add(target);this.#book.cancel(target);this.#finishIfNeeded(now);
  }
  meet(actor,source,now){
    this.tick(now);const a=this.#actor(actor);
    ensure(this.#phase==='ACTION'&&a.alive&&source&&['HALL','REPORT'].includes(source.kind)&&(source.kind!=='REPORT'||this.#bodies.has(source.bodyId))&&this.#policy.canMeet(a,{...source},now)===true,'MEETING_FORBIDDEN');
    const voters=this.#living().map(p=>p.id);const speakers=this.#policy.speakerOrder([...voters],actor);
    const meeting=new Meeting({voters,speakers,policy:this.#policy.meeting,now});
    this.#book.cancelAll();this.#meeting=meeting;this.#phase='MEETING';
  }
  vote(actor,target,now){this.tick(now);ensure(this.#phase==='MEETING','VOTE_FORBIDDEN');this.#meeting.vote(actor,target,now);this.tick(now);}
  beginTask(actor,id,now){this.tick(now);ensure(this.#phase==='ACTION','TASK_FORBIDDEN');return this.#book.begin(actor,id,now);}
  stepTask(actor,session,seq,action,now){this.tick(now);ensure(this.#phase==='ACTION','TASK_FORBIDDEN');const ack=this.#book.step(actor,session,seq,action,now);this.#finishIfNeeded(now);return ack;}
  view(actor){
    const p=this.#actor(actor);
    return {phase:this.#phase,remaining:this.#remaining,progress:this.#book.progress(),self:{id:p.id,role:p.role,alive:p.alive,...(p.role==='IMPOSTOR'?{readyAt:p.readyAt}:{})},tasks:this.#book.list(actor),
      meeting:this.#meeting&&p.alive?this.#meeting.view(actor):null,lastExile:this.#lastExile&&{...this.#lastExile},outcome:this.#outcome&&{...this.#outcome}};
  }
}

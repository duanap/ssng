// Isolated domain engine, not wired to public START. Optional skill/spy policies must be supplied explicitly.
import {Meeting} from './meeting.mjs';
import {TaskBook} from './tasks.mjs';
import {Sabotage} from './sabotage.mjs';
function ensure(ok,code){if(!ok)throw new Error(code);}
export class Round {
  #players;#policy;#book;#phase="ACTION";#now;#remaining;#meeting=null;#outcome=null;#bodies=new Set();#lastExile=null;#skills=null;
  constructor({players,policy,tasks,definitions,now}){
    ensure(Array.isArray(players)&&players.length>=2&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==="string"&&p.id&&["SOLDIER","IMPOSTOR","SPY"].includes(p.role))&&players.some(p=>p.role==="SOLDIER")&&players.some(p=>p.role==="IMPOSTOR"),"INVALID_PLAYERS");
    ensure(policy&&["actionMs","initialCooldownMs","eliminateCooldownMs","taskTtlMs"].every(k=>Number.isSafeInteger(policy[k])&&policy[k]>=0)&&policy.actionMs>0&&policy.taskTtlMs>0&&["canEliminate","canMeet","canTask","speakerOrder","resolveOutcome"].every(k=>typeof policy[k]==="function")&&typeof policy.clearBodiesOnMeeting==="boolean"&&typeof policy.revealExile==="boolean"&&["SOLDIER","IMPOSTOR"].includes(policy.timeoutWinner),"INVALID_ROUND_POLICY");
    const spies=players.filter(p=>p.role==="SPY");
    ensure(!spies.length||(spies.length===1&&policy.spy&&Number.isSafeInteger(policy.spy.promotionCooldownMs)&&policy.spy.promotionCooldownMs>=0),"INVALID_SPY_POLICY");
    ensure(Number.isFinite(now),"INVALID_TIME");this.#policy={...policy,meeting:{...policy.meeting},spy:policy.spy&&{...policy.spy}};this.#now=now;this.#remaining=policy.actionMs;
    this.#players=new Map(players.map(p=>[p.id,{id:p.id,role:p.role,alive:true,readyAt:now+policy.initialCooldownMs,...(p.role==="SPY"?{promoted:false}:{})}]));
    ensure(Array.isArray(tasks)&&tasks.every(t=>this.#players.has(t.owner)&&(!t.counted||this.#players.get(t.owner).role==="SOLDIER")),"INVALID_TASK_OWNERS");
    this.#book=new TaskBook({tasks,definitions,ttlMs:policy.taskTtlMs,eligible:(id,t,at)=>this.#phase==="ACTION"&&this.#policy.canTask(this.#actor(id),t,at)===true});
    if(policy.sabotage){
      ensure(typeof policy.sabotage.canDefuse==="function","INVALID_SABOTAGE_POLICY");
      this.#skills=new Sabotage({policy:policy.sabotage,soldiers:players.filter(p=>p.role==="SOLDIER").map(p=>p.id),eligible:(id,point,at)=>{const p=this.#actor(id);return this.#phase==="ACTION"&&p.alive&&p.role==="SOLDIER"&&policy.sabotage.canDefuse(p,point,at)===true;}});
    }
  }
  get phase(){return this.#phase;}
  #actor(id){const p=this.#players.get(id);ensure(p,"UNKNOWN_PLAYER");return {...p};}
  #living(){return [...this.#players.values()].filter(p=>p.alive);}
  #active(p){return p.role==="IMPOSTOR"||p.role==="SPY"&&p.promoted;}
  #promote(at){
    const living=this.#living();
    if(!living.some(p=>p.role==="IMPOSTOR"))for(const p of living)if(p.role==="SPY"&&!p.promoted){p.promoted=true;p.readyAt=at+this.#policy.spy.promotionCooldownMs;}
  }
  #finishIfNeeded(at){
    this.#promote(at);
    const living=this.#living(),progress=this.#book.progress(),candidates=[];
    if(progress.total>0&&progress.completed===progress.total)candidates.push("SOLDIER_TASKS");
    if(!living.some(p=>p.role!=="SOLDIER"))candidates.push("ALL_IMPOSTORS_OUT");
    if(!living.some(p=>p.role==="SOLDIER"))candidates.push("ALL_SOLDIERS_OUT");
    if(this.#remaining===0)candidates.push("ACTION_TIMEOUT");
    if(this.#skills?.expired)candidates.push("BOMB_TIMEOUT");
    if(!candidates.length)return;
    const selected=this.#policy.resolveOutcome([...candidates]);ensure(candidates.includes(selected),"INVALID_OUTCOME");
    this.#outcome={reason:selected,winner:["SOLDIER_TASKS","ALL_IMPOSTORS_OUT"].includes(selected)?"SOLDIER":selected==="ACTION_TIMEOUT"?this.#policy.timeoutWinner:"IMPOSTOR",at};this.#phase="ENDED";this.#meeting=null;this.#book.cancelAll();this.#skills?.end();
  }
  tick(now){
    ensure(Number.isFinite(now)&&now>=this.#now,"INVALID_TIME");
    if(this.#phase==="MEETING"){
      const elapsed=this.#skills?.meetingClock==="CONTINUE",limit=elapsed?Math.min(now,this.#now+this.#skills.bombRemaining):now;
      const result=this.#meeting.tick(limit),until=result?.endedAt??limit;
      if(elapsed)this.#skills.advance(until-this.#now);
      this.#now=until;
      if(result){
        if(result.exile!==null){const p=this.#players.get(result.exile);p.alive=false;this.#lastExile={id:p.id,...(this.#policy.revealExile?{role:p.role}:{})};}else this.#lastExile=null;
        if(this.#policy.clearBodiesOnMeeting)this.#bodies.clear();
        this.#meeting=null;this.#phase="ACTION";
      }
      this.#finishIfNeeded(until);
    }
    if(this.#phase==="ACTION"){
      const dt=Math.min(now-this.#now,this.#remaining,this.#skills?.bombRemaining??Infinity);
      this.#remaining-=dt;this.#skills?.advance(dt);this.#now+=dt;this.#finishIfNeeded(this.#now);
    }
    this.#now=now;
  }
  eliminate(actor,target,now){
    this.tick(now);const a=this.#actor(actor),b=this.#actor(target);
    ensure(this.#phase==="ACTION"&&a.alive&&b.alive&&this.#active(a)&&b.role==="SOLDIER"&&now>=a.readyAt&&this.#policy.canEliminate(a,b,now)===true,"ELIMINATION_FORBIDDEN");
    this.#players.get(target).alive=false;this.#players.get(actor).readyAt=now+this.#policy.eliminateCooldownMs;this.#bodies.add(target);this.#book.cancel(target);this.#skills?.cancel(target);this.#finishIfNeeded(now);
  }
  meet(actor,source,now){
    this.tick(now);const a=this.#actor(actor);
    ensure(this.#phase==="ACTION"&&a.alive&&(!this.#skills||this.#skills.meetingAllowed)&&source&&["HALL","REPORT"].includes(source.kind)&&(source.kind!=="REPORT"||this.#bodies.has(source.bodyId))&&this.#policy.canMeet(a,{...source},now)===true,"MEETING_FORBIDDEN");
    const voters=this.#living().map(p=>p.id),speakers=this.#policy.speakerOrder([...voters],actor),meeting=new Meeting({voters,speakers,policy:this.#policy.meeting,now});
    this.#book.cancelAll();this.#skills?.onMeeting();this.#meeting=meeting;this.#phase="MEETING";
  }
  vote(actor,target,now){this.tick(now);ensure(this.#phase==="MEETING","VOTE_FORBIDDEN");this.#meeting.vote(actor,target,now);this.tick(now);}
  beginTask(actor,id,now){this.tick(now);ensure(this.#phase==="ACTION","TASK_FORBIDDEN");return this.#book.begin(actor,id,now);}
  stepTask(actor,session,seq,action,now){this.tick(now);ensure(this.#phase==="ACTION","TASK_FORBIDDEN");const ack=this.#book.step(actor,session,seq,action,now);this.#finishIfNeeded(now);return ack;}
  sabotage(actor,kind,now){this.tick(now);const a=this.#actor(actor);ensure(this.#phase==="ACTION"&&a.alive&&this.#active(a)&&this.#skills,"SABOTAGE_FORBIDDEN");this.#skills.start(a,kind,now);}
  beginDefuse(actor,point,now){this.tick(now);ensure(this.#phase==="ACTION"&&this.#skills,"DEFUSE_FORBIDDEN");return this.#skills.begin(actor,point,now);}
  stepDefuse(actor,session,seq,action,now){this.tick(now);ensure(this.#phase==="ACTION"&&this.#skills,"DEFUSE_FORBIDDEN");return this.#skills.step(actor,session,seq,action,now);}
  view(actor){
    const p=this.#actor(actor),active=this.#active(p);
    return {phase:this.#phase,remaining:this.#remaining,progress:this.#book.progress(),self:{id:p.id,role:p.role,alive:p.alive,...(p.role==="SPY"?{promoted:p.promoted}:{}),...(active?{readyAt:p.readyAt}:{})},tasks:this.#book.list(actor),meeting:this.#meeting&&p.alive?this.#meeting.view(actor):null,lastExile:this.#lastExile&&{...this.#lastExile},outcome:this.#outcome&&{...this.#outcome},...(this.#skills?{sabotage:this.#skills.view(active&&p.alive)}:{})};
  }
}

// Isolated domain engine, not wired to public START. Optional skill/spy policies must be supplied explicitly.
import {Meeting} from './meeting.mjs';
import {TaskBook} from './tasks.mjs';
import {Sabotage} from './sabotage.mjs';
function ensure(ok,code){if(!ok)throw new Error(code);}
export class Round {
  #players;#policy;#book;#phase="ACTION";#now;#remaining;#meeting=null;#outcome=null;#bodies=new Set();#lastExile=null;#skills=null;#pistol=null;#inspection=null;
  constructor({players,policy,tasks,definitions,now}){
    ensure(Array.isArray(players)&&players.length>=2&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==="string"&&p.id&&["SOLDIER","IMPOSTOR","SPY"].includes(p.role))&&players.some(p=>p.role==="SOLDIER")&&players.some(p=>p.role==="IMPOSTOR"),"INVALID_PLAYERS");
    ensure(policy&&["actionMs","initialCooldownMs","eliminateCooldownMs","taskTtlMs"].every(k=>Number.isSafeInteger(policy[k])&&policy[k]>=0)&&policy.actionMs>0&&policy.taskTtlMs>0&&["canEliminate","canMeet","canTask","speakerOrder","resolveOutcome"].every(k=>typeof policy[k]==="function")&&typeof policy.clearBodiesOnMeeting==="boolean"&&typeof policy.revealExile==="boolean"&&["SOLDIER","IMPOSTOR"].includes(policy.timeoutWinner),"INVALID_ROUND_POLICY");
    const spies=players.filter(p=>p.role==="SPY");
    ensure(!spies.length||(spies.length===1&&policy.spy&&Number.isSafeInteger(policy.spy.promotionCooldownMs)&&policy.spy.promotionCooldownMs>=0),"INVALID_SPY_POLICY");
    ensure(Number.isFinite(now),"INVALID_TIME");this.#policy={...policy,meeting:{...policy.meeting},spy:policy.spy&&{...policy.spy}};this.#now=now;this.#remaining=policy.actionMs;
    this.#players=new Map(players.map(p=>[p.id,{id:p.id,role:p.role,alive:true,readyAt:now+policy.initialCooldownMs,...(p.role==="SPY"?{promoted:false}:{})}]));
    ensure(Array.isArray(tasks)&&tasks.every(t=>this.#players.has(t.owner)&&(!t.counted||this.#players.get(t.owner).role==="SOLDIER")),"INVALID_TASK_OWNERS");
    this.#book=new TaskBook({tasks,definitions,ttlMs:policy.taskTtlMs,eligible:(id,t,at)=>this.#phase==="ACTION"&&this.#policy.canTask(this.#actor(id),t,at)===true});
    if(policy.pistol){
      ensure(typeof policy.pistol.unlock==='function'&&typeof policy.pistol.canPickup==='function'&&typeof policy.pistol.canFire==='function'&&typeof policy.pistol.allowFriendly==='boolean','INVALID_PISTOL_POLICY');
      this.#pistol={policy:{...policy.pistol},unlocked:false,holder:null,spent:false};
    }
    if(policy.inspection){
      const p=policy.inspection;
      ensure(['DISCOVER','REPORT'].includes(p.grantOn)&&typeof p.canGrant==='function'&&typeof p.canInspect==='function'&&typeof p.reveal==='function'&&typeof p.expireOnMeetingEnd==='boolean','INVALID_INSPECTION_POLICY');
      this.#inspection={policy:{...p},granted:new Map(),credits:new Map(),results:new Map()};
    }
    if(policy.sabotage){
      ensure(typeof policy.sabotage.canDefuse==="function","INVALID_SABOTAGE_POLICY");
      this.#skills=new Sabotage({policy:policy.sabotage,soldiers:players.filter(p=>p.role==="SOLDIER").map(p=>p.id),eligible:(id,point,at)=>{const p=this.#actor(id);return this.#phase==="ACTION"&&p.alive&&p.role==="SOLDIER"&&policy.sabotage.canDefuse(p,point,at)===true;}});
    }
  }
  get phase(){return this.#phase;}
  // Internal lightweight roster state; no role, task challenge, ballot or
  // private inspection projection is needed for connection/voice sync.
  presence(){return {phase:this.#phase,speaker:this.#meeting?.speaker??null,players:[...this.#players.values()].map(p=>({id:p.id,alive:p.alive}))};}
  #actor(id){const p=this.#players.get(id);ensure(p,"UNKNOWN_PLAYER");return {...p};}
  #living(){return [...this.#players.values()].filter(p=>p.alive);}
  #active(p){return p.role==="IMPOSTOR"||p.role==="SPY"&&p.promoted;}
  #promote(at){
    const living=this.#living();
    if(!living.some(p=>p.role==="IMPOSTOR"))for(const p of living)if(p.role==="SPY"&&!p.promoted){p.promoted=true;p.readyAt=at+this.#policy.spy.promotionCooldownMs;}
  }
  #markOut(id,body){
    this.#players.get(id).alive=false;
    if(body)this.#bodies.add(id);
    this.#book.cancel(id);this.#skills?.cancel(id);
    if(this.#pistol?.holder===id){this.#pistol.holder=null;this.#pistol.spent=true;}
    this.#inspection?.credits.delete(id);
  }
  #unlockPistol(){
    if(this.#pistol&&!this.#pistol.unlocked&&this.#pistol.policy.unlock(this.#book.progress())===true)this.#pistol.unlocked=true;
  }
  #grantInspection(actor,bodyId,source,now){
    const x=this.#inspection;
    if(!x||x.policy.grantOn!==source||!this.#bodies.has(bodyId)||x.policy.canGrant(this.#actor(actor),bodyId,now)!==true)return;
    let seen=x.granted.get(actor);
    if(!seen){seen=new Set();x.granted.set(actor,seen);}
    if(seen.has(bodyId))return;
    seen.add(bodyId);x.credits.set(actor,(x.credits.get(actor)??0)+1);
  }
  #finishIfNeeded(at){
    this.#promote(at);this.#unlockPistol();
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
        if(result.exile!==null){const p=this.#players.get(result.exile);this.#markOut(p.id,false);this.#lastExile={id:p.id,...(this.#policy.revealExile?{role:p.role}:{})};}else this.#lastExile=null;
        if(this.#policy.clearBodiesOnMeeting)this.#bodies.clear();
        if(this.#inspection?.policy.expireOnMeetingEnd)this.#inspection.credits.clear();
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
    this.#markOut(target,true);this.#players.get(actor).readyAt=now+this.#policy.eliminateCooldownMs;this.#finishIfNeeded(now);
  }
  pickupPistol(actor,now){
    this.tick(now);const a=this.#actor(actor),p=this.#pistol;
    ensure(this.#phase==='ACTION'&&a.alive&&a.role==='SOLDIER'&&p?.unlocked&&!p.spent&&!p.holder&&p.policy.canPickup(a,now)===true,'PISTOL_FORBIDDEN');
    p.holder=actor;
  }
  firePistol(actor,target,now){
    this.tick(now);const a=this.#actor(actor),b=this.#actor(target),p=this.#pistol;
    ensure(this.#phase==='ACTION'&&a.alive&&b.alive&&actor!==target&&p?.holder===actor&&!p.spent&&(p.policy.allowFriendly||b.role!=='SOLDIER')&&p.policy.canFire(a,{id:b.id,alive:b.alive},now)===true,'PISTOL_FORBIDDEN');
    p.spent=true;p.holder=null;this.#markOut(target,true);this.#finishIfNeeded(now);
  }
  discoverBody(actor,bodyId,now){
    this.tick(now);const a=this.#actor(actor);
    ensure(this.#phase==='ACTION'&&a.alive&&this.#inspection&&this.#bodies.has(bodyId)&&this.#inspection.policy.canGrant(a,bodyId,now)===true,'INSPECTION_FORBIDDEN');
    this.#grantInspection(actor,bodyId,'DISCOVER',now);
  }
  inspect(actor,target,now){
    this.tick(now);const a=this.#actor(actor),b=this.#actor(target),x=this.#inspection;
    const meeting=this.#meeting&&a.alive?this.#meeting.view(actor):null;
    ensure(this.#phase!=='ENDED'&&a.alive&&b.alive&&actor!==target&&x&&(x.credits.get(actor)??0)>0&&x.policy.canInspect(a,{id:b.id,alive:b.alive},{phase:this.#phase,meeting},now)===true,'INSPECTION_FORBIDDEN');
    const result=x.policy.reveal(b);
    ensure(['SOLDIER','IMPOSTOR','SPY'].includes(result),'INVALID_INSPECTION_RESULT');
    x.credits.set(actor,x.credits.get(actor)-1);
    const record={id:target,result},list=x.results.get(actor)??[];
    x.results.set(actor,[...list,record]);return {...record};
  }
  meet(actor,source,now){
    this.tick(now);const a=this.#actor(actor);
    ensure(this.#phase==="ACTION"&&a.alive&&(!this.#skills||this.#skills.meetingAllowed)&&source&&["HALL","REPORT"].includes(source.kind)&&(source.kind!=="REPORT"||this.#bodies.has(source.bodyId))&&this.#policy.canMeet(a,{...source},now)===true,"MEETING_FORBIDDEN");
    const voters=this.#living().map(p=>p.id),speakers=this.#policy.speakerOrder([...voters],actor),meeting=new Meeting({voters,speakers,policy:this.#policy.meeting,now});
    if(source.kind==='REPORT')this.#grantInspection(actor,source.bodyId,'REPORT',now);
    this.#book.cancelAll();this.#skills?.onMeeting();this.#meeting=meeting;this.#phase="MEETING";
  }
  vote(actor,target,now){this.tick(now);ensure(this.#phase==="MEETING","VOTE_FORBIDDEN");this.#meeting.vote(actor,target,now);this.tick(now);}
  beginTask(actor,id,now){this.tick(now);ensure(this.#phase==="ACTION"&&!this.#skills?.active(actor,now),"TASK_FORBIDDEN");return this.#book.begin(actor,id,now);}
  stepTask(actor,session,seq,action,now){this.tick(now);ensure(this.#phase==="ACTION","TASK_FORBIDDEN");const ack=this.#book.step(actor,session,seq,action,now);this.#finishIfNeeded(now);return ack;}
  cancelTask(actor,now){this.tick(now);this.#actor(actor);this.#book.cancel(actor);this.#skills?.cancel(actor);}
  sabotage(actor,kind,now){this.tick(now);const a=this.#actor(actor);ensure(this.#phase==="ACTION"&&a.alive&&this.#active(a)&&this.#skills,"SABOTAGE_FORBIDDEN");this.#skills.start(a,kind,now);}
  beginDefuse(actor,point,now){this.tick(now);ensure(this.#phase==="ACTION"&&this.#skills&&!this.#book.active(actor,now),"DEFUSE_FORBIDDEN");return this.#skills.begin(actor,point,now);}
  stepDefuse(actor,session,seq,action,now){this.tick(now);ensure(this.#phase==="ACTION"&&this.#skills,"DEFUSE_FORBIDDEN");return this.#skills.step(actor,session,seq,action,now);}
  inspectionOptions(actor){
    const x=this.#inspection,a=this.#actor(actor);
    if(!x||!a.alive||this.#phase==='ENDED')return null;
    const granted=x.granted.get(actor);
    const discover=this.#phase==='ACTION'&&x.policy.grantOn==='DISCOVER'?[...this.#bodies].filter(id=>!granted?.has(id)&&x.policy.canGrant(a,id,this.#now)===true):[];
    const meeting=this.#meeting?this.#meeting.view(actor):null;
    const targets=(x.credits.get(actor)??0)>0?this.#living().filter(b=>b.id!==actor&&x.policy.canInspect(a,{id:b.id,alive:b.alive},{phase:this.#phase,meeting},this.#now)===true).map(b=>b.id):[];
    return {discover,targets};
  }
  view(actor){
    const p=this.#actor(actor),active=this.#active(p);
    return {phase:this.#phase,remaining:this.#remaining,progress:this.#book.progress(),self:{id:p.id,role:p.role,alive:p.alive,...(p.role==="SPY"?{promoted:p.promoted}:{}),...(active?{readyAt:p.readyAt}:{})},tasks:this.#book.list(actor),activeTask:this.#phase==='ACTION'?this.#book.active(actor,this.#now):null,activeDefuse:this.#phase==='ACTION'?(this.#skills?.active(actor,this.#now)??null):null,meeting:this.#meeting&&p.alive?this.#meeting.view(actor):null,lastExile:this.#lastExile&&{...this.#lastExile},outcome:this.#outcome&&{...this.#outcome},...(this.#skills?{sabotage:this.#skills.view(active&&p.alive)}:{}),...(this.#pistol&&p.role==='SOLDIER'?{pistol:{available:this.#pistol.unlocked&&!this.#pistol.spent&&!this.#pistol.holder,held:this.#pistol.holder===actor,spent:this.#pistol.spent}}:{}),...(this.#inspection?{inspection:{credits:this.#inspection.credits.get(actor)??0,results:(this.#inspection.results.get(actor)??[]).map(x=>({...x}))}}:{})};
  }
}

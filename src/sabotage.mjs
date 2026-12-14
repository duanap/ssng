// Server-side sabotage lifecycle. Disputed policies are explicit; no default original-game claim.
import {TaskBook} from './tasks.mjs';
const copy = value => structuredClone(value);
function ensure(ok,code){if(!ok)throw new Error(code);}
export class Sabotage {
  #policy;#eligible;#soldiers;#time=0;#readyAt;#bomb=null;#smokeUntil=0;#receipts=new Map();
  constructor({policy,soldiers,eligible}){
    ensure(policy&&["initialMs","cooldownMs","bombMs","smokeMs","taskTtlMs"].every(k=>Number.isSafeInteger(policy[k])&&policy[k]>=0)&&policy.cooldownMs>0&&policy.bombMs>0&&policy.smokeMs>0&&policy.taskTtlMs>0&&["PAUSE","CONTINUE"].includes(policy.meetingClock)&&typeof policy.blockMeetingDuringBomb==="boolean"&&typeof policy.endSmokeOnMeeting==="boolean"&&typeof policy.selectBombPoints==="function"&&typeof policy.canSabotage==="function"&&policy.bombDefinition&&["create","step","view"].every(k=>typeof policy.bombDefinition[k]==="function"),"INVALID_SABOTAGE_POLICY");
    ensure(Array.isArray(soldiers)&&new Set(soldiers).size===soldiers.length&&soldiers.length>0&&typeof eligible==="function","INVALID_SABOTAGE_ROSTER");
    this.#policy={...policy};this.#soldiers=[...soldiers];this.#eligible=eligible;this.#readyAt=policy.initialMs;
  }
  get meetingClock(){return this.#policy.meetingClock;}
  get bombRemaining(){return this.#bomb?.pending.size?Math.max(0,this.#bomb.deadline-this.#time):Infinity;}
  get expired(){return this.bombRemaining===0;}
  get meetingAllowed(){return !this.#policy.blockMeetingDuringBomb||!this.#bomb?.pending.size;}
  advance(ms){ensure(Number.isFinite(ms)&&ms>=0,"INVALID_TIME");this.#time+=ms;}
  start(actor,kind,now){
    ensure(["BOMB","SMOKE"].includes(kind)&&this.#time>=this.#readyAt&&!this.#bomb?.pending.size&&this.#time>=this.#smokeUntil&&this.#policy.canSabotage(actor,kind,now)===true,"SABOTAGE_FORBIDDEN");
    if(kind==="BOMB"){
      const points=this.#policy.selectBombPoints(actor,now);
      ensure(Array.isArray(points)&&points.length===2&&new Set(points).size===2&&points.every(p=>typeof p==="string"&&p),"INVALID_BOMB_POINTS");
      const pending=new Set(points),lookup=new Map(),tasks=[];
      for(const [i,owner] of this.#soldiers.entries())for(const [j,point] of points.entries()){
        const id="emergency-"+i+"-"+j;lookup.set(id,point);tasks.push({id,owner,type:"BOMB_DEFUSE",counted:false});
      }
      const book=new TaskBook({tasks,definitions:new Map([["BOMB_DEFUSE",this.#policy.bombDefinition]]),ttlMs:this.#policy.taskTtlMs,eligible:(id,task,at)=>pending.has(lookup.get(task.id))&&!this.expired&&this.#eligible(id,lookup.get(task.id),at)===true});
      this.#bomb={pending,lookup,tasks,book,deadline:this.#time+this.#policy.bombMs};this.#receipts.clear();
    }else this.#smokeUntil=this.#time+this.#policy.smokeMs;
    this.#readyAt=this.#time+this.#policy.cooldownMs;
  }
  begin(actor,point,now){
    const b=this.#bomb;
    ensure(b?.pending.has(point)&&!this.expired&&this.#eligible(actor,point,now)===true,"DEFUSE_FORBIDDEN");
    const task=b.tasks.find(t=>t.owner===actor&&b.lookup.get(t.id)===point);ensure(task,"DEFUSE_FORBIDDEN");
    const session=b.book.begin(actor,task.id,now);
    this.#receipts.delete(actor);return session;
  }
  step(actor,session,seq,action,now){
    let actionKey;try{actionKey=JSON.stringify(action);}catch{throw Error('INVALID_TASK_ACTION');}
    const old=this.#receipts.get(actor);
    if(old&&old.session===session&&old.seq===seq){ensure(actionKey===old.actionKey,'TASK_SEQUENCE_CONFLICT');return copy(old.ack);}
    const b=this.#bomb;ensure(b?.pending.size&&!this.expired,"DEFUSE_FORBIDDEN");
    const ack=b.book.step(actor,session,seq,action,now);
    if(ack.done){
      const point=b.lookup.get(ack.taskId);b.pending.delete(point);
      this.#receipts.set(actor,{session,seq,actionKey,ack:copy(ack)});
      if(!b.pending.size)b.book.cancelAll();
    }
    return ack;
  }
  active(actor,now){
    const s=this.#bomb?.book.active(actor,now);
    return s&&this.#bomb.pending.has(this.#bomb.lookup.get(s.taskId))&&!this.expired?s:null;
  }
  cancel(actor){this.#bomb?.book.cancel(actor);this.#receipts.delete(actor);}
  onMeeting(){this.#bomb?.book.cancelAll();this.#receipts.clear();if(this.#policy.endSmokeOnMeeting)this.#smokeUntil=this.#time;}
  end(){this.#bomb?.book.cancelAll();this.#receipts.clear();}
  view(activeImpostor){
    return {bomb:this.#bomb?.pending.size?{pending:[...this.#bomb.pending],remainingMs:this.bombRemaining}:null,smokeMs:Math.max(0,this.#smokeUntil-this.#time),...(activeImpostor?{cooldownMs:Math.max(0,this.#readyAt-this.#time)}:{})};
  }
}

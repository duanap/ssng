// Server-owned permission model for future SFU. No audio transport. Policies are explicit development conventions.
function ensure(ok,code){if(!ok)throw Error(code);}
function normalizeText(value,max,allowEmpty=false){
  ensure(typeof value==="string","INVALID_TEXT");
  const text=value.trim().normalize("NFC");
  ensure((allowEmpty||text.length>0)&&[...text].length<=max&&!/[\p{C}]/u.test(text),"INVALID_TEXT");
  return text;
}
export class Communication {
  #policy;#epoch=0;#key="";#players=new Map();#senders=new Set();#receivers=new Map();#history=[];#last=new Map();#notes=new Map();#seq=0;
  constructor(policy){
    ensure(policy&&typeof policy.liveAction==="boolean"&&typeof policy.deadChannel==="boolean"&&Number.isSafeInteger(policy.maxText)&&policy.maxText>0&&policy.maxText<=300&&Number.isSafeInteger(policy.minGapMs)&&policy.minGapMs>=0&&Number.isSafeInteger(policy.historyLimit)&&policy.historyLimit>=1&&policy.historyLimit<=100,"INVALID_COMMUNICATION_POLICY");
    this.#policy={...policy};
  }
  update({phase,speaker=null,players}){
    ensure(["LOBBY","ACTION","MEETING","ENDED"].includes(phase)&&Array.isArray(players)&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==="string"&&p.id&&typeof p.alive==="boolean"&&typeof p.connected==="boolean")&&(speaker===null||phase==="MEETING"&&players.some(p=>p.id===speaker&&p.alive)),"INVALID_COMMUNICATION_STATE");
    const ordered=[...players].sort((a,b)=>a.id.localeCompare(b.id)).map(p=>({id:p.id,alive:p.alive,connected:p.connected}));
    const key=JSON.stringify({phase,speaker,players:ordered});
    if(key===this.#key)return false;
    this.#key=key;this.#epoch++;this.#history=[];this.#last.clear();this.#players=new Map(ordered.map(p=>[p.id,p]));this.#senders.clear();this.#receivers.clear();
    for(const id of this.#notes.keys())if(!this.#players.has(id))this.#notes.delete(id);
    const peers=ordered.filter(p=>p.connected);
    for(const p of peers){
      const free=phase==="LOBBY"||phase==="ENDED";
      const dead=!free&&!p.alive&&this.#policy.deadChannel;
      const live=p.alive&&(phase==="ACTION"&&this.#policy.liveAction||phase==="MEETING"&&speaker===p.id);
      if(!(free||dead||live))continue;
      this.#senders.add(p.id);
      const audience=peers.filter(q=>q.id!==p.id&&(free||dead&&!q.alive||live&&q.alive)).map(q=>q.id);
      this.#receivers.set(p.id,new Set(audience));
    }
    return true;
  }
  #known(id){ensure(this.#players.has(id),"UNKNOWN_PLAYER");}
  #connected(id){this.#known(id);ensure(this.#players.get(id).connected,"COMMUNICATION_FORBIDDEN");}
  canPublish(id,epoch){return epoch===this.#epoch&&this.#senders.has(id);}
  canSubscribe(listener,producer,epoch){return epoch===this.#epoch&&this.#receivers.get(producer)?.has(listener)===true;}
  text(id,epoch,value,now){
    this.#connected(id);ensure(this.canPublish(id,epoch),"COMMUNICATION_FORBIDDEN");
    ensure(Number.isFinite(now)&&now>=(this.#last.get(id)??-Infinity)+this.#policy.minGapMs,"TEXT_RATE");
    const text=normalizeText(value,this.#policy.maxText),record={id:++this.#seq,from:id,text,at:now};
    this.#last.set(id,now);
    this.#history.push({record,audience:new Set([id,...this.#receivers.get(id)])});
    if(this.#history.length>this.#policy.historyLimit)this.#history.shift();
    return {...record};
  }
  note(id,target,value){
    this.#connected(id);this.#known(target);ensure(id!==target,"INVALID_NOTE_TARGET");
    const text=normalizeText(value,this.#policy.maxText,true);
    const notes=this.#notes.get(id)??new Map();
    if(text)notes.set(target,text);else notes.delete(target);
    this.#notes.set(id,notes);
  }
  mediaPolicy(){
    return {epoch:this.#epoch,members:[...this.#players.values()].map(p=>({id:p.id,connected:p.connected,publish:p.connected&&this.#senders.has(p.id),subscribe:p.connected?[...this.#senders].filter(id=>this.canSubscribe(p.id,id,this.#epoch)):[]}))};
  }
  view(id){
    this.#known(id);
    const connected=this.#players.get(id).connected;
    return {epoch:this.#epoch,canPublish:connected&&this.#senders.has(id),canSubscribe:connected?[...this.#senders].filter(p=>this.canSubscribe(id,p,this.#epoch)):[],
      messages:connected?this.#history.filter(x=>x.audience.has(id)).map(x=>({...x.record})):[],
      notes:connected?[...(this.#notes.get(id)??[])].map(([target,text])=>({target,text})):[]};
  }
}

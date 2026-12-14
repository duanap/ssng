// Server-authoritative engineering session; never constructs an original map or exposes a public start route.
import {Round} from './round.mjs';
import {SpatialState} from './spatial.mjs';
function ensure(ok,code){if(!ok)throw Error(code);}
export function assignRoles({players,counts,order,weight,random}){
  ensure(Array.isArray(players)&&players.length>=2&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==="string"&&p.id&&["ANY","SOLDIER","IMPOSTOR"].includes(p.preference)),"INVALID_ROLE_ROSTER");
  const roles=["SOLDIER","IMPOSTOR","SPY"];
  ensure(counts&&Object.keys(counts).every(k=>roles.includes(k))&&roles.every(k=>Number.isSafeInteger(counts[k]??0)&&(counts[k]??0)>=0)&&counts.SOLDIER>=1&&counts.IMPOSTOR>=1&&(counts.SPY??0)<=1&&roles.reduce((n,k)=>n+(counts[k]??0),0)===players.length,"INVALID_ROLE_COUNTS");
  ensure(Array.isArray(order)&&order.length===roles.length&&new Set(order).size===roles.length&&order.every(k=>roles.includes(k))&&typeof weight==="function"&&typeof random==="function","INVALID_ROLE_POLICY");
  const available=players.map(p=>({id:p.id,preference:p.preference})),assigned=new Map();
  for(const role of order)for(let i=0;i<(counts[role]??0);i++){
    const weights=available.map(p=>weight(role,p.preference,p.id));
    ensure(weights.every(w=>Number.isSafeInteger(w)&&w>0&&w<=1e6),"INVALID_ROLE_WEIGHT");
    const total=weights.reduce((n,w)=>n+w,0);let draw=random(total);
    ensure(Number.isSafeInteger(draw)&&draw>=0&&draw<total,"INVALID_RANDOM");
    let index=0;while(draw>=weights[index])draw-=weights[index++];
    const [p]=available.splice(index,1);assigned.set(p.id,role);
  }
  return players.map(p=>({id:p.id,role:assigned.get(p.id)}));
}
export class MatchSession {
  #world;#round;#ids;#stations;#policy;#bodies=new Map();#now;#phase;
  constructor({label,productionAllowed,players,geometry:map,spatialPolicy,roundPolicy,interaction,tasks,definitions,stations,now}){
    ensure(label==="ENGINEERING_FIXTURE"&&productionAllowed===false,"REPLICA_NOT_VERIFIED");
    ensure(interaction&&["eliminateRange","reportRange","taskRange","hallRange","defuseRange"].every(k=>Number.isFinite(interaction[k])&&interaction[k]>0)&&typeof interaction.visibleDistance==="function"&&typeof interaction.speedMultiplier==="function","INVALID_INTERACTION");
    ensure(stations&&stations.tasks instanceof Map&&stations.bombs instanceof Map&&map.validPoint(stations.hall)&&tasks.every(t=>stations.tasks.has(t.id))&&[...stations.tasks.values(),...stations.bombs.values()].every(p=>map.validPoint(p)),"INVALID_STATIONS");
    this.#ids=players.map(p=>p.id);this.#now=now;this.#phase="ACTION";this.#policy={...interaction,clearBodiesOnMeeting:roundPolicy.clearBodiesOnMeeting};
    this.#stations={hall:{...stations.hall},tasks:new Map([...stations.tasks].map(([id,p])=>[id,{...p}])),bombs:new Map([...stations.bombs].map(([id,p])=>[id,{...p}]))};
    this.#world=new SpatialState({geometry:map,players,now,policy:spatialPolicy});
    const policy={...roundPolicy,
      canEliminate:(a,b,at)=>this.#world.canInteract(a.id,b.id,interaction.eliminateRange)&&roundPolicy.canEliminate(a,b,at)===true,
      canTask:(a,t,at)=>this.#near(a.id,this.#stations.tasks.get(t.id),interaction.taskRange)&&roundPolicy.canTask(a,t,at)===true,
      canMeet:(a,source,at)=>this.#near(a.id,source.kind==="HALL"?this.#stations.hall:this.#bodies.get(source.bodyId),source.kind==="HALL"?interaction.hallRange:interaction.reportRange)&&roundPolicy.canMeet(a,source,at)===true
    };
    if(roundPolicy.sabotage)policy.sabotage={...roundPolicy.sabotage,
      selectBombPoints:(a,at)=>{
        const ids=roundPolicy.sabotage.selectBombPoints(a,at);
        ensure(Array.isArray(ids)&&ids.every(id=>this.#stations.bombs.has(id)),"UNKNOWN_BOMB_STATION");return ids;
      },
      canDefuse:(a,id,at)=>this.#near(a.id,this.#stations.bombs.get(id),interaction.defuseRange)&&roundPolicy.sabotage.canDefuse(a,id,at)===true};
    this.#round=new Round({players,policy,tasks,definitions,now});
  }
  #near(id,p,range){return !!p&&this.#world.canSeePoint(id,p,range);}
  #sync(){
    const phase=this.#round.phase;
    if(phase!==this.#phase){
      this.#world.stopAll();
      if(this.#phase==="MEETING"&&this.#policy.clearBodiesOnMeeting)this.#bodies.clear();
      this.#phase=phase;
    }
    for(const id of this.#ids)this.#world.setEnabled(id,this.#round.view(id).self.alive);
  }
  tick(now){
    ensure(Number.isFinite(now)&&now>=this.#now,"INVALID_TIME");
    const was=this.#round.phase;
    // Conservative engineering adapter: no accumulated movement across phase transitions.
    this.#round.tick(now);
    const active=was==="ACTION"&&this.#round.phase==="ACTION";
    this.#world.tick(now,{active,speedFor:id=>this.#policy.speedMultiplier(this.#round.view(id))});
    this.#now=now;this.#sync();
  }
  command(actor,message,now){
    ensure(this.#ids.includes(actor)&&message&&typeof message==="object"&&!Array.isArray(message),"INVALID_COMMAND");
    this.tick(now);let ack=null;
    switch(message.type){
      case "MOVE":
        ensure(this.#round.phase==="ACTION"&&this.#round.view(actor).self.alive,"MOVEMENT_FORBIDDEN");
        ensure(this.#world.input(actor,message,now),"INVALID_MOVEMENT");break;
      case "ELIMINATE":
        this.#round.eliminate(actor,message.target,now);this.#bodies.set(message.target,this.#world.position(message.target));break;
      case "MEET":
        this.#round.meet(actor,{kind:message.kind,bodyId:message.bodyId},now);break;
      case "VOTE":this.#round.vote(actor,message.target,now);break;
      case "BEGIN_TASK":ack=this.#round.beginTask(actor,message.taskId,now);break;
      case "STEP_TASK":ack=this.#round.stepTask(actor,message.sessionId,message.seq,message.action,now);break;
      case "SABOTAGE":this.#round.sabotage(actor,message.kind,now);break;
      case "BEGIN_DEFUSE":ack=this.#round.beginDefuse(actor,message.point,now);break;
      case "STEP_DEFUSE":ack=this.#round.stepDefuse(actor,message.sessionId,message.seq,message.action,now);break;
      default:throw Error("INVALID_COMMAND");
    }
    this.#sync();return {ack,state:this.view(actor)};
  }
  view(actor){
    const round=this.#round.view(actor),distance=this.#policy.visibleDistance(round);
    ensure(Number.isFinite(distance)&&distance>=0,"INVALID_VIEW");
    const spatial=this.#world.view(actor,{maxDistance:round.phase==="ACTION"?distance:0,canObserve:()=>round.phase==="ACTION"&&round.self.alive});
    const bodies=round.phase==="ACTION"&&round.self.alive?[...this.#bodies].filter(([,p])=>this.#near(actor,p,distance)).map(([id,p])=>({id,position:{...p}})):[];
    return {round,spatial,bodies};
  }
}

// Server-authoritative engineering session; never constructs an original map or exposes a public start route.
import {Round} from './round.mjs';
import {SpatialState} from './spatial.mjs';
import {Passages,Monitor} from './auxiliary.mjs';
import {Communication} from './communication.mjs';
import {runtimeBoundary} from './match-errors.mjs';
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
  #world;#round;#ids;#stations;#policy;#bodies=new Map();#now;#phase;#passages=null;#monitor=null;#communication=null;#connected;#prediction=false;
  constructor({label,productionAllowed,players,geometry:map,spatialPolicy,roundPolicy,interaction,tasks,definitions,stations,now,passages,monitor,communication,prediction=false}){
    ensure(label==="ENGINEERING_FIXTURE"&&productionAllowed===false,"REPLICA_NOT_VERIFIED");
    ensure(interaction&&["eliminateRange","reportRange","taskRange","hallRange","defuseRange"].every(k=>Number.isFinite(interaction[k])&&interaction[k]>0)&&typeof interaction.visibleDistance==="function"&&typeof interaction.speedMultiplier==="function","INVALID_INTERACTION");
    ensure(stations&&stations.tasks instanceof Map&&stations.bombs instanceof Map&&map.validPoint(stations.hall)&&tasks.every(t=>stations.tasks.has(t.id))&&[...stations.tasks.values(),...stations.bombs.values()].every(p=>map.validPoint(p)),"INVALID_STATIONS");
    ensure(typeof prediction==='boolean','INVALID_PREDICTION_MODE');this.#prediction=prediction;
    this.#ids=players.map(p=>p.id);this.#now=now;this.#phase="ACTION";this.#policy={...interaction,clearBodiesOnMeeting:roundPolicy.clearBodiesOnMeeting};
    this.#stations={hall:{...stations.hall},tasks:new Map([...stations.tasks].map(([id,p])=>[id,{...p}])),bombs:new Map([...stations.bombs].map(([id,p])=>[id,{...p}]))};
    if(passages)this.#passages=new Passages({geometry:map,...passages});
    if(monitor)this.#monitor=new Monitor({geometry:map,...monitor});
    if(roundPolicy.pistol){ensure(map.validPoint(stations.pistol)&&Number.isFinite(interaction.pistolPickupRange)&&interaction.pistolPickupRange>0&&Number.isFinite(interaction.pistolFireRange)&&interaction.pistolFireRange>0,'INVALID_PISTOL_STATION');this.#stations.pistol={...stations.pistol};}
    this.#world=new SpatialState({geometry:map,players,now,policy:spatialPolicy});
    const policy={...roundPolicy,
      canEliminate:(a,b,at)=>this.#world.canInteract(a.id,b.id,interaction.eliminateRange)&&roundPolicy.canEliminate(a,b,at)===true,
      canTask:(a,t,at)=>this.#near(a.id,this.#stations.tasks.get(t.id),interaction.taskRange)&&roundPolicy.canTask(a,t,at)===true,
      canMeet:(a,source,at)=>this.#near(a.id,source.kind==="HALL"?this.#stations.hall:this.#bodies.get(source.bodyId),source.kind==="HALL"?interaction.hallRange:interaction.reportRange)&&roundPolicy.canMeet(a,source,at)===true
    };
    if(roundPolicy.pistol)policy.pistol={...roundPolicy.pistol,canPickup:(a,at)=>this.#near(a.id,this.#stations.pistol,interaction.pistolPickupRange)&&roundPolicy.pistol.canPickup(a,at)===true,canFire:(a,b,at)=>this.#world.canInteract(a.id,b.id,interaction.pistolFireRange)&&roundPolicy.pistol.canFire(a,b,at)===true};
    if(roundPolicy.inspection)policy.inspection={...roundPolicy.inspection,canGrant:(a,id,at)=>this.#near(a.id,this.#bodies.get(id),interaction.reportRange)&&roundPolicy.inspection.canGrant(a,id,at)===true};
    if(roundPolicy.sabotage)policy.sabotage={...roundPolicy.sabotage,
      selectBombPoints:(a,at)=>{
        const ids=roundPolicy.sabotage.selectBombPoints(a,at);
        ensure(Array.isArray(ids)&&ids.every(id=>this.#stations.bombs.has(id)),"UNKNOWN_BOMB_STATION");return ids;
      },
      canDefuse:(a,id,at)=>this.#near(a.id,this.#stations.bombs.get(id),interaction.defuseRange)&&roundPolicy.sabotage.canDefuse(a,id,at)===true};
    this.#round=new Round({players,policy,tasks,definitions,now});
    this.#connected=new Set(this.#ids);if(communication){this.#communication=new Communication(communication);this.#syncCommunication();}
  }
  #near(id,p,range){return !!p&&this.#world.canSeePoint(id,p,range);}
  setConnected(ids){
    ensure(Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(id=>this.#ids.includes(id)),'INVALID_CONNECTIONS');
    const next=new Set(ids);
    if(next.size===this.#connected.size&&ids.every(id=>this.#connected.has(id)))return;
    for(const id of this.#connected)if(!next.has(id))this.#world.stop(id);
    this.#connected=next;this.#syncCommunication();
  }
  #syncCommunication(presence=this.#round.presence()){
    if(!this.#communication)return;
    this.#communication.update({phase:presence.phase,speaker:presence.speaker,players:presence.players.map(p=>({...p,connected:this.#connected.has(p.id)}))});
  }
  #sync(){
    const presence=this.#round.presence(),phase=presence.phase;
    if(phase!==this.#phase){
      this.#world.stopAll();
      if(phase!=='ACTION'&&this.#passages)for(const [id,point] of this.#passages.cancelAll())this.#world.relocate(id,point);
      if(this.#phase==="MEETING"&&this.#policy.clearBodiesOnMeeting)this.#bodies.clear();
      this.#phase=phase;
    }
    for(const p of presence.players)this.#world.setEnabled(p.id,p.alive&&!this.#passages?.inside(p.id));
    this.#syncCommunication(presence);
  }
  tick(now){
    ensure(Number.isFinite(now)&&now>=this.#now,"INVALID_TIME");
    const was=this.#round.phase;
    // Conservative engineering adapter: no accumulated movement across phase transitions.
    this.#round.tick(now);
    const active=was==="ACTION"&&this.#round.phase==="ACTION";
    this.#world.tick(now,{active,speedFor:id=>this.#policy.speedMultiplier(this.#round.view(id))});
    this.#now=now;
    if(this.#passages)for(const [id,point] of this.#passages.expire(now))this.#world.relocate(id,point);
    this.#sync();
  }
  command(actor,message,now){
    ensure(this.#ids.includes(actor)&&message&&typeof message==="object"&&!Array.isArray(message),"INVALID_COMMAND");
    runtimeBoundary(()=>this.tick(now));let ack=null;
    ensure(this.#connected.has(actor),'PLAYER_OFFLINE');
    ensure(!this.#passages?.inside(actor)||message.type==='EXIT_PASSAGE','PASSAGE_FORBIDDEN');
    const exclusive={PICKUP_PISTOL:'PISTOL_FORBIDDEN',FIRE_PISTOL:'PISTOL_FORBIDDEN',DISCOVER_BODY:'INSPECTION_FORBIDDEN',MONITOR:'MONITOR_FORBIDDEN'};
    if(Object.hasOwn(exclusive,message.type)){
      const r=this.#round.view(actor);ensure(!r.activeTask&&!r.activeDefuse,exclusive[message.type]);
    }
    switch(message.type){
      case "MOVE":
        {const r=this.#round.view(actor);ensure(r.phase==="ACTION"&&r.self.alive&&!r.activeTask&&!r.activeDefuse,"MOVEMENT_FORBIDDEN");}
        ensure(this.#world.input(actor,message,now),"INVALID_MOVEMENT");break;
      case "ELIMINATE":
        this.#round.eliminate(actor,message.target,now);this.#bodies.set(message.target,this.#world.position(message.target));break;
      case 'TEXT':ensure(this.#communication,'COMMUNICATION_FORBIDDEN');ack=this.#communication.text(actor,message.epoch,message.text,now);break;
      case 'NOTE':ensure(this.#communication,'COMMUNICATION_FORBIDDEN');this.#communication.note(actor,message.target,message.text);break;
      case 'PICKUP_PISTOL':this.#round.pickupPistol(actor,now);break;
      case 'FIRE_PISTOL':this.#round.firePistol(actor,message.target,now);this.#bodies.set(message.target,this.#world.position(message.target));break;
      case 'DISCOVER_BODY':this.#round.discoverBody(actor,message.bodyId,now);break;
      case 'INSPECT':ack=this.#round.inspect(actor,message.target,now);break;
      case 'ENTER_PASSAGE':{
        const v=this.#round.view(actor);
        ensure(this.#passages&&v.phase==='ACTION'&&v.self.alive&&!v.activeTask&&!v.activeDefuse&&(v.self.role==='IMPOSTOR'||v.self.promoted===true),'PASSAGE_FORBIDDEN');
        this.#passages.enter(actor,message.node,now,p=>this.#near(actor,p,this.#passages.range));this.#world.setEnabled(actor,false);break;
      }
      case 'EXIT_PASSAGE':{
        ensure(this.#passages&&this.#round.phase==='ACTION','PASSAGE_FORBIDDEN');
        const point=this.#passages.exit(actor,message.node,now);this.#world.relocate(actor,point);break;
      }
      case 'MONITOR':{
        const v=this.#round.view(actor);
        ensure(this.#monitor&&v.phase==='ACTION'&&v.self.alive&&this.#monitor.allowed(v)&&this.#near(actor,this.#monitor.position,this.#monitor.range),'MONITOR_FORBIDDEN');
        ack=this.#monitor.count(this.#ids.filter(id=>this.#round.view(id).self.alive&&!this.#passages?.inside(id)).map(id=>this.#world.position(id)));break;
      }
      case "MEET":
        this.#round.meet(actor,{kind:message.kind,bodyId:message.bodyId},now);break;
      case "VOTE":{
        const m=this.#round.view(actor).meeting;
        ensure(m?.phase==='VOTE','VOTE_FORBIDDEN');
        ensure(Number.isFinite(message.voteDeadline)&&message.voteDeadline===m.deadline,'VOTE_WINDOW');
        this.#round.vote(actor,message.target,now);break;
      }
      case 'CANCEL_TASK':{
        const r=this.#round.view(actor),s=r.activeDefuse??r.activeTask;
        ensure(r.phase==='ACTION'&&s&&typeof message.sessionId==='string'&&s.sessionId===message.sessionId,'TASK_SESSION');
        this.#round.cancelTask(actor,now);break;
      }
      case "BEGIN_TASK":ack=this.#round.beginTask(actor,message.taskId,now);this.#world.stop(actor);break;
      case "STEP_TASK":ack=this.#round.stepTask(actor,message.sessionId,message.seq,message.action,now);break;
      case "SABOTAGE":this.#round.sabotage(actor,message.kind,now);break;
      case "BEGIN_DEFUSE":ack=this.#round.beginDefuse(actor,message.point,now);this.#world.stop(actor);break;
      case "STEP_DEFUSE":ack=this.#round.stepDefuse(actor,message.sessionId,message.seq,message.action,now);break;
      default:throw Error("INVALID_COMMAND");
    }
    return runtimeBoundary(()=>{this.#sync();return {ack,state:this.view(actor)};});
  }
  mediaPolicy(){return this.#communication?.mediaPolicy()??null;}
  #auxiliaryView(actor,round,spatial,bodies,inside){
    const active=round.phase==='ACTION'&&round.self.alive&&!inside&&!round.activeTask&&!round.activeDefuse;
    const enemy=round.self.role==='IMPOSTOR'||round.self.promoted===true;
    // Interaction reach is narrower than visibility. Never filter candidates by hidden role.
    const result={
      eliminateTargets:active&&enemy&&this.#now>=round.self.readyAt?spatial.others.filter(p=>this.#world.canInteract(actor,p.id,this.#policy.eliminateRange)).map(p=>p.id):[],
      reportTargets:round.phase==='ACTION'&&round.self.alive&&!inside?bodies.filter(p=>this.#near(actor,p.position,this.#policy.reportRange)).map(p=>p.id):[]
    };
    if(this.#monitor)result.monitor=active&&this.#monitor.allowed(round)&&this.#near(actor,this.#monitor.position,this.#monitor.range);
    if(this.#passages&&enemy&&round.self.alive)result.passageEntries=active?this.#passages.nearby(actor,this.#now,p=>this.#near(actor,p,this.#passages.range)):[];
    if(round.pistol){
      result.pistolPickup=!!(active&&round.pistol.available&&this.#near(actor,this.#stations.pistol,this.#policy.pistolPickupRange));
      // Never filter target identities by their hidden roles. Actual policy runs on command.
      result.pistolTargets=active&&round.pistol.held?spatial.others.filter(p=>this.#world.canInteract(actor,p.id,this.#policy.pistolFireRange)).map(p=>p.id):[];
    }
    const inspection=this.#round.inspectionOptions(actor);
    if(inspection){
      const visible=new Set(bodies.map(p=>p.id)),targets=new Set(round.meeting?.voters??spatial.others.map(p=>p.id));
      result.inspection={discover:active?inspection.discover.filter(id=>visible.has(id)):[],targets:inside||round.activeTask||round.activeDefuse?[]:inspection.targets.filter(id=>targets.has(id))};
    }
    return result;
  }
  view(actor){
    const round=this.#round.view(actor),distance=this.#policy.visibleDistance(round);
    ensure(Number.isFinite(distance)&&distance>=0,"INVALID_VIEW");
    const spatial=this.#world.view(actor,{maxDistance:round.phase==="ACTION"?distance:0,canObserve:()=>round.phase==="ACTION"&&round.self.alive});
    const bodies=round.phase==="ACTION"&&round.self.alive?[...this.#bodies].filter(([,p])=>this.#near(actor,p,distance)).map(([id,p])=>({id,position:{...p}})):[];
    const inside=!!this.#passages?.inside(actor),enemy=round.self.role==='IMPOSTOR'||round.self.promoted===true;
    const visibleBodies=inside?[]:bodies;
    const auxiliary=this.#auxiliaryView(actor,round,spatial,visibleBodies,inside);
    const prediction=this.#prediction&&round.phase==='ACTION'&&round.self.alive&&!inside&&!round.activeTask&&!round.activeDefuse&&this.#connected.has(actor)?this.#world.prediction(actor,this.#policy.speedMultiplier(round)):null;
    return {round,spatial,auxiliary,...(prediction?{prediction}:{}),navigation:round.phase==='ACTION'&&round.self.alive&&!inside?{hall:{...this.#stations.hall},tasks:round.tasks.filter(t=>!t.completed).map(t=>({id:t.id,position:{...this.#stations.tasks.get(t.id)}})),bombs:(round.sabotage?.bomb?.pending??[]).map(id=>({id,position:{...this.#stations.bombs.get(id)}}))}:null,nearby:round.phase==='ACTION'&&round.self.alive&&!this.#passages?.inside(actor)?{hall:this.#near(actor,this.#stations.hall,this.#policy.hallRange),tasks:round.tasks.filter(t=>!t.completed&&this.#near(actor,this.#stations.tasks.get(t.id),this.#policy.taskRange)).map(t=>t.id),bombs:(round.sabotage?.bomb?.pending??[]).filter(id=>this.#near(actor,this.#stations.bombs.get(id),this.#policy.defuseRange))}:null,bodies:visibleBodies,...(this.#passages&&enemy&&round.self.alive?{passage:this.#passages.view(actor,this.#now)}:{}),...(this.#communication?{communication:this.#communication.view(actor)}:{})};
  }
}

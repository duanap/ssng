// Generic authoritative spatial adapter. No original map dimensions or locations are supplied here.
function requireValue(ok,code){if(!ok)throw new Error(code);}

import {geometry,movementDelta} from '../public/collision-core.js';
export {geometry};

export class SpatialState {
  #geometry;#players=new Map();#now;#policy;
  constructor({geometry:map,players,now,policy}){
    requireValue(map&&typeof map.validPoint==='function'&&typeof map.move==='function'&&typeof map.lineOfSight==='function','INVALID_GEOMETRY');
    requireValue(Array.isArray(players)&&players.length>0&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==='string'&&p.id&&map.validPoint(p.position)),'INVALID_ROSTER');
    requireValue(Number.isFinite(now)&&policy&&['speed','inputTtlMs','maxCatchupMs','maxDistance'].every(k=>Number.isFinite(policy[k])&&policy[k]>0),'INVALID_SPATIAL_POLICY');
    this.#geometry=map;this.#now=now;this.#policy={...policy};for(const p of players)this.#players.set(p.id,{id:p.id,position:{x:p.position.x,z:p.position.z},input:null,lastSeq:-1,enabled:true,yaw:0,motionEpoch:0});
  }
  #player(id){const p=this.#players.get(id);requireValue(p,'UNKNOWN_PLAYER');return p;}
  position(id){return {...this.#player(id).position};}
  relocate(id,point){const p=this.#player(id);requireValue(this.#geometry.validPoint(point),'INVALID_POSITION');p.position={x:point.x,z:point.z};p.input=null;p.motionEpoch++;}
  input(id,packet,now){
    const p=this.#player(id);
    requireValue(now===this.#now,'ADVANCE_BEFORE_INPUT');
    if(!p.enabled||!packet||!Number.isSafeInteger(packet.seq)||packet.seq<=p.lastSeq||![packet.x,packet.z,packet.yaw].every(Number.isFinite))return false;
    const n=Math.hypot(packet.x,packet.z);if(!Number.isFinite(n))return false;const scale=Math.max(1,n);
    p.lastSeq=packet.seq;p.yaw=Math.atan2(Math.sin(packet.yaw),Math.cos(packet.yaw));p.input={x:packet.x/scale,z:packet.z/scale,at:now};return true;
  }
  setEnabled(id,enabled){requireValue(typeof enabled==='boolean','INVALID_ENABLED');const p=this.#player(id);if(p.enabled!==enabled)p.motionEpoch++;p.enabled=enabled;if(!enabled)p.input=null;}
  stop(id){const p=this.#player(id);p.input=null;p.motionEpoch++;}
  stopAll(){for(const p of this.#players.values()){p.input=null;p.motionEpoch++;}}
  prediction(actor,scale){
    const p=this.#player(actor),g=this.#geometry.descriptor?.();
    if(!p.enabled||!g||g.walls.length>64||!Number.isFinite(scale)||scale<0||scale>4)return null;
    return {kind:'FIXTURE_AABB_V1',epoch:p.motionEpoch,geometry:g,speed:this.#policy.speed*scale,horizonMs:Math.min(100,this.#policy.inputTtlMs,this.#policy.maxCatchupMs)};
  }
  tick(now,{active=true,speedFor=()=>1}={}){
    requireValue(Number.isFinite(now)&&now>=this.#now&&typeof active==='boolean'&&typeof speedFor==='function','INVALID_TICK');
    const from=Math.max(this.#now,now-this.#policy.maxCatchupMs);
    const next=[];
    for(const p of this.#players.values()){
      if(!active||!p.enabled||!p.input){next.push([p,p.position,!active?null:p.input]);continue;}
      const dt=Math.max(0,Math.min(now,p.input.at+this.#policy.inputTtlMs)-Math.max(from,p.input.at))/1000;
      const scale=speedFor(p.id);requireValue(Number.isFinite(scale)&&scale>=0&&scale<=4,'INVALID_SPEED_SCALE');
      const position=this.#geometry.move(p.position,movementDelta({...p.input,yaw:p.yaw},this.#policy.speed*scale,dt));
      next.push([p,position,now>=p.input.at+this.#policy.inputTtlMs?null:p.input]);
    }
    for(const [p,position,input] of next){p.position=position;p.input=input;}this.#now=now;
  }
  canSeePoint(id,point,maxDistance=this.#policy.maxDistance){
    const p=this.#player(id);requireValue(point&&[point.x,point.z,maxDistance].every(Number.isFinite)&&maxDistance>=0,'INVALID_VIEW');
    return Math.hypot(p.position.x-point.x,p.position.z-point.z)<=maxDistance&&this.#geometry.lineOfSight(p.position,point);
  }
  canInteract(actor,target,range){
    return this.#player(actor).enabled&&this.#player(target).enabled&&this.canSeePoint(actor,this.position(target),range);
  }
  view(actor,{maxDistance=this.#policy.maxDistance,canObserve=()=>true}={}){
    const self=this.#player(actor);requireValue(Number.isFinite(maxDistance)&&maxDistance>=0&&typeof canObserve==='function','INVALID_VIEW');
    const others=[];
    if(self.enabled)for(const p of this.#players.values())if(p.id!==actor&&p.enabled&&canObserve(actor,p.id)===true&&this.canSeePoint(actor,p.position,maxDistance))others.push({id:p.id,position:{...p.position},yaw:p.yaw});
    return {at:this.#now,self:{id:actor,position:{...self.position},yaw:self.yaw,ackSeq:self.lastSeq},others};
  }
}

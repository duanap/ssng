// Presentation only: bounded extrapolation of the local seat against the
// exact server-provided engineering collision descriptor. Never send a pose.
import {geometry,movementDelta} from './collision-core.js';
function finitePoint(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);}
function copy(p){return {id:p.id,position:{x:p.position.x,z:p.position.z},yaw:p.yaw,ackSeq:p.ackSeq};}
function descriptor(p){
 const g=p?.geometry;
 if(p?.kind!=='FIXTURE_AABB_V1'||!Number.isSafeInteger(p.epoch)||p.epoch<0||!Number.isFinite(p.speed)||p.speed<0||p.speed>32||!Number.isFinite(p.horizonMs)||p.horizonMs<=0||p.horizonMs>100||!g||!Array.isArray(g.walls)||g.walls.length>64)return null;
 return g;
}
function movable(frame){
 const r=frame?.state?.round;
 return r?.phase==='ACTION'&&r.self?.alive===true&&!r.activeTask&&!r.activeDefuse&&!frame.state.passage?.inside;
}
export class LocalPrediction{
 #frame=null;#arrival=0;#map=null;#key='';#config=null;#last=null;#correction=null;#intent=null;#changed=0;
 clear(){this.#frame=null;this.#arrival=0;this.#map=null;this.#key='';this.#config=null;this.#last=null;this.#correction=null;this.#intent=null;this.#changed=0;}
 stop(){this.#last=null;this.#correction=null;this.#intent=null;this.#changed=0;}
 sync(frame,arrival){
  const p=frame?.state?.prediction,self=frame?.state?.spatial?.self,g=descriptor(p);
  if(!Number.isFinite(arrival)||!Number.isSafeInteger(frame?.generation)||frame.generation<1||!Number.isSafeInteger(frame.revision)||!finitePoint(self?.position)||!Number.isFinite(self.yaw)||!Number.isSafeInteger(self.ackSeq)){this.clear();return false;}
  const old=this.#frame;
  if(old&&(frame.generation<old.generation||frame.generation===old.generation&&frame.revision<=old.revision))return false;
  if(!g||!movable(frame)){this.clear();return false;}
  let key;
  try{key=JSON.stringify(g);if(key!==this.#key)this.#map=geometry(g);if(!this.#map.validPoint(self.position))throw Error('INVALID_PREDICTION_GEOMETRY');}
  catch{this.clear();return false;}
  const same=old&&old.generation===frame.generation&&old.state.spatial.self.id===self.id&&old.state.prediction.epoch===p.epoch&&old.state.prediction.speed===p.speed&&this.#key===key&&arrival>=this.#arrival&&self.ackSeq>=old.state.spatial.self.ackSeq;
  if(!same)this.stop();
  else if(this.#last&&arrival>=this.#last.at&&arrival-this.#last.at<=150){
   const delta={x:this.#last.position.x-self.position.x,z:this.#last.position.z-self.position.z};
   this.#correction=Math.hypot(delta.x,delta.z)<=.5?{...delta,at:arrival}:null;
  }else this.#correction=null;
  this.#frame=frame;this.#arrival=arrival;this.#key=key;this.#config={speed:p.speed,horizonMs:p.horizonMs};
  return true;
 }
 sample(now,intent,allowed=true){
  const frame=this.#frame;if(!frame)return null;
  const self=frame.state.spatial.self,base=copy(self),p=this.#config;
  if(!allowed||!Number.isFinite(now)||now<this.#arrival||now-this.#arrival>=500||!movable(frame)||intent?.generation!==frame.generation||![intent.x,intent.z,intent.yaw].every(Number.isFinite)){this.stop();return base;}
  const old=this.#intent;
  if(!old||old.x!==intent.x||old.z!==intent.z||old.yaw!==intent.yaw){
   this.#intent={x:intent.x,z:intent.z,yaw:intent.yaw};this.#changed=now;
   if(!old||old.x!==intent.x||old.z!==intent.z)this.#correction=null;
  }
  const moving=intent.x!==0||intent.z!==0;
  if(!moving){this.#correction=null;this.#last=null;return {...base,yaw:intent.yaw};}
  const dt=Math.min(p.horizonMs,now-this.#arrival,Math.max(0,now-this.#changed))/1000;
  try{
   const target=this.#map.move(base.position,movementDelta(intent,p.speed,dt));
   let position=target;
   if(this.#correction){
    const age=Math.max(0,now-this.#correction.at),weight=age>=200?0:Math.exp(-age/65);
    position=this.#map.move(target,{x:this.#correction.x*weight,z:this.#correction.z*weight});
    // No correction may exceed the same bounded local presentation budget.
    if(Math.hypot(position.x-base.position.x,position.z-base.position.z)>Math.max(.5,p.speed*p.horizonMs/1000))position=target;
   }
   this.#last={position:{...position},at:now};return {...base,position,yaw:intent.yaw};
  }catch{this.stop();return base;}
 }
}

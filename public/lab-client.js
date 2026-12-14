// Dependency-free control and bounded snapshot interpolation for the loopback lab.
function ensure(ok,code){if(!ok)throw Error(code);}

export function normalizeVector(x,z){
  ensure(Number.isFinite(x)&&Number.isFinite(z),"INVALID_VECTOR");
  const size=Math.hypot(x,z);
  ensure(Number.isFinite(size),"INVALID_VECTOR");
  const scale=Math.max(1,size);
  return {x:x/scale,z:z/scale};
}

export function joystickVector(dx,dy,radius,deadZone=.12){
  ensure([dx,dy,radius,deadZone].every(Number.isFinite)&&radius>0&&deadZone>=0&&deadZone<1,"INVALID_JOYSTICK");
  const x=dx/radius,z=-dy/radius,mag=Math.hypot(x,z);
  if(mag<=deadZone)return {x:0,z:0};
  const strength=(Math.min(1,mag)-deadZone)/(1-deadZone);
  return {x:x/mag*strength,z:z/mag*strength};
}

function normalizeYaw(yaw){ensure(Number.isFinite(yaw),"INVALID_YAW");return Math.atan2(Math.sin(yaw),Math.cos(yaw));}

function lerpYaw(a,b,t){return normalizeYaw(a+normalizeYaw(b-a)*t);}

function validSnapshot(frame){
  const s=frame?.state?.spatial;
  return frame&&Number.isSafeInteger(frame.generation)&&frame.generation>0&&Number.isSafeInteger(frame.revision)&&frame.revision>0&&Number.isSafeInteger(frame.lastSequence)&&frame.lastSequence>=0&&s&&Number.isFinite(s.at)&&typeof s.self?.id==="string"&&Number.isSafeInteger(s.self.ackSeq)&&s.self.ackSeq>=-1&&[s.self,...(Array.isArray(s.others)?s.others:[])].every(p=>typeof p.id==="string"&&Number.isFinite(p.position?.x)&&Number.isFinite(p.position?.z)&&Number.isFinite(p.yaw))&&Array.isArray(s.others)&&new Set(s.others.map(p=>p.id)).size===s.others.length&&!s.others.some(p=>p.id===s.self.id)&&typeof frame.state.round?.phase==="string";
}

// Keep a bounded timeline rather than only the latest pair. Visibility
// interruptions and teleports form hard interpolation boundaries.
export class SnapshotBuffer{
  #history=[];#latest=null;#arrival=0;
  get latest(){return this.#latest;}
  reset(){this.#history=[];this.#latest=null;this.#arrival=0;}
  push(frame,arrival){
    ensure(validSnapshot(frame)&&Number.isFinite(arrival),"INVALID_SNAPSHOT");
    const old=this.#latest;
    if(old){
      if(old.state.spatial.self.id!==frame.state.spatial.self.id||frame.generation<old.generation||(frame.generation===old.generation&&frame.revision<=old.revision))return false;
      if(frame.generation===old.generation&&frame.state.spatial.at<old.state.spatial.at)return false;
    }
    if(!old||old.generation!==frame.generation||old.state.round.phase!==frame.state.round.phase||old.state.round.self?.alive!==frame.state.round.self?.alive||!!old.state.passage?.inside!==!!frame.state.passage?.inside)this.#history=[];
    const b=frame.state.spatial;
    // Retain same-time revisions too: an actor can disappear and reappear
    // without the server clock advancing. Do not erase that visibility gap.
    this.#history.push(b);this.#history=this.#history.filter(s=>b.at-s.at<=800).slice(-32);
    this.#latest=frame;this.#arrival=arrival;return true;
  }
  sample(now,delayMs=100){
    ensure(Number.isFinite(now)&&Number.isFinite(delayMs)&&delayMs>=0,"INVALID_SAMPLE");
    const frame=this.#latest;if(!frame)return null;
    const b=frame.state.spatial,history=this.#history;
    const copy=p=>({id:p.id,position:{...p.position},yaw:p.yaw,...(Number.isSafeInteger(p.ackSeq)?{ackSeq:p.ackSeq}:{})});
    const target=b.at+Math.max(0,now-this.#arrival)-delayMs;
    const remote=p=>{
      const track=[{at:b.at,p}];let last=p;
      for(let i=history.length-2;i>=0;i--){
        const q=history[i].others.find(q=>q.id===p.id);
        if(!q||Math.hypot(last.position.x-q.position.x,last.position.z-q.position.z)>2)break;
        track.unshift({at:history[i].at,p:q});last=q;
      }
      if(target<=track[0].at)return copy(track[0].p);
      for(let i=1;i<track.length;i++){
        const a=track[i-1],d=track[i];
        if(target<=d.at&&d.at>a.at){
          const t=(target-a.at)/(d.at-a.at);
          return {id:p.id,position:{x:a.p.position.x+(d.p.position.x-a.p.position.x)*t,z:a.p.position.z+(d.p.position.z-a.p.position.z)*t},yaw:lerpYaw(a.p.yaw,d.p.yaw,t)};
        }
      }
      return copy(p);
    };
    return {self:copy(b.self),others:b.others.map(remote)};
  }
}

export class InputState{
  #seq=-1;#generation=0;#dirty=false;#vector={x:0,z:0};#yaw=0;#inFlight=false;
  sync(frame){
    ensure(validSnapshot(frame),"INVALID_SNAPSHOT");
    const g=frame.generation;
    if(g<this.#generation)return false;
    if(g!==this.#generation){
      this.#generation=g;this.#seq=frame.state.spatial.self.ackSeq;this.#vector={x:0,z:0};this.#yaw=frame.state.spatial.self.yaw;this.#dirty=false;this.#inFlight=false;
    }else this.#seq=Math.max(this.#seq,frame.state.spatial.self.ackSeq);
    return true;
  }
  get intent(){return {generation:this.#generation,...this.#vector,yaw:this.#yaw};}
  move(x,z){this.#vector=normalizeVector(x,z);this.#dirty=true;}
  turn(delta){this.#yaw=normalizeYaw(this.#yaw+delta);this.#dirty=true;}
  stop(){this.move(0,0);}
  next(){
    if(!this.#generation||this.#inFlight||(!this.#dirty&&this.#vector.x===0&&this.#vector.z===0))return null;
    this.#inFlight=true;this.#dirty=false;
    return {generation:this.#generation,seq:++this.#seq,...this.#vector,yaw:this.#yaw};
  }
  settle(packet,{retry=false}={}){
    if(packet.generation!==this.#generation)return;
    this.#inFlight=false;if(retry)this.#dirty=true;
  }
}

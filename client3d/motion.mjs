// Visual locomotion only. Speed is derived from rendered poses, never sent to the server.
export class MotionTracker{
 #last=new Map();
 update(sample,dt){
  if(!Number.isFinite(dt)||dt<0||dt>.25)throw Error('INVALID_MOTION_DT');
  const result=new Map(),next=new Map();
  for(const p of sample?[sample.self,...sample.others]:[]){
   if(!p||typeof p.id!=='string'||!Number.isFinite(p.position?.x)||!Number.isFinite(p.position?.z))throw Error('INVALID_MOTION_POSE');
   const prev=this.#last.get(p.id),distance=prev?Math.hypot(p.position.x-prev.x,p.position.z-prev.z):0;
   const teleport=!!prev&&(distance>2||dt===0&&distance>0),raw=prev&&dt>0&&!teleport?distance/dt:0;
   const speed=teleport||!prev?0:prev.speed+(Math.min(8,raw)-prev.speed)*(1-Math.exp(-18*dt));
   result.set(p.id,{speed,moving:speed>.12,teleport,dt});
   next.set(p.id,{x:p.position.x,z:p.position.z,speed});
  }
  this.#last=next;return result;
 }
 clear(){this.#last.clear();}
}

// Locomotion selection is role-neutral and based on current rendered poses.
export function locomotion(motion,previous='IDLE'){
 if(!motion||!Number.isFinite(motion.speed)||motion.speed<0||!Number.isFinite(motion.dt)||motion.dt<0||motion.dt>.25)throw Error('INVALID_LOCOMOTION');
 const mode=motion.teleport?'IDLE':motion.speed>=(previous==='WALK'?.08:.16)?'WALK':'IDLE';
 return {mode,timeScale:mode==='WALK'?Math.max(.5,Math.min(2,motion.speed/2.5)):1};
}

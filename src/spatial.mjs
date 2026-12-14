// Generic authoritative spatial adapter. No original map dimensions or locations are supplied here.
function requireValue(ok,code){if(!ok)throw new Error(code);}

function rectValid(r){return r&&[r.minX,r.maxX,r.minZ,r.maxZ].every(Number.isFinite)&&r.minX<r.maxX&&r.minZ<r.maxZ;}

function segmentHits(a,b,r){
  let lo=0,hi=1;
  for(const [p,q,min,max] of [[a.x,b.x,r.minX,r.maxX],[a.z,b.z,r.minZ,r.maxZ]]){
    const d=q-p;
    if(Math.abs(d)<1e-12){if(p<min||p>max)return false;continue;}
    const t1=(min-p)/d,t2=(max-p)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    if(lo>hi)return false;
  }
  return true;
}

export function geometry({bounds,walls,radius}){
  requireValue(rectValid(bounds)&&Array.isArray(walls)&&walls.every(rectValid)&&Number.isFinite(radius)&&radius>0&&bounds.maxX-bounds.minX>2*radius&&bounds.maxZ-bounds.minZ>2*radius,'INVALID_GEOMETRY');
  const frame={minX:bounds.minX+radius,maxX:bounds.maxX-radius,minZ:bounds.minZ+radius,maxZ:bounds.maxZ-radius};
  const raw=walls.map(r=>({...r})), expanded=raw.map(r=>({minX:r.minX-radius,maxX:r.maxX+radius,minZ:r.minZ-radius,maxZ:r.maxZ+radius}));
  const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=frame.minX&&p.x<=frame.maxX&&p.z>=frame.minZ&&p.z<=frame.maxZ&&!expanded.some(r=>p.x>r.minX&&p.x<r.maxX&&p.z>r.minZ&&p.z<r.maxZ);
  const clip=(p,d,axis)=>{
    const key=axis==='x'?'x':'z',other=axis==='x'?'z':'x',min=axis==='x'?'minX':'minZ',max=axis==='x'?'maxX':'maxZ',omin=axis==='x'?'minZ':'minX',omax=axis==='x'?'maxZ':'maxX';
    let target=Math.min(frame[max],Math.max(frame[min],p[key]+d));
    for(const r of expanded){
      if(p[other]<=r[omin]||p[other]>=r[omax])continue;
      if(d>0&&p[key]<=r[min]&&target>r[min])target=r[min];
      if(d<0&&p[key]>=r[max]&&target<r[max])target=r[max];
    }
    return {...p,[key]:target};
  };
  return Object.freeze({
    validPoint,
    move(p,delta){
      requireValue(validPoint(p)&&delta&&[delta.x,delta.z].every(Number.isFinite),'INVALID_POSITION');
      const q=clip(clip({x:p.x,z:p.z},delta.x,'x'),delta.z,'z');
      requireValue(validPoint(q),'COLLISION_INVARIANT');return q;
    },
    lineOfSight(a,b){
      requireValue(a&&b&&[a.x,a.z,b.x,b.z].every(Number.isFinite),'INVALID_POSITION');
      return !raw.some(r=>segmentHits(a,b,r));
    }
  });
}

export class SpatialState {
  #geometry;#players=new Map();#now;#policy;
  constructor({geometry:map,players,now,policy}){
    requireValue(map&&typeof map.validPoint==='function'&&typeof map.move==='function'&&typeof map.lineOfSight==='function','INVALID_GEOMETRY');
    requireValue(Array.isArray(players)&&players.length>0&&players.length<=10&&new Set(players.map(p=>p.id)).size===players.length&&players.every(p=>typeof p.id==='string'&&p.id&&map.validPoint(p.position)),'INVALID_ROSTER');
    requireValue(Number.isFinite(now)&&policy&&['speed','inputTtlMs','maxCatchupMs','maxDistance'].every(k=>Number.isFinite(policy[k])&&policy[k]>0),'INVALID_SPATIAL_POLICY');
    this.#geometry=map;this.#now=now;this.#policy={...policy};for(const p of players)this.#players.set(p.id,{id:p.id,position:{x:p.position.x,z:p.position.z},input:null,lastSeq:-1,enabled:true,yaw:0});
  }
  #player(id){const p=this.#players.get(id);requireValue(p,'UNKNOWN_PLAYER');return p;}
  position(id){return {...this.#player(id).position};}
  relocate(id,point){const p=this.#player(id);requireValue(this.#geometry.validPoint(point),'INVALID_POSITION');p.position={x:point.x,z:point.z};p.input=null;}
  input(id,packet,now){
    const p=this.#player(id);
    requireValue(now===this.#now,'ADVANCE_BEFORE_INPUT');
    if(!p.enabled||!packet||!Number.isSafeInteger(packet.seq)||packet.seq<=p.lastSeq||![packet.x,packet.z,packet.yaw].every(Number.isFinite))return false;
    const n=Math.hypot(packet.x,packet.z);if(!Number.isFinite(n))return false;const scale=Math.max(1,n);
    p.lastSeq=packet.seq;p.yaw=Math.atan2(Math.sin(packet.yaw),Math.cos(packet.yaw));p.input={x:packet.x/scale,z:packet.z/scale,at:now};return true;
  }
  setEnabled(id,enabled){requireValue(typeof enabled==='boolean','INVALID_ENABLED');const p=this.#player(id);p.enabled=enabled;if(!enabled)p.input=null;}
  stop(id){this.#player(id).input=null;}
  stopAll(){for(const p of this.#players.values())p.input=null;}
  tick(now,{active=true,speedFor=()=>1}={}){
    requireValue(Number.isFinite(now)&&now>=this.#now&&typeof active==='boolean'&&typeof speedFor==='function','INVALID_TICK');
    const from=Math.max(this.#now,now-this.#policy.maxCatchupMs);
    const next=[];
    for(const p of this.#players.values()){
      if(!active||!p.enabled||!p.input){next.push([p,p.position,!active?null:p.input]);continue;}
      const dt=Math.max(0,Math.min(now,p.input.at+this.#policy.inputTtlMs)-Math.max(from,p.input.at))/1000;
      const scale=speedFor(p.id);requireValue(Number.isFinite(scale)&&scale>=0&&scale<=4,'INVALID_SPEED_SCALE');
      const speed=this.#policy.speed*scale*dt,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      const position=this.#geometry.move(p.position,{x:(p.input.x*c+p.input.z*s)*speed,z:(p.input.z*c-p.input.x*s)*speed});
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

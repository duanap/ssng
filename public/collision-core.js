// Shared deterministic flat collision. AABB test fixtures are not an original map.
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
  requireValue(rectValid(bounds)&&Array.isArray(walls)&&walls.length<=2048&&walls.every(r=>rectValid(r)&&r.minX>=bounds.minX&&r.maxX<=bounds.maxX&&r.minZ>=bounds.minZ&&r.maxZ<=bounds.maxZ)&&Number.isFinite(radius)&&radius>0&&bounds.maxX-bounds.minX>2*radius&&bounds.maxZ-bounds.minZ>2*radius,'INVALID_GEOMETRY');
  const frame={minX:bounds.minX+radius,maxX:bounds.maxX-radius,minZ:bounds.minZ+radius,maxZ:bounds.maxZ-radius};
  const copyRect=r=>({minX:r.minX,maxX:r.maxX,minZ:r.minZ,maxZ:r.maxZ});
  const raw=walls.map(copyRect), originalBounds=copyRect(bounds), expanded=raw.map(r=>({minX:r.minX-radius,maxX:r.maxX+radius,minZ:r.minZ-radius,maxZ:r.maxZ+radius}));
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
    descriptor(){return {bounds:{...originalBounds},walls:raw.map(r=>({...r})),radius};},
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

// Both the authoritative movement tick and presentation prediction use this transform.
export function movementDelta(input,speed,seconds){
 requireValue(input&&[input.x,input.z,input.yaw,speed,seconds].every(Number.isFinite)&&speed>=0&&seconds>=0,'INVALID_MOVEMENT_DELTA');
 const n=Math.hypot(input.x,input.z);requireValue(Number.isFinite(n),'INVALID_MOVEMENT_DELTA');
 const f=speed*seconds/Math.max(1,n),c=Math.cos(input.yaw),s=Math.sin(input.yaw);
 const x=(input.x*c+input.z*s)*f,z=(input.z*c-input.x*s)*f;
 requireValue(Number.isFinite(x)&&Number.isFinite(z),'INVALID_MOVEMENT_DELTA');
 return {x,z};
}

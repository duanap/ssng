// Policy-driven game-only passage and population monitor adapters; no official geometry.
function ensure(ok,code){if(!ok)throw Error(code);}
export class Passages {
  #nodes;#links;#active=new Map();#cooldowns=new Map();#min;#max;#cooldown;
  constructor({geometry,nodes,links,minMs,maxMs,cooldownMs,range}){
    ensure(nodes instanceof Map&&nodes.size>=2&&[...nodes.values()].every(p=>geometry.validPoint(p))&&links instanceof Map&&[...links].every(([from,to])=>nodes.has(from)&&Array.isArray(to)&&to.length&&new Set(to).size===to.length&&to.every(id=>id!==from&&nodes.has(id)))&&[...nodes.keys()].every(id=>links.has(id))&&[minMs,maxMs,cooldownMs].every(x=>Number.isSafeInteger(x)&&x>=0)&&maxMs>minMs&&Number.isFinite(range)&&range>0,'INVALID_PASSAGE_POLICY');
    this.#nodes=new Map([...nodes].map(([id,p])=>[id,{x:p.x,z:p.z}]));this.#links=new Map([...links].map(([id,to])=>[id,[...to]]));this.#min=minMs;this.#max=maxMs;this.#cooldown=cooldownMs;this.range=range;
  }
  inside(id){return this.#active.has(id);}
  nearby(id,now,near){
    if(this.inside(id)||now<(this.#cooldowns.get(id)??-Infinity))return [];
    return [...this.#nodes].filter(([,p])=>near({...p})===true).map(([node])=>node);
  }
  enter(id,node,now,near){
    ensure(!this.inside(id)&&now>=(this.#cooldowns.get(id)??-Infinity)&&this.#nodes.has(node)&&near({...this.#nodes.get(node)})===true,'PASSAGE_FORBIDDEN');
    this.#active.set(id,{node,at:now});
  }
  #end(id,node,now){this.#active.delete(id);this.#cooldowns.set(id,now+this.#cooldown);return {...this.#nodes.get(node)};}
  exit(id,node,now){
    const p=this.#active.get(id);ensure(p&&now>=p.at+this.#min&&now<p.at+this.#max&&this.#links.get(p.node).includes(node),'PASSAGE_FORBIDDEN');
    return this.#end(id,node,now);
  }
  expire(now){const exits=[];for(const [id,p] of this.#active)if(now>=p.at+this.#max)exits.push([id,this.#end(id,p.node,p.at+this.#max)]);return exits;}
  cancelAll(){const exits=[];for(const [id,p] of this.#active){this.#active.delete(id);exits.push([id,{...this.#nodes.get(p.node)}]);}return exits;}
  view(id,now){const p=this.#active.get(id);return p?{inside:true,exits:[...this.#links.get(p.node)],exitReadyAt:p.at+this.#min,expiresAt:p.at+this.#max}:{inside:false,cooldownMs:Math.max(0,(this.#cooldowns.get(id)??now)-now)};}
}
export class Monitor {
  #regions;#policy;#position;
  constructor({geometry,position,range,regions,allowed}){
    ensure(geometry.validPoint(position)&&Number.isFinite(range)&&range>0&&typeof allowed==='function'&&Array.isArray(regions)&&regions.length>0&&new Set(regions.map(r=>r.id)).size===regions.length&&regions.every(r=>typeof r.id==='string'&&r.id&&[r.minX,r.maxX,r.minZ,r.maxZ].every(Number.isFinite)&&r.minX<r.maxX&&r.minZ<r.maxZ),'INVALID_MONITOR');
    for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){const a=regions[i],b=regions[j];ensure(!(Math.max(a.minX,b.minX)<Math.min(a.maxX,b.maxX)&&Math.max(a.minZ,b.minZ)<Math.min(a.maxZ,b.maxZ)),'OVERLAPPING_MONITOR_REGIONS');}
    this.#regions=regions.map(r=>({...r}));this.#policy=allowed;this.#position={...position};this.range=range;
  }
  get position(){return {...this.#position};}
  allowed(view){return this.#policy(view)===true;}
  count(positions){return this.#regions.map(r=>({id:r.id,count:positions.filter(p=>p.x>=r.minX&&p.x<r.maxX&&p.z>=r.minZ&&p.z<r.maxZ).length}));}
}

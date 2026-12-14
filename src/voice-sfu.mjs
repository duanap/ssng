// Per-match mediasoup-compatible audio SFU. Trusted game policy only. No client-selected channels.
function need(ok,code){if(!ok)throw Error(code);}

function normalizeMediaPolicy(policy){
 need(policy&&Number.isSafeInteger(policy.generation)&&policy.generation>0&&Number.isSafeInteger(policy.epoch)&&policy.epoch>0&&Array.isArray(policy.members)&&policy.members.length<=10,"INVALID_MEDIA_POLICY");
 const members=policy.members.map(m=>{need(m&&typeof m.id==="string"&&m.id&&typeof m.connected==="boolean"&&typeof m.publish==="boolean"&&Array.isArray(m.subscribe)&&new Set(m.subscribe).size===m.subscribe.length&&m.subscribe.every(x=>typeof x==="string"&&x!==m.id)&&(!m.connected?(!m.publish&&!m.subscribe.length):true),"INVALID_MEDIA_MEMBER");return {id:m.id,connected:m.connected,publish:m.publish,subscribe:[...m.subscribe].sort()};}).sort((a,b)=>a.id.localeCompare(b.id));
 const map=new Map(members.map(m=>[m.id,m]));need(map.size===members.length&&members.every(m=>m.subscribe.every(id=>map.get(id)?.connected&&map.get(id)?.publish)),"INVALID_MEDIA_ROUTE");
 return {generation:policy.generation,epoch:policy.epoch,members};
}

export class VoiceSfu{
 #router;#options;#policy=null;#seats=new Map();#failed=false;
 constructor({router,transportOptions}){
  need(router&&["createWebRtcTransport","canConsume","close"].every(k=>typeof router[k]==="function")&&router.rtpCapabilities&&transportOptions&&typeof transportOptions==="object","INVALID_SFU");
  this.#router=router;this.#options={...transportOptions,enableSctp:false};
 }
 get closed(){return this.#failed;}
 #close(resource){
  if(!resource||resource.closed)return;
  try{resource.close();}catch{this.#failed=true;try{this.#router.close();}catch{}}
 }
 #retire(seat){
  for(const c of seat.consumers.values())this.#close(c.resource);
  this.#close(seat.producer);for(const t of seat.transports.values())this.#close(t.resource);
  seat.consumers.clear();seat.producer=null;seat.transports.clear();
 }
 #revokeAll(){
  for(const seat of this.#seats.values())this.#retire(seat);this.#seats.clear();
 }
 sync(value){
  need(!this.#failed&&!this.#router.closed,"SFU_CLOSED");
  let next;
  try{next=normalizeMediaPolicy(value);}catch(err){this.close();throw err;}
  const old=this.#policy;
  if(old){
   need(next.generation>=old.generation&&(next.generation>old.generation||next.epoch>=old.epoch),"STALE_MEDIA_POLICY");
   if(next.generation===old.generation&&next.epoch===old.epoch){
    if(JSON.stringify(next)!==JSON.stringify(old)){this.close();throw Error("MEDIA_EPOCH_CONFLICT");}return false;
   }
  }
  this.#revokeAll();need(!this.#failed&&!this.#router.closed,"SFU_CLOSED");this.#policy=next;
  for(const m of next.members)if(m.connected)this.#seats.set(m.id,{permission:m,transports:new Map(),producer:null,consumers:new Map(),busy:false});
  return true;
 }
 #seat(actor,stamp){
  need(!this.#failed&&!this.#router.closed&&this.#policy,"SFU_CLOSED");
  need(stamp?.generation===this.#policy.generation&&stamp?.epoch===this.#policy.epoch,"MEDIA_EPOCH");
  const s=this.#seats.get(actor);need(s,"MEDIA_FORBIDDEN");return s;
 }
 #still(actor,stamp,seat){need(this.#seat(actor,stamp)===seat,"MEDIA_REVOKED");}
 #direction(s,d){need(d==="send"||d==="recv","INVALID_MEDIA_DIRECTION");need(d==="send"?s.permission.publish:s.permission.subscribe.length>0,"MEDIA_FORBIDDEN");}
 #transport(s,d,id){this.#direction(s,d);const t=s.transports.get(d);need(t&&!t.resource.closed&&(id===undefined||t.resource.id===id),"MEDIA_TRANSPORT");return t;}
 async #run(actor,stamp,fn){
  const seat=this.#seat(actor,stamp);need(!seat.busy,"MEDIA_BUSY");seat.busy=true;
  try{return await fn(seat);}finally{seat.busy=false;}
 }
 join(actor,stamp){
  const s=this.#seat(actor,stamp);
  return {generation:this.#policy.generation,epoch:this.#policy.epoch,routerRtpCapabilities:this.#router.rtpCapabilities,publish:s.permission.publish,producers:s.permission.subscribe.flatMap(id=>{const p=this.#seats.get(id)?.producer;return p&&!p.closed?[{owner:id,id:p.id}]:[];})};
 }
 async createTransport(actor,stamp,direction){
  return this.#run(actor,stamp,async s=>{
   this.#direction(s,direction);need(!s.transports.has(direction),"MEDIA_TRANSPORT_EXISTS");
   const resource=await this.#router.createWebRtcTransport({...this.#options,appData:{owner:actor,direction,generation:stamp.generation,epoch:stamp.epoch}});
   try{this.#still(actor,stamp,s);need(!resource.closed,"MEDIA_TRANSPORT");s.transports.set(direction,{resource,connected:false});return {id:resource.id,iceParameters:resource.iceParameters,iceCandidates:resource.iceCandidates,dtlsParameters:resource.dtlsParameters};}
   catch(e){this.#close(resource);throw e;}
  });
 }
 async connect(actor,stamp,{direction,id,dtlsParameters}){
  return this.#run(actor,stamp,async s=>{
   const t=this.#transport(s,direction,id);need(!t.connected&&dtlsParameters&&typeof dtlsParameters==="object","MEDIA_CONNECT");
   try{await t.resource.connect({dtlsParameters});this.#still(actor,stamp,s);need(!t.resource.closed,"MEDIA_TRANSPORT");t.connected=true;return {connected:true};}
   catch(e){this.#close(t.resource);if(s.transports.get(direction)===t)s.transports.delete(direction);throw e;}
  });
 }
 async produce(actor,stamp,{transportId,kind,rtpParameters}){
  return this.#run(actor,stamp,async s=>{
   const t=this.#transport(s,"send",transportId);need(t.connected&&kind==="audio"&&!s.producer&&rtpParameters&&typeof rtpParameters==="object","MEDIA_PRODUCE");
   const p=await t.resource.produce({kind:"audio",rtpParameters,paused:true,appData:{owner:actor,generation:stamp.generation,epoch:stamp.epoch}});
   try{this.#still(actor,stamp,s);need(!p.closed&&p.kind==="audio","MEDIA_PRODUCE");await p.resume();this.#still(actor,stamp,s);need(!p.closed,"MEDIA_PRODUCE");s.producer=p;return {id:p.id};}
   catch(e){this.#close(p);throw e;}
  });
 }
 async consume(actor,stamp,{transportId,owner,rtpCapabilities}){
  return this.#run(actor,stamp,async s=>{
   const t=this.#transport(s,"recv",transportId);
   need(s.permission.subscribe.includes(owner)&&!s.consumers.has(owner),"MEDIA_SUBSCRIBE");
   const p=this.#seats.get(owner)?.producer;
   need(p&&!p.closed&&rtpCapabilities&&this.#router.canConsume({producerId:p.id,rtpCapabilities}),"MEDIA_SUBSCRIBE");
   const resource=await t.resource.consume({producerId:p.id,rtpCapabilities,paused:true,appData:{owner:actor,source:owner,epoch:stamp.epoch,generation:stamp.generation}});
   try{this.#still(actor,stamp,s);need(this.#seats.get(owner)?.producer===p&&!p.closed&&!resource.closed&&resource.kind==="audio","MEDIA_SUBSCRIBE");s.consumers.set(owner,{resource,producer:p,resumed:false});return {id:resource.id,producerId:p.id,kind:resource.kind,rtpParameters:resource.rtpParameters};}
   catch(e){this.#close(resource);throw e;}
  });
 }
 async resumeConsumer(actor,stamp,{owner,id}){
  return this.#run(actor,stamp,async s=>{
   const t=this.#transport(s,"recv");need(t.connected,"MEDIA_CONNECT");const c=s.consumers.get(owner);need(c&&c.resource.id===id&&!c.resource.closed&&s.permission.subscribe.includes(owner)&&this.#seats.get(owner)?.producer===c.producer&&!c.producer.closed,"MEDIA_SUBSCRIBE");
   try{if(!c.resumed)await c.resource.resume();this.#still(actor,stamp,s);need(!c.resource.closed&&this.#seats.get(owner)?.producer===c.producer&&!c.producer.closed,"MEDIA_SUBSCRIBE");c.resumed=true;return {resumed:true};}
   catch(e){this.#close(c.resource);if(s.consumers.get(owner)===c)s.consumers.delete(owner);throw e;}
  });
 }
 leave(actor,stamp){
  const s=this.#seat(actor,stamp);
  for(const other of this.#seats.values()){const c=other.consumers.get(actor);if(c){this.#close(c.resource);other.consumers.delete(actor);}}
  this.#retire(s);this.#seats.set(actor,{permission:s.permission,transports:new Map(),producer:null,consumers:new Map(),busy:false});
  need(!this.#failed,"SFU_CLOSED");return {left:true};
 }
 close(){this.#revokeAll();this.#failed=true;this.#policy=null;try{if(!this.#router.closed)this.#router.close();}catch{}}
}

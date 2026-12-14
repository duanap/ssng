// Per-room SFU lifecycle. Actor must originate from authenticated server context.
import {VoiceSfu} from './voice-sfu.mjs';
function need(ok,code){if(!ok)throw Error(code);}
function snapshotPolicy(p){
 need(p&&typeof p==='object'&&!Array.isArray(p)&&typeof p.room==='string'&&p.room.length>0&&p.room.length<=64&&Number.isSafeInteger(p.generation)&&p.generation>0&&Number.isSafeInteger(p.epoch)&&p.epoch>0&&Array.isArray(p.members)&&p.members.length<=10,'INVALID_HUB_POLICY');
 const members=p.members.map(m=>{
  need(m&&typeof m.id==='string'&&m.id.length>0&&m.id.length<=128&&typeof m.connected==='boolean'&&typeof m.publish==='boolean'&&Array.isArray(m.subscribe)&&m.subscribe.length<=10&&new Set(m.subscribe).size===m.subscribe.length&&m.subscribe.every(id=>typeof id==='string'&&id.length>0&&id.length<=128&&id!==m.id)&&(!m.connected?(!m.publish&&!m.subscribe.length):true),'INVALID_HUB_POLICY');
  return Object.freeze({id:m.id,connected:m.connected,publish:m.publish,subscribe:Object.freeze([...m.subscribe])});
 });
 const byId=new Map(members.map(m=>[m.id,m]));
 need(byId.size===members.length&&members.every(m=>m.subscribe.every(id=>byId.get(id)?.connected&&byId.get(id)?.publish)),'INVALID_HUB_POLICY');
 return Object.freeze({room:p.room,generation:p.generation,epoch:p.epoch,members:Object.freeze(members)});
}
function snapshotPolicies(list){
 need(Array.isArray(list),'INVALID_HUB_POLICY');
 const next=new Map();
 for(const raw of list){const p=snapshotPolicy(raw);need(!next.has(p.room),'INVALID_HUB_POLICY');next.set(p.room,p);}
 return next;
}
export class VoiceHub{
 #factory;#options;#policies=new Map();#entries=new Map();#routerOwners=new WeakMap();#closed=false;
 constructor({routerFactory,transportOptions}){need(typeof routerFactory==="function"&&transportOptions&&typeof transportOptions==="object","INVALID_VOICE_HUB");this.#factory=routerFactory;this.#options=transportOptions;}
 get closed(){return this.#closed;}
 #drop(room,entry){
  if(this.#entries.get(room)===entry)this.#entries.delete(room);
  if(entry.router&&this.#routerOwners.get(entry.router)===entry)this.#routerOwners.delete(entry.router);
  entry.sfu?.close();
 }
 sync(list){
  if(this.#closed)return;
  try{
   const next=snapshotPolicies(list);
   for(const [room,e] of this.#entries){const p=next.get(room);if(!p||p.generation!==e.generation){this.#drop(room,e);continue;}if(e.sfu)e.sfu.sync(p);}
   this.#policies=next;
  }catch{this.close();}
 }
 #check(ctx,stamp){
  need(!this.#closed,"VOICE_UNAVAILABLE");
  const p=this.#policies.get(ctx.room);need(p&&ctx.generation===p.generation&&ctx.epoch===p.epoch&&stamp?.generation===ctx.generation&&stamp?.epoch===ctx.epoch,"MEDIA_EPOCH");
  need(p.members.some(m=>m.id===ctx.actor&&m.connected),"MEDIA_FORBIDDEN");return p;
 }
 async #entry(ctx,stamp){
  this.#check(ctx,stamp);let e=this.#entries.get(ctx.room);
  if(!e){
   e={generation:ctx.generation,sfu:null,router:null,pending:null,seatVersions:new Map()};this.#entries.set(ctx.room,e);
   const entry=e;entry.pending=(async()=>{
    let router,claimed=false;
    try{
     router=await this.#factory();
     need(router&&typeof router==="object","INVALID_SFU_ROUTER");
     need(!this.#routerOwners.has(router),"ROUTER_ALREADY_OWNED");
     this.#routerOwners.set(router,entry);entry.router=router;claimed=true;
     const p=this.#policies.get(ctx.room);
     need(!this.#closed&&this.#entries.get(ctx.room)===entry&&p?.generation===entry.generation,"MEDIA_REVOKED");
     entry.sfu=new VoiceSfu({router,transportOptions:this.#options});entry.sfu.sync(p);return entry.sfu;
    }catch(err){
     if(claimed&&this.#routerOwners.get(router)===entry)this.#routerOwners.delete(router);
     if(entry.sfu)entry.sfu.close();else if(claimed)try{router.close();}catch{}
     if(this.#entries.get(ctx.room)===entry)this.#entries.delete(ctx.room);
     throw err;
    }
   })();
  }
  const version=e.seatVersions.get(ctx.actor)??0;
  const s=e.sfu??await e.pending;const lease={entry:e,s,version};this.#current(ctx,stamp,lease);return lease;
 }
 #current(ctx,stamp,{entry,s,version}){
  this.#check(ctx,stamp);need(this.#entries.get(ctx.room)===entry&&!s.closed&&(entry.seatVersions.get(ctx.actor)??0)===version,"MEDIA_REVOKED");
 }
 async request(ctx,request){
  need(request&&typeof request==="object"&&!Array.isArray(request)&&["JOIN","CREATE_TRANSPORT","CONNECT","PRODUCE","CONSUME","RESUME","LEAVE"].includes(request.type),"INVALID_MEDIA_REQUEST");
  const stamp={generation:request.generation,epoch:request.epoch};this.#check(ctx,stamp);
  if(request.type==="LEAVE"){const e=this.#entries.get(ctx.room);if(!e)return {left:true};e.seatVersions.set(ctx.actor,(e.seatVersions.get(ctx.actor)??0)+1);if(!e.sfu)return {left:true};return e.sfu.leave(ctx.actor,stamp);}
  const lease=await this.#entry(ctx,stamp);this.#current(ctx,stamp,lease);const s=lease.s,id=ctx.actor;let result;
  switch(request.type){
   case "JOIN":result=s.join(id,stamp);break;
   case "CREATE_TRANSPORT":result=await s.createTransport(id,stamp,request.direction);break;
   case "CONNECT":result=await s.connect(id,stamp,request);break;
   case "PRODUCE":result=await s.produce(id,stamp,request);break;
   case "CONSUME":result=await s.consume(id,stamp,request);break;
   case "RESUME":result=await s.resumeConsumer(id,stamp,request);break;
  }
  this.#current(ctx,stamp,lease);return result;
 }
 close(){if(this.#closed)return;this.#closed=true;for(const [room,e] of this.#entries)this.#drop(room,e);this.#policies.clear();}
}

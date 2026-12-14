import test from 'node:test';
import {VoiceHub} from '../src/voice-hub.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
async function rejects(fn,c){let e;try{await fn();}catch(err){e=err;}ok(e?.message===c);}
function roomPolicy(room,generation=1,epoch=1){return {room,generation,epoch,members:[{id:"a",connected:true,publish:true,subscribe:[]},{id:"b",connected:true,publish:false,subscribe:["a"]}]};}
function context(p,actor="a"){return {room:p.room,generation:p.generation,epoch:p.epoch,actor};}
function routerFixture(){return {closed:false,rtpCapabilities:{codecs:["opus"]},createWebRtcTransport(){throw Error("not called");},canConsume:()=>false,close(){this.closed=true;}};}
test("room routers isolated, one creation per room, reset releases exact room",async()=>{const routers=[];const h=new VoiceHub({routerFactory:async()=>{const r=routerFixture();routers.push(r);return r;},transportOptions:{}});const a=roomPolicy("A"),b=roomPolicy("B");h.sync([a,b]);await Promise.all([h.request(context(a),{type:"JOIN",generation:1,epoch:1}),h.request(context(a,"b"),{type:"JOIN",generation:1,epoch:1})]);ok(routers.length===1);await h.request(context(b),{type:"JOIN",generation:1,epoch:1});ok(routers.length===2);h.sync([roomPolicy("A",2),b]);ok(routers[0].closed&&!routers[1].closed);await rejects(()=>h.request(context(a),{type:"JOIN",generation:1,epoch:1}),"MEDIA_EPOCH");h.close();ok(routers[1].closed);});
test("policy input mutation cannot expand a seat permission after synchronization",async()=>{
 const p=roomPolicy("A"),h=new VoiceHub({routerFactory:async()=>routerFixture(),transportOptions:{}});
 h.sync([p]);p.members[1].publish=true;p.members[1].subscribe=[];p.members[0].connected=false;p.members.push({id:"intruder",connected:true,publish:true,subscribe:[]});
 const joined=await h.request(context(p,"b"),{type:"JOIN",generation:1,epoch:1});
 ok(joined.publish===false);await rejects(()=>h.request(context(p,"b"),{type:"CREATE_TRANSPORT",generation:1,epoch:1,direction:"send"}),"MEDIA_FORBIDDEN");
 await rejects(()=>h.request(context(p,"intruder"),{type:"JOIN",generation:1,epoch:1}),"MEDIA_FORBIDDEN");
 h.close();
});
test("router resolving after room reset is closed, and forged actor rejected",async()=>{let resolve;const h=new VoiceHub({routerFactory:()=>new Promise(r=>resolve=r),transportOptions:{}});const p=roomPolicy("A");h.sync([p]);await rejects(()=>h.request(context(p,"intruder"),{type:"JOIN",generation:1,epoch:1}),"MEDIA_FORBIDDEN");const pending=h.request(context(p),{type:"JOIN",generation:1,epoch:1});h.sync([]);const r=routerFixture();resolve(r);await rejects(()=>pending,"MEDIA_REVOKED");ok(r.closed);h.close();});
test("epoch policy change rejects stale requests even during router creation",async()=>{let resolve;const h=new VoiceHub({routerFactory:()=>new Promise(r=>resolve=r),transportOptions:{}});const p=roomPolicy("A");h.sync([p]);const pending=h.request(context(p),{type:"JOIN",generation:1,epoch:1});const next=roomPolicy("A",1,2);h.sync([next]);const r=routerFixture();resolve(r);await rejects(()=>pending,"MEDIA_EPOCH");const result=await h.request(context(next),{type:"JOIN",generation:1,epoch:2});ok(result.epoch===2&&!r.closed);h.close();});

test("one SFU router object cannot be shared across rooms or closed by a rejected room",async()=>{
 const shared=routerFixture(),separate=routerFixture();let calls=0;
 const h=new VoiceHub({routerFactory:async()=>{calls++;return calls<=2?shared:separate;},transportOptions:{}});
 const a=roomPolicy("A"),b=roomPolicy("B");h.sync([a,b]);
 await h.request(context(a),{type:"JOIN",generation:1,epoch:1});
 await rejects(()=>h.request(context(b),{type:"JOIN",generation:1,epoch:1}),"ROUTER_ALREADY_OWNED");
 ok(!shared.closed);
 ok((await h.request(context(a,"b"),{type:"JOIN",generation:1,epoch:1})).publish===false);
 const joined=await h.request(context(b),{type:"JOIN",generation:1,epoch:1});
 ok(joined.publish===true&&!separate.closed&&!shared.closed);
 h.close();ok(shared.closed&&separate.closed);
});

test("seat leave during router creation invalidates only the pending seat lease",async()=>{
 let resolve;const router=routerFixture(),h=new VoiceHub({routerFactory:()=>new Promise(r=>resolve=r),transportOptions:{}});
 const p=roomPolicy("A");h.sync([p]);
 const pending=h.request(context(p,"a"),{type:"JOIN",generation:1,epoch:1});
 await h.request(context(p,"a"),{type:"LEAVE",generation:1,epoch:1});
 resolve(router);await rejects(()=>pending,"MEDIA_REVOKED");
 ok(!router.closed);
 const joined=await h.request(context(p,"a"),{type:"JOIN",generation:1,epoch:1});
 ok(joined.publish===true&&!router.closed);
 h.close();ok(router.closed);
});
test("leaving one seat does not revoke a peer's in-flight shared room router request",async()=>{
 let resolve;const router=routerFixture(),h=new VoiceHub({routerFactory:()=>new Promise(r=>resolve=r),transportOptions:{}});
 const p=roomPolicy("A");h.sync([p]);
 const a=h.request(context(p,"a"),{type:"JOIN",generation:1,epoch:1});
 const b=h.request(context(p,"b"),{type:"JOIN",generation:1,epoch:1});
 await h.request(context(p,"a"),{type:"LEAVE",generation:1,epoch:1});
 resolve(router);await rejects(()=>a,"MEDIA_REVOKED");
 const guest=await b;ok(guest.publish===false&&!router.closed);
 h.close();ok(router.closed);
});

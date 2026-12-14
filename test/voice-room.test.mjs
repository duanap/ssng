import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {VoiceHub} from '../src/voice-hub.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
async function rejects(fn,c){let e;try{await fn();}catch(err){e=err;}ok((e?.code??e?.message)===c);}
function fakeRouter(){
 const resources=[];let serial=0;
 const make=(type,extra={})=>{const r={id:type+"-"+(++serial),closed:false,close(){this.closed=true;},async resume(){this.paused=false;},...extra};resources.push(r);return r;};
 const router={closed:false,rtpCapabilities:{codecs:[]},canConsume:()=>true,close(){this.closed=true;for(const r of resources)r.close();},async createWebRtcTransport(){return make("t",{iceParameters:{},iceCandidates:[],dtlsParameters:{},async connect(){},async produce(o){return make("p",{kind:o.kind,paused:o.paused});},async consume(o){return make("c",{kind:"audio",paused:o.paused,rtpParameters:{}});}});}};
 return {router,resources};
}
function fixture(){
 let now=0;const routers=[];
 const hub=new VoiceHub({routerFactory:async()=>{const r=fakeRouter();routers.push(r);return r.router;},transportOptions:{}});
 const rooms=new Rooms({now:()=>now,labFactory:(r,t)=>createFixtureMatch(r,t,{random:()=>0})});rooms.setMediaObserver(p=>hub.sync(p));
 const a=rooms.create("Host"),b=rooms.join(a.state.code,"B"),c=rooms.join(a.state.code,"C");
 for(const p of [a,b,c])rooms.command(p.token,{type:"READY",value:true});const g=rooms.labCommand(a.token,{type:"LAB_START",generation:0}).generation;
 return {rooms,hub,routers,a,b,c,g,advance:ms=>now+=ms,ctx:p=>rooms.labMediaContext(p.token),action:(p,seq,message)=>rooms.labCommand(p.token,{type:"LAB_ACTION",generation:g,seq,message}),call:(ctx,type,body={})=>hub.request(ctx,{type,generation:ctx.generation,epoch:ctx.epoch,...body})};
}
test("game speaker changes synchronously revoke actual SFU-controller resources and room reset closes router",async()=>{
 const f=fixture();const before=f.ctx(f.a);const j=await f.call(before,"JOIN");eq(j.publish,false);await rejects(()=>f.call(before,"CREATE_TRANSPORT",{direction:"send"}),"MEDIA_FORBIDDEN");
 f.action(f.a,1,{type:"MEET",kind:"HALL"});const a=f.ctx(f.a),b=f.ctx(f.b);ok(a.epoch>before.epoch);eq((await f.call(a,"JOIN")).publish,true);eq((await f.call(b,"JOIN")).publish,false);
 const t=await f.call(a,"CREATE_TRANSPORT",{direction:"send"});await f.call(a,"CONNECT",{direction:"send",id:t.id,dtlsParameters:{}});const producer=await f.call(a,"PRODUCE",{transportId:t.id,kind:"audio",rtpParameters:{}});
 eq((await f.call(b,"JOIN")).producers,[{owner:f.a.state.self.id,id:producer.id}]);const r=await f.call(b,"CREATE_TRANSPORT",{direction:"recv"});const c=await f.call(b,"CONSUME",{transportId:r.id,owner:f.a.state.self.id,rtpCapabilities:{}});await f.call(b,"CONNECT",{direction:"recv",id:r.id,dtlsParameters:{}});await f.call(b,"RESUME",{owner:f.a.state.self.id,id:c.id});
 f.advance(3000);f.rooms.tickLabs();ok(f.routers[0].resources.every(r=>r.closed));await rejects(()=>f.call(a,"JOIN"),"MEDIA_EPOCH");eq((await f.call(f.ctx(f.b),"JOIN")).publish,true);
 f.rooms.labCommand(f.a.token,{type:"LAB_RESET",generation:f.g});ok(f.routers[0].router.closed);await rejects(()=>f.call(b,"JOIN"),"MEDIA_EPOCH");f.hub.close();
});
test("voice policy is private server projection and invalid room session cannot select actor",async()=>{
 const f=fixture();const p=f.rooms.mediaPolicies()[0];ok(p.members.every(m=>Object.keys(m).sort().join(",")==="connected,id,publish,subscribe"));ok(!JSON.stringify(p).includes(f.a.token));eq(f.rooms.state(f.a.token).lab.voice,true);await rejects(()=>Promise.resolve(f.rooms.labMediaContext("forged")),"UNAUTHORIZED");await rejects(()=>f.call({...f.ctx(f.a),actor:"forged"},"JOIN"),"MEDIA_FORBIDDEN");f.rooms.command(f.b.token,{type:"LEAVE"});eq(f.rooms.mediaPolicies(),[]);f.hub.close();
});
test("normal lobby never exposes media context unless explicitly attached",async()=>{
 const r=new Rooms(),a=r.create("A");await rejects(()=>Promise.resolve(r.labMediaContext(a.token)),"NOT_FOUND");eq(r.mediaPolicies(),[]);
});

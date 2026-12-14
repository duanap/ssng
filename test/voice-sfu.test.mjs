import test from 'node:test';
import {VoiceSfu} from '../src/voice-sfu.mjs';
function ok(v){if(!v)throw Error("assertion failed");}

function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}

function throws(fn,c){let err;try{fn();}catch(e){err=e;}ok(err?.message===c);}

async function rejects(fn,c){let err;try{await fn();}catch(e){err=e;}ok(err?.message===c);}

function mockRouter(){
 let serial=0;const events=[],resources=[],deferred={next:null,consumeNext:null};
 const make=(kind,extra={})=>{
  const r={id:kind+"-"+(++serial),closed:false,...extra,close(){if(this.closed)return;this.closed=true;events.push("close:"+this.id);},async resume(){if(this.closed)throw Error("closed");this.paused=false;events.push("resume:"+this.id);}};
  resources.push(r);return r;
 };
 const router={closed:false,rtpCapabilities:{codecs:["opus"]},canConsume:()=>true,close(){this.closed=true;for(const r of resources)r.close();},async createWebRtcTransport(options){
  const wait=deferred.next;deferred.next=null;if(wait)await wait;
  return make("transport",{options,iceParameters:{},iceCandidates:[],dtlsParameters:{},async connect({dtlsParameters}){this.dtls=dtlsParameters;},async produce(opts){return make("producer",{kind:opts.kind,paused:opts.paused,options:opts});},async consume(opts){const wait=deferred.consumeNext;deferred.consumeNext=null;if(wait)await wait;return make("consumer",{kind:"audio",paused:opts.paused,rtpParameters:{},options:opts});}});
 }};
 return {router,events,resources,deferred};
}

function policy(epoch=1,generation=1,who="a"){
 return {generation,epoch,members:["a","b","c"].map(id=>({id,connected:true,publish:id===who,subscribe:id===who?[]:id==="c"?[]:[who]}))};
}

function fixture(){const f=mockRouter(),s=new VoiceSfu({router:f.router,transportOptions:{listenInfos:[{protocol:"udp",ip:"127.0.0.1"}],enableSctp:true}});const stamp={generation:1,epoch:1};s.sync(policy());return {...f,s,stamp};}

async function transport(s,actor,stamp,direction){const t=await s.createTransport(actor,stamp,direction);await s.connect(actor,stamp,{direction,id:t.id,dtlsParameters:{fingerprints:[]}});return t;}

async function producer(f){const t=await transport(f.s,"a",f.stamp,"send");return f.s.produce("a",f.stamp,{transportId:t.id,kind:"audio",rtpParameters:{codecs:[]}});}
test("voice send and receive uses audio-only, server ownership and paused consumer",async()=>{const f=fixture(),{s,stamp}=f;await rejects(()=>s.createTransport("c",stamp,"recv"),"MEDIA_FORBIDDEN");await rejects(()=>s.createTransport("b",stamp,"send"),"MEDIA_FORBIDDEN");const t=await transport(s,"a",stamp,"send");await rejects(()=>s.produce("a",stamp,{transportId:t.id,kind:"video",rtpParameters:{}}),"MEDIA_PRODUCE");const p=await s.produce("a",stamp,{transportId:t.id,kind:"audio",rtpParameters:{}});eq(s.join("b",stamp).producers,[{owner:"a",id:p.id}]);eq(s.join("c",stamp).producers,[]);const recv=await s.createTransport("b",stamp,"recv");await rejects(()=>s.consume("b",stamp,{transportId:recv.id,owner:"c",rtpCapabilities:{}}),"MEDIA_SUBSCRIBE");const c=await s.consume("b",stamp,{transportId:recv.id,owner:"a",rtpCapabilities:{}});const resource=f.resources.find(x=>x.id===c.id);ok(resource.paused);await rejects(()=>s.resumeConsumer("b",stamp,{owner:"a",id:c.id}),"MEDIA_CONNECT");await s.connect("b",stamp,{direction:"recv",id:recv.id,dtlsParameters:{}});eq(resource.options.appData.source,"a");eq(f.resources[0].options.enableSctp,false);await rejects(()=>s.resumeConsumer("b",stamp,{owner:"a",id:"forged"}),"MEDIA_SUBSCRIBE");await s.resumeConsumer("b",stamp,{owner:"a",id:c.id});ok(!resource.paused);});
test("epoch change closes resources before granting next speaker",async()=>{const f=fixture();await producer(f);const recv=await transport(f.s,"b",f.stamp,"recv");await f.s.consume("b",f.stamp,{transportId:recv.id,owner:"a",rtpCapabilities:{}});const old=[...f.resources];const next={generation:1,epoch:2,members:[{id:"a",connected:true,publish:false,subscribe:["b"]},{id:"b",connected:true,publish:true,subscribe:[]},{id:"c",connected:false,publish:false,subscribe:[]}]};ok(f.s.sync(next));ok(old.every(r=>r.closed));throws(()=>f.s.join("a",f.stamp),"MEDIA_EPOCH");eq(f.s.join("a",{generation:1,epoch:2}).publish,false);throws(()=>f.s.join("c",{generation:1,epoch:2}),"MEDIA_FORBIDDEN");ok(!f.s.sync(next));});
test("in-flight create revoked and late resource closed on policy update",async()=>{const f=fixture();let finish;f.deferred.next=new Promise(r=>finish=r);const pending=f.s.createTransport("a",f.stamp,"send");await rejects(()=>f.s.createTransport("a",f.stamp,"send"),"MEDIA_BUSY");f.s.sync({...policy(2),members:[{id:"a",connected:true,publish:false,subscribe:[]}]});finish();await rejects(()=>pending,"MEDIA_EPOCH");ok(f.resources.every(r=>r.closed));});
test("leave closes producer and its downstream subscriptions, no cross-owner transport",async()=>{const f=fixture();await producer(f);const t=await transport(f.s,"b",f.stamp,"recv");await f.s.consume("b",f.stamp,{transportId:t.id,owner:"a",rtpCapabilities:{}});await rejects(()=>f.s.connect("a",f.stamp,{direction:"send",id:t.id,dtlsParameters:{}}),"MEDIA_TRANSPORT");f.s.leave("a",f.stamp);eq(f.s.join("b",f.stamp).producers,[]);ok(f.resources.filter(r=>r.id.startsWith("producer")||r.id.startsWith("consumer")).every(r=>r.closed));await producer(f);ok(f.s.join("b",f.stamp).producers.length===1);});
test("invalid or same-epoch policy conflict fails closed; older epoch rejected",async()=>{const f=fixture();await producer(f);throws(()=>f.s.sync(policy(0)),"INVALID_MEDIA_POLICY");ok(f.s.closed&&f.router.closed);const g=fixture();g.s.sync(policy(2));throws(()=>g.s.sync(policy(1)),"STALE_MEDIA_POLICY");ok(!g.s.closed);const bad=policy(2);bad.members[0].publish=false;bad.members[1].subscribe=[];throws(()=>g.s.sync(bad),"MEDIA_EPOCH_CONFLICT");ok(g.s.closed);});

test("in-flight consume is closed when the room media epoch changes",async()=>{
 const f=fixture();await producer(f);const recv=await transport(f.s,"b",f.stamp,"recv");
 let finish;f.deferred.consumeNext=new Promise(r=>finish=r);
 const pending=f.s.consume("b",f.stamp,{transportId:recv.id,owner:"a",rtpCapabilities:{}});
 await Promise.resolve();
 f.s.sync(policy(2));finish();
 await rejects(()=>pending,"MEDIA_EPOCH");
 const late=f.resources.find(r=>r.id.startsWith("consumer-"));
 ok(late?.closed);ok(f.resources.every(r=>r.closed));
});

import test from 'node:test';
import {VoiceClient} from '../media/voice-client.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
async function rejects(fn,c){let e;try{await fn();}catch(err){e=err;}ok(e?.message===c);}
function clientFixture(){
 const calls=[],tracks=[],resources=[],sinks=[],status=[];let captureFn=null,callHook=null,producers=[],publish=true,epoch=1;
 const makeTrack=()=>{const t=Object.assign(new EventTarget(),{kind:"audio",readyState:"live",stopped:false,stop(){this.stopped=true;this.readyState="ended";},end(){this.readyState="ended";this.dispatchEvent(new Event("ended"));}});tracks.push(t);return t;};
 const stream=()=>{const t=makeTrack();return {getAudioTracks:()=>[t],getTracks:()=>[t]};};
 const makeResource=extra=>{const r={closed:false,close(){this.closed=true;},...extra};resources.push(r);return r;};
 const transport=opts=>{
  const handlers={},resource=makeResource({id:opts.id,on(name,fn){handlers[name]=fn;},async produce({track}){
   await new Promise((r,j)=>handlers.connect({dtlsParameters:{}},r,j));const p=await new Promise((r,j)=>handlers.produce({kind:"audio",rtpParameters:{}},r,j));return makeResource({id:p.id,track});
  },async consume(info){await new Promise((r,j)=>handlers.connect({dtlsParameters:{}},r,j));return makeResource({id:info.id,track:makeTrack()});}});
  resource.emit=(name,...args)=>handlers[name]?.(...args);return resource;
 };
 const client=new VoiceClient({call:async q=>{
  calls.push({...q});if(callHook)await callHook(q);
  if(q.type==="JOIN")return {generation:1,epoch,publish,routerRtpCapabilities:{},producers};
  if(q.type==="CREATE_TRANSPORT")return {id:q.direction};
  if(q.type==="PRODUCE")return {id:"producer"};
  if(q.type==="CONSUME")return {id:"consumer",kind:"audio",producerId:producers.find(p=>p.owner===q.owner)?.id,rtpParameters:{}};
  return {};
 },deviceFactory:()=>({load:async()=>{},canProduce:k=>k==="audio",recvRtpCapabilities:{},createSendTransport:transport,createRecvTransport:transport}),capture:async opts=>{eq(opts.video,false);return captureFn?captureFn():stream();},audioSink:(track,owner)=>{const s={owner,disposed:false};sinks.push(s);return ()=>{s.disposed=true;};},notify:s=>status.push(s)});
 function policy({e=1,p=true,sub=[]}={}){epoch=e;publish=p;client.update({generation:1,epoch:e,publish:p,subscribe:sub});}
 return {client,calls,tracks,resources,sinks,status,policy,stream,setCapture:fn=>{captureFn=fn;},setProducers:p=>{producers=p;},setCallHook:fn=>{callHook=fn;}};
}
test("microphone only requested explicitly, audio-only and leave closes tracks",async()=>{const f=clientFixture();f.policy();await f.client.enable();eq(f.tracks.length,0);await f.client.startMicrophone();ok(f.client.microphone&&f.tracks.length===1);ok(f.calls.some(c=>c.type==="PRODUCE"&&c.kind==="audio"));await f.client.disable();ok(f.tracks.every(t=>t.stopped)&&f.resources.every(r=>r.closed)&&!f.client.enabled);});
test("epoch revoke during delayed permission request stops late microphone track",async()=>{const f=clientFixture();f.policy();await f.client.enable();let resolve;f.setCapture(()=>new Promise(r=>resolve=r));const p=f.client.startMicrophone();f.policy({e:2,p:false});const stream=f.stream();resolve(stream);await rejects(()=>p,"VOICE_REVOKED");ok(stream.getTracks()[0].stopped&&!f.client.microphone);ok(!f.calls.some(c=>c.type==="PRODUCE"));});
test("receiver consumes only allowed audio, resumes after local setup, revokes immediately",async()=>{const f=clientFixture();f.setProducers([{owner:"a",id:"p1"},{owner:"hidden",id:"p2"}]);f.policy({p:false,sub:["a"]});await f.client.enable();eq(f.calls.filter(c=>c.type==="CONSUME").map(c=>c.owner),["a"]);eq(f.sinks.map(s=>s.owner),["a"]);ok(f.calls.findIndex(c=>c.type==="CONNECT")<f.calls.findIndex(c=>c.type==="RESUME"));f.policy({e:2,p:false});ok(f.sinks.every(s=>s.disposed)&&f.resources.every(r=>r.closed));await rejects(()=>f.client.startMicrophone(),"MICROPHONE_FORBIDDEN");});
test("stale policy ignored, same epoch conflict shuts down",async()=>{const f=clientFixture();f.policy({e:2,p:true});await f.client.enable();await f.client.startMicrophone();eq(f.client.update({generation:1,epoch:1,publish:false,subscribe:[]}),false);ok(f.client.microphone);let caught=false;try{f.client.update({generation:1,epoch:2,publish:false,subscribe:[]});}catch(e){caught=e.message==="VOICE_POLICY_CONFLICT";}ok(caught&&f.tracks.every(t=>t.stopped)&&!f.client.enabled);});

test("microphone permission denial preserves an active listen-only session and allows retry",async()=>{
 const f=clientFixture();f.setProducers([{owner:"a",id:"p1"}]);f.policy({p:true,sub:["a"]});await f.client.enable();
 ok(f.sinks.length===1&&!f.sinks[0].disposed);
 f.setCapture(()=>Promise.reject(new Error("permission denied")));
 let error;try{await f.client.startMicrophone();}catch(e){error=e;}
 ok(error?.message==="permission denied");
 ok(f.client.enabled&&!f.client.microphone&&!f.sinks[0].disposed);
 ok(!f.calls.some(c=>c.type==="LEAVE"));
 f.setCapture(()=>f.stream());await f.client.startMicrophone();ok(f.client.microphone);
 const micTrack=f.tracks.at(-1);await f.client.disable();ok(micTrack.stopped);ok(f.sinks.every(x=>x.disposed));
});
test("a late failed event from a revoked transport cannot abort the replacement epoch",async()=>{
 const f=clientFixture();f.policy();await f.client.enable();await f.client.startMicrophone();
 const oldSend=f.resources.find(r=>r.id==="send");ok(oldSend);
 f.policy({e:2,p:true});ok(f.client.enabled&&!f.client.microphone);
 oldSend.emit("connectionstatechange","failed");
 await Promise.resolve();ok(f.client.enabled);
 ok(!f.calls.some(c=>c.type==="LEAVE"));
 await f.client.disable();
});

test("microphone ending while produce is pending immediately releases voice and never revives",async()=>{
 const f=clientFixture();f.policy();await f.client.enable();
 let entered,release;const producing=new Promise(r=>entered=r),gate=new Promise(r=>release=r);
 f.setCallHook(q=>{if(q.type==="PRODUCE"){entered();return gate;}});
 const pending=f.client.startMicrophone(),settled=pending.then(()=>null,e=>e);await producing;
 const track=f.tracks.at(-1),premature=f.client.microphone;track.end();
 const released=!f.client.enabled&&!f.client.microphone&&track.stopped&&f.calls.some(c=>c.type==="LEAVE");
 release();const error=await settled;
 ok(released);ok(!premature);ok(error?.message==="VOICE_REVOKED");ok(f.resources.every(r=>r.closed));ok(!f.client.microphone);
});
test("already ended capture cannot create a send transport or be shown as active",async()=>{
 const f=clientFixture();f.policy();await f.client.enable();
 const stream=f.stream();stream.getAudioTracks()[0].stop();f.setCapture(()=>stream);
 await rejects(()=>f.client.startMicrophone(),"MICROPHONE_ENDED");
 ok(!f.client.microphone&&!f.client.enabled);ok(!f.calls.some(c=>c.type==="CREATE_TRANSPORT"||c.type==="PRODUCE"));
});
test("voice retry waits for previous LEAVE, and closing cancels a pending retry",async()=>{
 const f=clientFixture();f.policy();await f.client.enable();await f.client.startMicrophone();
 let release;f.setCallHook(q=>q.type==="LEAVE"?new Promise(r=>release=r):undefined);
 f.resources.find(r=>r.id==="send").emit("connectionstatechange","failed");
 ok(!f.client.enabled&&!f.client.microphone);const count=f.calls.length;
 const retry=f.client.enable();await Promise.resolve();
 const premature=f.calls.length!==count||f.client.enabled;
 release();await retry;ok(!premature);ok(f.client.enabled);eq(f.calls.slice(count).map(q=>q.type),["JOIN"]);
 await f.client.startMicrophone();f.resources.filter(r=>r.id==="send").at(-1).emit("connectionstatechange","failed");
 const before=f.calls.length,again=f.client.enable(),closing=f.client.disable();
 release();await Promise.all([again,closing]);ok(!f.client.enabled&&!f.client.microphone);eq(f.calls.length,before);
});

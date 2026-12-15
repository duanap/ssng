// Browser media controller. Device and platform audio interfaces are injected for tests.
function need(ok,code){if(!ok)throw Error(code);}

function sameStamp(a,b){return !!a&&!!b&&a.generation===b.generation&&a.epoch===b.epoch;}

function closeResource(resource){try{resource?.close();}catch{/* local resources must still be released */}}

function stopStream(stream){for(const track of stream?.getTracks?.()??[])try{track.stop();}catch{}}
function disposeConsumer(c){
 if(c.closed)return;c.closed=true;
 try{c.dispose?.();}catch{}closeResource(c.resource);
}

export class VoiceClient {
 #call;#makeDevice;#capture;#sink;#notify;#policy=null;#state=null;#enabled=false;#leaving=null;#intent=0;
 constructor({call,deviceFactory,capture,audioSink,notify=()=>{}}){
  need([call,deviceFactory,capture,audioSink,notify].every(fn=>typeof fn==="function"),"INVALID_VOICE_CLIENT");
  this.#call=call;this.#makeDevice=deviceFactory;this.#capture=capture;this.#sink=audioSink;this.#notify=notify;
 }
 get enabled(){return this.#enabled;}
 get microphone(){const s=this.#state;return !!(s?.producer&&!s.producer.closed&&s.microphone?.getAudioTracks().some(t=>t.readyState!=="ended"));}
 #clear(state){
  if(!state)return;
  stopStream(state.microphone);state.microphone=null;
  for(const c of state.consumers.values())disposeConsumer(c);
  state.consumers.clear();closeResource(state.producer);closeResource(state.send);closeResource(state.recv);
  state.producer=state.send=state.recv=null;
 }
 #replace(){
  const old=this.#state;this.#state=null;this.#clear(old);
  if(this.#enabled&&this.#policy)this.#state={stamp:{generation:this.#policy.generation,epoch:this.#policy.epoch},device:null,send:null,recv:null,producer:null,microphone:null,consumers:new Map(),busy:false};
 }
 update(policy){
  need(policy&&Number.isSafeInteger(policy.generation)&&policy.generation>0&&Number.isSafeInteger(policy.epoch)&&policy.epoch>0&&typeof policy.publish==="boolean"&&Array.isArray(policy.subscribe)&&new Set(policy.subscribe).size===policy.subscribe.length&&policy.subscribe.every(x=>typeof x==="string"),"INVALID_VOICE_POLICY");
  const p={...policy,subscribe:[...policy.subscribe].sort()};
  if(this.#policy&&(p.generation<this.#policy.generation||p.generation===this.#policy.generation&&p.epoch<this.#policy.epoch))return false;
  const old=this.#policy,changed=!sameStamp(old,p);
  if(!changed&&old&&(old.publish!==p.publish||JSON.stringify(old.subscribe)!==JSON.stringify(p.subscribe))){this.disable();throw Error("VOICE_POLICY_CONFLICT");}
  this.#policy=p;if(changed){this.#replace();this.#notify("权限已更新");}return changed;
 }
 #current(state){need(this.#enabled&&this.#state===state&&sameStamp(state.stamp,this.#policy),"VOICE_REVOKED");}
 async #request(state,type,body={}){
  this.#current(state);const result=await this.#call({type,...body,...state.stamp});this.#current(state);return result;
 }
 async #join(s){
  const join=await this.#request(s,"JOIN");
  need(sameStamp(s.stamp,join)&&Array.isArray(join.producers)&&typeof join.publish==="boolean"&&join.publish===this.#policy.publish,"INVALID_VOICE_JOIN");
  if(!s.device){const d=await this.#makeDevice();this.#current(s);await d.load({routerRtpCapabilities:join.routerRtpCapabilities});this.#current(s);s.device=d;}
  return join;
 }
 async #transport(s,direction){
  if(s[direction])return s[direction];
  const opts=await this.#request(s,"CREATE_TRANSPORT",{direction});
  const resource=direction==="send"?s.device.createSendTransport(opts):s.device.createRecvTransport(opts);
  try{
   this.#current(s);
   resource.on("connect",({dtlsParameters},callback,errback)=>{this.#request(s,"CONNECT",{direction,id:resource.id,dtlsParameters}).then(()=>callback(),errback);});
   if(direction==="send")resource.on("produce",({kind,rtpParameters},callback,errback)=>{this.#request(s,"PRODUCE",{transportId:resource.id,kind,rtpParameters}).then(result=>callback({id:result.id}),errback);});
   resource.on("connectionstatechange",state=>{if(state==="failed"&&this.#state===s)void this.#abort(s,Error("VOICE_CONNECTION_FAILED"));});
   s[direction]=resource;return resource;
  }catch(err){closeResource(resource);throw err;}
 }
 // A same-epoch LEAVE retires the server seat; it must settle before retrying.
 #leave(s){
  if(!s)return this.#leaving??Promise.resolve();
  const pending=(async()=>{try{await this.#call({type:"LEAVE",...s.stamp});}catch{}})();
  this.#leaving=pending;
  void pending.then(()=>{if(this.#leaving===pending)this.#leaving=null;});
  return pending;
 }
 async #abort(s,err){
  if(this.#state!==s)return;
  this.#state=null;this.#clear(s);this.#enabled=false;
  const leaving=this.#leave(s);this.#notify(err?.message??"语音连接失败");await leaving;
 }
 async enable(){
  need(this.#policy,"VOICE_NOT_READY");
  const intent=++this.#intent;
  if(this.#leaving)await this.#leaving;
  if(intent!==this.#intent)return;
  if(!this.#enabled){this.#enabled=true;this.#replace();}
  await this.refresh();
 }
 async refresh(){
  const s=this.#state;if(!this.#enabled||!s||s.busy)return;
  if(!this.#policy.publish&&!this.#policy.subscribe.length)return;
  s.busy=true;
  try{
   const join=await this.#join(s),permitted=new Map(join.producers.filter(p=>this.#policy.subscribe.includes(p.owner)&&typeof p.id==="string").map(p=>[p.owner,p.id]));
   for(const [owner,c] of s.consumers)if(permitted.get(owner)!==c.producerId){disposeConsumer(c);s.consumers.delete(owner);}
   for(const [owner,producerId] of permitted){
    if(s.consumers.has(owner))continue;
    const recv=await this.#transport(s,"recv"),info=await this.#request(s,"CONSUME",{transportId:recv.id,owner,rtpCapabilities:s.device.recvRtpCapabilities});
    need(info.kind==="audio"&&info.producerId===producerId,"INVALID_VOICE_CONSUMER");
    const resource=await recv.consume(info),entry={resource,dispose:null,producerId,closed:false};
    try{
     this.#current(s);entry.dispose=this.#sink(resource.track,owner);need(typeof entry.dispose==="function","INVALID_AUDIO_SINK");
     // Register before the asynchronous resume: an epoch change must remove
     // the local audio sink immediately even when the network never answers.
     s.consumers.set(owner,entry);
     await this.#request(s,"RESUME",{owner,id:info.id});
    }catch(err){if(s.consumers.get(owner)===entry)s.consumers.delete(owner);disposeConsumer(entry);throw err;}
   }
   this.#notify(this.microphone?"麦克风已开启":"语音已连接");
  }catch(err){await this.#abort(s,err);}finally{s.busy=false;}
 }
 async startMicrophone(){
  const s=this.#state;need(this.#enabled&&s&&this.#policy.publish&&!s.microphone&&!s.busy,"MICROPHONE_FORBIDDEN");
  s.busy=true;let stream;
  try{
   // Called only from an explicit user gesture; request no camera.
   try{stream=await this.#capture({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});}
   catch(err){this.#current(s);this.#notify("麦克风权限未授予");throw err;}
   this.#current(s);need(this.#policy.publish,"MICROPHONE_FORBIDDEN");
   const tracks=stream.getAudioTracks();need(tracks.length===1&&stream.getTracks().every(t=>t.kind==="audio"),"INVALID_MICROPHONE");
   const track=tracks[0];need(track.readyState!=="ended","MICROPHONE_ENDED");
   // Capture may end while JOIN/CONNECT/PRODUCE is still in flight.
   s.microphone=stream;track.addEventListener?.("ended",()=>{if(this.#state===s&&s.microphone===stream)void this.#abort(s,Error("MICROPHONE_ENDED"));},{once:true});
   await this.#join(s);need(s.device.canProduce("audio"),"AUDIO_UNSUPPORTED");
   const send=await this.#transport(s,"send");
   this.#current(s);need(track.readyState!=="ended","MICROPHONE_ENDED");
   const producer=await send.produce({track,stopTracks:false,codecOptions:{opusStereo:false,opusDtx:true,opusFec:true}});
   try{this.#current(s);need(track.readyState!=="ended","MICROPHONE_ENDED");s.producer=producer;}
   catch(err){closeResource(producer);throw err;}
   this.#notify("麦克风已开启");
  }catch(err){
   stopStream(stream);
   // A permission denial happens before any send-side SFU resource exists.
   // Keep an already working listen-only session alive so the user can retry.
   if(stream!==undefined)await this.#abort(s,err);
   throw err;
  }finally{s.busy=false;}
 }
 async disable(){
  ++this.#intent;const s=this.#state;this.#enabled=false;this.#state=null;this.#clear(s);
  const leaving=this.#leave(s);this.#notify("语音已关闭");await leaving;
 }
}

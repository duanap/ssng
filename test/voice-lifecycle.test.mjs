import test from 'node:test';
import assert from 'node:assert/strict';
import {VoiceHub} from '../src/voice-hub.mjs';
import {voicePolicyForFrame} from '../public/voice-policy.js';
function fixture(){
 let resolve;let count=0;
 const router={closed:false,rtpCapabilities:{codecs:[]},canConsume:()=>false,createWebRtcTransport(){throw Error('not called');},close(){this.closed=true;}};
 const h=new VoiceHub({routerFactory:()=>{count++;return new Promise(r=>resolve=r);},transportOptions:{}});
 const policy={room:'A',generation:1,epoch:1,members:[{id:'a',connected:true,publish:true,subscribe:[]},{id:'b',connected:true,publish:false,subscribe:['a']}]};
 h.sync([policy]);
 const request=(actor,type)=>h.request({room:'A',actor,generation:1,epoch:1},{type,generation:1,epoch:1});
 return {h,router,request,resolve:()=>resolve(router),count:()=>count};
}
test('leaving during shared router creation cancels only that seat, not its peers',async()=>{
 const f=fixture();try{
  const a=f.request('a','JOIN'),b=f.request('b','JOIN'),rejected=assert.rejects(a,/MEDIA_REVOKED/);
  await f.request('a','LEAVE');f.resolve();await rejected;
  assert.equal((await b).publish,false);assert.equal(f.count(),1);assert.equal(f.router.closed,false);
  assert.equal((await f.request('a','JOIN')).publish,true);
 }finally{f.h.close();}
 assert.equal(f.router.closed,true);
});
test('leave fences queued join even after router is ready; later explicit join works',async()=>{
 const f=fixture();try{
  const first=f.request('a','JOIN');f.resolve();await first;
  const queued=f.request('a','JOIN'),rejected=assert.rejects(queued,/MEDIA_REVOKED/);
  await f.request('a','LEAVE');await rejected;
  assert.equal((await f.request('b','JOIN')).publish,false);assert.equal((await f.request('a','JOIN')).publish,true);
 }finally{f.h.close();}
});
function snapshot(){return {frame:{generation:3,state:{round:{self:{id:'a'}},communication:{epoch:7,canPublish:true,canSubscribe:['b']}}},lobby:{self:{id:'a'},lab:{voice:true,active:true,generation:3}},context:{connected:true,now:200,receivedAt:100}};}
test('voice projection copies only current authenticated media permissions',()=>{
 const {frame,lobby,context}=snapshot(),p=voicePolicyForFrame(frame,lobby,context);
 assert.deepEqual(p,{generation:3,epoch:7,publish:true,subscribe:['b']});p.subscribe.push('c');assert.deepEqual(frame.state.communication.canSubscribe,['b']);
});
test('voice projection fails closed for stale, hidden, disconnected or replaced client',()=>{
 const {frame,lobby,context}=snapshot();
 for(const patch of [{connected:false},{hidden:true},{disposed:true},{now:1300},{now:99},{now:NaN},{replacedGeneration:3}])assert.equal(voicePolicyForFrame(frame,lobby,{...context,...patch}),null);
 for(const lab of [{voice:false},{active:false},{generation:4}])assert.equal(voicePolicyForFrame(frame,{...lobby,lab:{...lobby.lab,...lab}},context),null);
 assert.equal(voicePolicyForFrame(frame,{...lobby,self:{id:'b'}},context),null);
});
test('voice projection refuses malformed or self-subscription permissions',()=>{
 const {frame,lobby,context}=snapshot();for(const patch of [{epoch:0},{canPublish:1},{canSubscribe:['b','b']},{canSubscribe:['a']},{canSubscribe:[null]}]){
  const f=structuredClone(frame);Object.assign(f.state.communication,patch);assert.equal(voicePolicyForFrame(f,lobby,context),null);
 }
});

test('native HTTP: media permission helper is available only in loopback lab',async()=>{
 const {createApp}=await import('../src/server.mjs'),{Rooms}=await import('../src/rooms.mjs'),{createFixtureMatch}=await import('../src/lab-fixture.mjs');
 for(const enabled of [false,true]){
  const server=createApp({rooms:new Rooms({labFactory:enabled?createFixtureMatch:null})});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
   const url='http://127.0.0.1:'+server.address().port+'/voice-policy.js';
   const response=await fetch(url);assert.equal(response.status,enabled?200:404);
   if(enabled)assert.match(await response.text(),/voicePolicyForFrame/);
   assert.equal((await fetch(url,{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);
  }finally{await new Promise(r=>server.close(r));}
 }
});

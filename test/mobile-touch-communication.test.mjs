import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchControls} from '../client3d/touch-controls.mjs';
import {communicationModel,communicationIntent} from '../client3d/communication-model.mjs';
import {VoiceClient} from '../media/voice-client.mjs';
function touchFixture(){
 let allowed=true;const events=[],captured=new Set();
 const target={clientWidth:100,setPointerCapture:id=>captured.add(id),hasPointerCapture:id=>captured.has(id),releasePointerCapture:id=>captured.delete(id)};
 const t=new TouchControls({canMove:()=>allowed,move:(x,z)=>events.push(['move',x,z]),look:(x,y)=>events.push(['look',x,y]),stop:()=>events.push(['stop']),stick:v=>events.push(['stick',v.x,v.z])});
 const e=(id,x=0,y=0)=>({pointerId:id,clientX:x,clientY:y,button:0,currentTarget:target});
 return {t,e,events,captured,allow:v=>allowed=v};
}
test('independent two-finger ownership, duplicate pointer rejected, move release preserves look',()=>{
 const f=touchFixture();assert.ok(f.t.start('move',f.e(1)));assert.ok(!f.t.start('look',f.e(1)));assert.ok(f.t.start('look',f.e(2)));
 assert.ok(!f.t.drag('move',f.e(2,15,15)));f.t.drag('move',f.e(1,39,0));assert.deepEqual(f.events.at(-1),['move',1,0]);
 f.t.drag('look',f.e(2,6,3));assert.deepEqual(f.events.at(-1),['look',6,3]);f.t.end('move',f.e(1));assert.deepEqual(f.events.at(-1),['stop']);assert.ok(f.t.active);assert.deepEqual([...f.captured],[2]);
 f.t.drag('look',f.e(2,8,3));assert.deepEqual(f.events.at(-1),['look',2,0]);f.t.end('look',f.e(2));assert.equal(f.t.active,false);
});
test('permission loss, lost capture and explicit cancel clear movement and release pointers',()=>{
 const f=touchFixture();f.t.start('move',f.e(1));f.t.start('look',f.e(2));f.allow(false);assert.ok(!f.t.drag('look',f.e(2,3,3)));assert.equal(f.t.active,false);assert.equal(f.captured.size,0);assert.deepEqual(f.events.at(-1),['stop']);
 assert.ok(!f.t.start('move',f.e(3)));f.allow(true);f.t.start('move',f.e(3));f.t.end('move',f.e(3));f.t.start('look',f.e(4));f.t.cancel();assert.equal(f.captured.size,0);
 const invalid=f.e(5);invalid.currentTarget={setPointerCapture(){throw Error('capture');}};assert.equal(f.t.start('move',invalid),false);
});
function frame(){return {generation:3,state:{round:{phase:'MEETING',self:{id:'a',alive:true,role:'SOLDIER'}},spatial:{at:0,self:{id:'a'},others:[]},communication:{epoch:7,canPublish:true,messages:[{id:1,from:'b',text:'hello'}],notes:[{target:'b',text:'private'},{target:'outside',text:'no'}]}}};}
const context={connected:true,now:100,receivedAt:0,players:[{id:'a',name:'A'},{id:'b',name:'B'}]};
test('mobile communication projects only current messages, notes and voice permissions',()=>{
 const f=frame(),m=communicationModel(f,context,{available:true,enabled:true});assert.equal(m.canText,true);assert.equal(m.voice.canMic,true);assert.deepEqual(m.players,[{id:'b',name:'B'}]);assert.deepEqual(m.notes,[{target:'b',name:'B',text:'private'}]);assert.deepEqual(m.messages,[{id:1,name:'B',text:'hello'}]);
 for(const patch of [{connected:false},{now:1200}]){const v=communicationModel(f,{...context,...patch},{available:true,enabled:true});assert.equal(v.canText,false);assert.deepEqual(v.messages,[]);assert.deepEqual(v.notes,[]);assert.equal(v.voice.canMic,false);}
});
test('communication intents fence epoch and generation, allow deletion but refuse invalid target and text',()=>{
 const f=frame(),q={generation:3,epoch:7,type:'TEXT',text:'  hello  '};assert.deepEqual(communicationIntent(f,context,q),{type:'TEXT',epoch:7,text:'hello'});
 for(const patch of [{epoch:6},{generation:2},{text:' '},{text:'x'.repeat(181)},{text:'a\nb'}])assert.equal(communicationIntent(f,context,{...q,...patch}),null);
 assert.equal(communicationIntent(f,{...context,busy:true},q),null);f.state.communication.canPublish=false;assert.equal(communicationIntent(f,context,q),null);
 assert.deepEqual(communicationIntent(f,context,{type:'NOTE',generation:3,target:'b',text:''}),{type:'NOTE',target:'b',text:''});assert.equal(communicationIntent(f,context,{type:'NOTE',generation:3,target:'a',text:'x'}),null);
});
test('pending consumer is disposed immediately when permission epoch changes before RESUME returns',async()=>{
 let release,entered;const wait=new Promise(r=>entered=r),consumer={track:{},closed:0,close(){this.closed++;}},transport={id:'recv',on(){},close(){},async consume(){return consumer;}};let disposed=0;
 const client=new VoiceClient({call:async q=>{if(q.type==='JOIN')return {generation:1,epoch:1,publish:false,producers:[{owner:'b',id:'p'}],routerRtpCapabilities:{}};if(q.type==='CREATE_TRANSPORT')return {id:'recv'};if(q.type==='CONSUME')return {id:'c',kind:'audio',producerId:'p'};if(q.type==='RESUME'){entered();return new Promise(r=>release=r);}return {};},deviceFactory:()=>({load:async()=>{},createRecvTransport:()=>transport,recvRtpCapabilities:{}}),capture:async()=>{throw Error('must not capture');},audioSink:()=>()=>{disposed++;}});
 client.update({generation:1,epoch:1,publish:false,subscribe:['b']});const pending=client.enable();await wait;
 client.update({generation:1,epoch:2,publish:false,subscribe:[]});assert.equal(disposed,1);assert.equal(consumer.closed,1);
 release({});await pending;assert.equal(disposed,1);assert.equal(consumer.closed,1);assert.equal(client.enabled,true);await client.disable();
});

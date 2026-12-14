// Optional native acceptance suite. Requires npm --prefix network install.
import test from 'node:test';
import assert from 'node:assert/strict';
import {io} from 'socket.io-client';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {createApp} from '../src/server.mjs';
import {attachSocketIO} from './runtime.mjs';
import {openLabSocket} from './client.mjs';
async function waitFor(predicate,ms=3000){
 const until=Date.now()+ms;
 while(Date.now()<until){const v=predicate();if(v)return v;await new Promise(r=>setTimeout(r,10));}
 throw Error('WAIT_TIMEOUT');
}
async function fixture(t,enabled=true){
 const rooms=new Rooms({labFactory:(r,now,options)=>createFixtureMatch(r,now,{...options,random:()=>0})});
 const server=createApp({rooms,...(enabled?{attachRealtime:attachSocketIO}:{})});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port,clients=[];
 t.after(async()=>{for(const c of clients)c.close();await new Promise(resolve=>server.close(resolve));});
 const a=rooms.create('A'),b=rooms.join(a.state.code,'B');
 for(const p of [a,b])rooms.command(p.token,{type:'READY',value:true});
 const generation=rooms.labCommand(a.token,{type:'LAB_START',generation:0}).generation;
 const open=(p,g=generation)=>{
  const frames=[],errors=[],client=openLabSocket({socketFactory:opts=>io(base,opts),token:p.token,generation:g,onFrame:f=>frames.push(f),onClose:c=>errors.push(c)});
  clients.push(client);return {client,frames,errors};
 };
 return {rooms,server,base,a,b,generation,open};
}
test('native WebSocket: authenticated private frames, input, exact HTTP retry and transport takeover',{timeout:12000},async t=>{
 const f=await fixture(t),a=f.open(f.a),b=f.open(f.b);
 await waitFor(()=>a.client.ready&&b.client.ready);
 assert.equal(a.frames[0].state.round.self.role,'IMPOSTOR');
 assert.equal(b.frames[0].state.round.self.role,'SOLDIER');
 assert.equal(a.frames[0].state.round.self.id,f.a.state.self.id);
 assert.equal(b.frames[0].state.round.self.id,f.b.state.self.id);
 assert.equal(f.rooms.state(f.a.token).lab.realtime,true);
 const input=await b.client.request('input',{generation:f.generation,seq:0,x:0,z:0,yaw:0});
 assert.equal(input.ackSeq,0);
 const task=b.frames[0].state.round.tasks[0];
 const command={type:'LAB_ACTION',generation:f.generation,seq:1,message:{type:'BEGIN_TASK',taskId:task.id}};
 const ack=await b.client.request('action',command);
 const retry=await fetch(f.base+'/api/lab/command',{method:'POST',headers:{Authorization:'Bearer '+f.b.token,'Content-Type':'application/json'},body:JSON.stringify(command)});
 assert.equal(retry.status,200);assert.equal((await retry.json()).ack.sessionId,ack.ack.sessionId);
 const replacement=f.open(f.b);await waitFor(()=>replacement.client.ready&&!b.client.ready);
 assert.equal(replacement.frames[0].state.round.activeTask.sessionId,ack.ack.sessionId);
 await waitFor(()=>b.errors.length);
 assert.equal(b.errors[0],'TRANSPORT_REPLACED');
 const controller=new AbortController();
 try{
  const response=await fetch(f.base+'/api/lab/stream',{headers:{Authorization:'Bearer '+f.b.token},signal:controller.signal});
  assert.equal(response.status,200);await waitFor(()=>!replacement.client.ready);
  assert.equal(replacement.errors[0],'TRANSPORT_REPLACED');
 }finally{controller.abort();}
 f.rooms.labCommand(f.a.token,{type:'LAB_RESET',generation:f.generation});
 await waitFor(()=>!a.client.ready);
 assert.equal(a.errors[0],'LAB_GENERATION');
});
test('native handshake rejects wrong origin, invalid generation and disabled runtime',{timeout:12000},async t=>{
 const f=await fixture(t);
 const invalid=f.open(f.a,f.generation+1);
 await waitFor(()=>invalid.errors.length);assert.ok(!invalid.client.ready);
 const socket=io(f.base,{path:'/ssng-realtime/',transports:['websocket'],autoConnect:false,reconnection:false,timeout:1500,extraHeaders:{Origin:'https://example.invalid'},auth:{token:f.a.token,generation:f.generation}});
 try{await new Promise((resolve,reject)=>{socket.once('connect',()=>reject(Error('ORIGIN_NOT_REJECTED')));socket.once('connect_error',resolve);socket.connect();});}
 finally{socket.disconnect();}
 const plain=await fixture(t,false);
 assert.equal(plain.rooms.state(plain.a.token).lab.realtime,false);
 const disabled=plain.open(plain.a);await waitFor(()=>disabled.errors.length);assert.ok(!disabled.client.ready);
});

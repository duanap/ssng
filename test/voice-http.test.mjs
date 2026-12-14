import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {createApp} from '../src/server.mjs';
test('voice HTTP is opt-in and uses authenticated actor, not caller fields', {timeout:10000},async t=>{
 const contexts=[],policies=[];let closed=false;
 const voiceHub={sync(p){policies.push(p);},async request(context,body){contexts.push(context);return {actor:context.actor,epoch:context.epoch};},close(){closed=true;}};
 const rooms=new Rooms({labFactory:(r,now)=>createFixtureMatch(r,now,{random:()=>0})}),server=createApp({rooms,voiceHub});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const post=(path,body,token,extra={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(body)});
 const a=await(await post('/api/create',{name:'A'})).json(),b=await(await post('/api/join',{name:'B',code:a.state.code})).json();
 for(const p of [a,b])await post('/api/command',{type:'READY',value:true},p.token);
 const s=await(await post('/api/lab/command',{type:'LAB_START',generation:0},a.token)).json();
 assert.equal((await post('/api/lab/voice',{type:'JOIN'},null)).status,401);
 assert.equal((await post('/api/lab/voice',{type:'JOIN'},a.token,{'X-Forwarded-For':'192.0.2.1'})).status,404);
 const r=await(await post('/api/lab/voice',{type:'JOIN',actor:b.state.self.id,generation:s.generation,epoch:s.state.communication.epoch},a.token)).json();
 assert.equal(r.actor,a.state.self.id);assert.equal(contexts.length,1);assert.equal(contexts[0].room,a.state.code);
 await post('/api/lab/command',{type:'LAB_RESET',generation:s.generation},a.token);
 assert.deepEqual(policies.at(-1),[]);
});
test('normal startup and lab without media hide voice endpoint',async t=>{
 for(const rooms of [new Rooms(),new Rooms({labFactory:createFixtureMatch})]){
  const server=createApp({rooms});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/api/lab/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,404);}
  finally{await new Promise(r=>server.close(r));}
 }
});

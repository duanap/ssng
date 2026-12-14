import test from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../src/rooms.mjs';
import {TaskBook} from '../src/tasks.mjs';
import {Round} from '../src/round.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';

function setup(){
 let now=0;const matches=[];
 const rooms=new Rooms({now:()=>now,offlineMs:100,hostTransferMs:200,graceMs:1000,idleMs:1500,labFactory:roster=>{
  const m={syncs:0,tick(){},setConnected(){this.syncs++;},view(id){return {round:{self:{id}},spatial:{self:{id,ackSeq:0}}};},command(){return {ack:null};}};
  matches.push(m);return m;
 }});
 function make(){const a=rooms.create('A'),b=rooms.join(a.state.code,'B');for(const p of [a,b])rooms.command(p.token,{type:'READY',value:true});rooms.labCommand(a.token,{type:'LAB_START',generation:0});return {a,b,m:matches.at(-1)};}
 return {rooms,make,advance:ms=>now+=ms};
}
test('authenticated state reads synchronize only their own room; periodic sweep still visits all',()=>{
 const f=setup(),all=Array.from({length:30},()=>f.make());
 for(const x of all)x.m.syncs=0;
 for(let i=0;i<100;i++)f.rooms.state(all[0].a.token);
 assert.equal(all[0].m.syncs,100);assert.equal(all.slice(1).reduce((n,x)=>n+x.m.syncs,0),0);
 f.rooms.sweep();assert.ok(all.slice(1).every(x=>x.m.syncs===1));
});
test('targeted authentication preserves exact expiry, host transfer and global cleanup',()=>{
 const f=setup(),a=f.make(),b=f.make();
 f.advance(100);assert.equal(f.rooms.state(a.b.token).players[0].connected,false);
 f.advance(100);assert.equal(f.rooms.state(a.b.token).host,a.b.state.self.id);
 f.advance(800);assert.throws(()=>f.rooms.state(a.a.token),e=>e.code==='SESSION_EXPIRED');
 assert.equal(f.rooms.state(a.b.token).lab.lastEnd.reason,'PLAYER_EXPIRED');
 assert.equal(f.rooms.metrics().rooms,2);f.rooms.sweep();assert.equal(f.rooms.metrics().rooms,1);
 assert.throws(()=>f.rooms.state(b.a.token),e=>e.code==='SESSION_EXPIRED');
});
test('indexed task progress counts once across retries, cancels and non-counted tasks',()=>{
 const def={create:()=>({}),view:()=>({}),step:d=>({data:d,done:true})};
 const b=new TaskBook({tasks:[{id:'a',owner:'p',type:'T',counted:true},{id:'b',owner:'p',type:'T',counted:false},{id:'c',owner:'q',type:'T',counted:true}],definitions:new Map([['T',def]]),eligible:()=>true,ttlMs:1000});
 const p=b.progress();p.total=99;assert.deepEqual(b.progress(),{completed:0,total:2});assert.deepEqual(b.list('unknown'),[]);
 let s=b.begin('p','a',0);b.cancel('p');s=b.begin('p','a',0);
 const ack=b.step('p',s.sessionId,1,{type:'OK'},1);assert.deepEqual(b.step('p',s.sessionId,1,{type:'OK'},2),ack);
 const list=b.list('p');list[0].completed=false;assert.equal(b.list('p')[0].completed,true);assert.deepEqual(b.progress(),{completed:1,total:2});
 s=b.begin('p','b',3);b.step('p',s.sessionId,1,{type:'OK'},4);assert.deepEqual(b.progress(),{completed:1,total:2});
 s=b.begin('q','c',5);b.step('q',s.sessionId,1,{type:'OK'},6);assert.deepEqual(b.progress(),{completed:2,total:2});b.cancelAll();assert.deepEqual(b.progress(),{completed:2,total:2});
});
test('lightweight presence has no task/role/ballot data and does not render task challenge',()=>{
 let views=0;
 const def={create:()=>({}),view:()=>{views++;return {};},step:d=>({data:d,done:true})};
 const r=new Round({players:[{id:'a',role:'SOLDIER'},{id:'b',role:'IMPOSTOR'}],policy:{actionMs:10000,initialCooldownMs:0,eliminateCooldownMs:1000,taskTtlMs:1000,canEliminate:()=>true,canMeet:()=>true,canTask:()=>true,speakerOrder:ids=>ids,resolveOutcome:c=>c[0],clearBodiesOnMeeting:true,revealExile:false,timeoutWinner:'IMPOSTOR',meeting:{speechMs:100,voteMs:100,allowSelf:false,allowChange:false,earlyClose:true,resolve:()=>null}},tasks:[{id:'t',owner:'a',type:'T',counted:true}],definitions:new Map([['T',def]]),now:0});
 r.beginTask('a','t',0);const before=views;
 for(let i=0;i<100;i++)assert.deepEqual(r.presence(),{phase:'ACTION',speaker:null,players:[{id:'a',alive:true},{id:'b',alive:true}]});
 assert.equal(views,before);r.meet('a',{kind:'HALL'},1);assert.equal(r.presence().speaker,'a');r.tick(101);assert.equal(r.presence().speaker,'b');r.tick(201);assert.equal(r.presence().speaker,null);
 r.tick(301);r.eliminate('b','a',302);assert.equal(r.presence().phase,'ENDED');assert.equal(r.presence().players[0].alive,false);
});
test('idempotent connection synchronization preserves epoch and actual changes revoke it',()=>{
 const roster=[{id:'a',preference:'ANY'},{id:'b',preference:'ANY'},{id:'c',preference:'ANY'}];
 const m=createFixtureMatch(roster,0,{random:()=>0,suite:'FULL'});
 const epoch=m.mediaPolicy().epoch;
 for(let i=0;i<100;i++)m.setConnected(['c','a','b']);
 assert.equal(m.mediaPolicy().epoch,epoch);
 m.setConnected(['a','c']);assert.ok(m.mediaPolicy().epoch>epoch);
 const off=m.mediaPolicy().epoch;m.setConnected(['c','a']);assert.equal(m.mediaPolicy().epoch,off);
 m.setConnected(['a','b','c']);assert.ok(m.mediaPolicy().epoch>off);
});

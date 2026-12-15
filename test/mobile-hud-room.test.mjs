import test from 'node:test';
import {Rooms} from '../src/rooms.mjs';
import {createFixtureMatch} from '../src/lab-fixture.mjs';
import {mobileHud,resolveHudIntent,sceneFrame} from '../client3d/game-model.mjs';
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function fixture(n=4,suite="EXTENDED"){
 let now=0;const rooms=new Rooms({now:()=>now,offlineMs:60000,graceMs:90000,labFactory:(r,t,options)=>createFixtureMatch(r,t,{...options,random:()=>0})});
 const a=rooms.create("Host"),all=[a,...Array.from({length:n-1},(_,i)=>rooms.join(a.state.code,"P"+i))];
 for(const p of all)rooms.command(p.token,{type:"READY",value:true});
 const start=rooms.labCommand(a.token,{type:"LAB_START",generation:0,suite}),generation=start.generation;
 const state=p=>rooms.labState(p.token);
 const context=()=>({connected:true,now,receivedAt:now,busy:false,players:rooms.state(a.token).players});
 return {rooms,a,all,generation,state,context,advance:ms=>{now+=ms;rooms.tickLabs();},hud:p=>mobileHud(state(p),context()),intent:(p,q)=>{
  const frame=state(p),message=resolveHudIntent(frame,context(),{generation,...q});
  if(!message)return null;
  return rooms.labCommand(p.token,{type:"LAB_ACTION",generation,seq:frame.lastSequence+1,message});
 }};
}
test("HUD task action reaches authoritative completion and old challenge cannot replay",()=>{const f=fixture(2,"QUICK"),p=f.all[1],t=f.hud(p).tasks[0];ok(f.hud(p).canMove);const opened=f.intent(p,{id:"task:"+t.id});ok(opened);ok(!f.hud(p).canMove);const original=f.hud(p).task.session;let q=original;
 for(let i=0;i<3;i++){f.advance(100);const action={type:"CONNECT",left:i,right:q.challenge.right.indexOf(q.challenge.left[i])},r=f.intent(p,{sessionId:q.sessionId,seq:q.seq,action});ok(r);q=r.ack;}
 eq(f.hud(p).phase,"ENDED");eq(f.hud(p).progress,{completed:1,total:1});eq(f.intent(p,{sessionId:original.sessionId,seq:original.seq,action:{type:"CONNECT",left:0,right:2}}),null);ok(!f.hud(p).canMove);});
test("HUD meeting transitions reject old action and route current votes",()=>{const f=fixture(),[g,spy,a,b]=f.all;ok(f.intent(a,{id:"meet"}));eq(f.hud(a).phase,"MEETING");eq(f.intent(a,{id:"monitor"}),null);f.advance(12000);const id=f.hud(a).commands.find(c=>c.message.type==="VOTE"&&c.message.target===g.state.self.id).id;for(const p of [spy,a,b])ok(f.intent(p,{id}));const skip=f.hud(g).commands.find(c=>c.message.type==="VOTE"&&c.message.target===null).id;ok(f.intent(g,{id:skip}));eq(f.hud(spy).promoted,true);eq(f.hud(a).phase,"ACTION");eq(f.intent(a,{id}),null);});
test("HUD extended passage and monitoring retain per-seat privacy and cannot mount fixture scene",()=>{const f=fixture(),[g,spy,a]=f.all;const before=f.hud(a);ok(before.commands.some(c=>c.id==="monitor"));eq(f.intent(a,{id:"monitor"}).ack,[{id:"fixture-west",count:4},{id:"fixture-east",count:0}]);ok(f.intent(g,{id:"entry:fixture-A"}));eq(f.hud(g).inside,true);ok(!f.hud(g).canMove);eq(f.hud(g).commands,[]);ok(!f.state(a).state.spatial.others.some(x=>x.id===g.state.self.id));eq(f.hud(spy).commands.filter(c=>c.id.startsWith("entry:")),[]);f.advance(500);ok(f.intent(g,{id:"exit:fixture-B"}));eq(f.hud(g).inside,false);const v=f.state(a),scene={capability:"REVIEWED_SCENE",review:{renderAllowed:true,mapId:"anything",manifestSha256:"a".repeat(64),assetSha256:"b".repeat(64)}};eq(sceneFrame(v,v.state.spatial,f.context(),scene).sample,null);});
test("HUD interaction range differs from visibility without exposing target roles",()=>{
 const f=fixture(10,"QUICK"),[g,peer,victim,reporter]=f.all,far=f.all[9];
 const id=p=>p.state.self.id,has=(p,type,target)=>f.hud(p).commands.some(c=>c.id===type+':'+id(target));
 const before=f.state(g);
 ok(before.state.spatial.others.some(p=>p.id===id(far)),"far player remains visible");
 ok(has(g,'eliminate',peer),"nearby hidden-role peer must not be filtered by role");
 ok(has(g,'eliminate',victim),"nearby player can be targeted");
 ok(!has(g,'eliminate',far),"far visible player must not have an elimination button");
 eq(f.intent(g,{id:'eliminate:'+id(far)}),null);
 ok(f.intent(g,{id:'eliminate:'+id(victim)}));
 ok(!f.hud(g).commands.some(c=>c.id.startsWith('eliminate:')),"cooldown removes elimination buttons");
 ok(f.state(far).state.bodies.some(p=>p.id===id(victim)),"far body remains visible");
 ok(!has(far,'report',victim),"far visible body must not have a report button");
 eq(f.intent(far,{id:'report:'+id(victim)}),null);
 ok(has(reporter,'report',victim));ok(f.intent(reporter,{id:'report:'+id(victim)}));
 eq(f.hud(far).phase,'MEETING');
});

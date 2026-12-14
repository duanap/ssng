import test from 'node:test';
import assert from 'node:assert/strict';
import {LabPageFence,matchesLabFrame,freshLabFrame,currentVote} from '../public/lab-lifecycle.js';
const lobby={self:{id:'a'},lab:{active:true,generation:3}};
const frame=()=>({generation:3,state:{round:{phase:'MEETING',self:{id:'a',alive:true},meeting:{phase:'VOTE',deadline:2000,voters:['a','b'],voted:false}},spatial:{self:{id:'a'}}}});
const context={connected:true,now:100,receivedAt:0};
test('lifecycle invalidation makes previous async requests obsolete',()=>{
 const f=new LabPageFence(),old=f.ticket();assert.ok(f.current(old));f.invalidate();assert.ok(!f.current(old));assert.ok(f.current(f.ticket()));
 assert.ok(!f.current(f.ticket(),{hidden:true}));assert.ok(!f.current(f.ticket(),{disposed:true}));
});
test('transport replacement remains terminal even after further invalidations',()=>{
 const f=new LabPageFence();f.replace();assert.ok(f.replaced);f.invalidate();assert.ok(!f.current(f.ticket()));f.replace();assert.ok(!f.current(f.ticket()));
});
test('snapshot identity and generation must both match the active lobby',()=>{
 assert.ok(matchesLabFrame(frame(),lobby));assert.ok(!matchesLabFrame(frame(),{...lobby,lab:{active:false,generation:3}}));
 assert.ok(!matchesLabFrame({...frame(),generation:4},lobby));const a=frame();a.state.round.self.id='b';assert.ok(!matchesLabFrame(a,lobby));const b=frame();b.state.spatial.self.id='b';assert.ok(!matchesLabFrame(b,lobby));assert.ok(!matchesLabFrame(null,lobby));
});
test('freshness rejects stale, disconnected, hidden, replaced, and backwards time',()=>{
 assert.ok(freshLabFrame(frame(),lobby,context));for(const p of [{connected:false},{hidden:true},{disposed:true},{replaced:true},{now:1200},{now:-1},{now:NaN},{receivedAt:undefined}])assert.ok(!freshLabFrame(frame(),lobby,{...context,...p}));
 assert.ok(freshLabFrame(frame(),lobby,{...context,now:1199}));
});
test('vote callback is bound to one generation and meeting deadline',()=>{
 const v={generation:3,deadline:2000,target:'b'};assert.ok(currentVote(frame(),v));assert.ok(currentVote(frame(),{...v,target:null}));
 for(const p of [{generation:4},{deadline:4000},{target:'a'},{target:'x'},{target:undefined}])assert.ok(!currentVote(frame(),{...v,...p}));
});
test('vote callback rejects dead, voted, non-voter and non-voting states',()=>{
 const v={generation:3,deadline:2000,target:'b'};for(const update of [f=>f.state.round.self.alive=false,f=>f.state.round.meeting.voted=true,f=>f.state.round.meeting.voters=['b'],f=>f.state.round.meeting.phase='SPEECH',f=>f.state.round.phase='ACTION']){const f=frame();update(f);assert.ok(!currentVote(f,v));}
});

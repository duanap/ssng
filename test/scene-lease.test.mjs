import test from 'node:test';
import assert from 'node:assert/strict';
import {SceneLease} from '../client3d/scene-lease.mjs';
import {mobileHud,sceneBindingMatches} from '../client3d/game-model.mjs';

const review={kind:'TRUSTED_SCENE_REVIEW',reviewId:'test',renderAllowed:true,productionAllowed:false,mapId:'map',manifestSha256:'a'.repeat(64),assetSha256:'b'.repeat(64),actorManifestSha256:'c'.repeat(64),actorSha256:'d'.repeat(64)};
function frame(generation=1,id='a'){
 const binding={kind:'REVIEWED_SCENE',generation,...Object.fromEntries(['mapId','manifestSha256','assetSha256','actorManifestSha256','actorSha256'].map(k=>[k,review[k]]))};
 return {generation,state:{round:{phase:'ACTION',self:{id,role:'SOLDIER',alive:true},tasks:[]},spatial:{at:0,self:{id},others:[]},sceneBinding:binding}};
}
const context={connected:true,now:100,receivedAt:0,players:[]};
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};}
function fixture(){
 let current={frame:frame(),context},loads=[],prepares=[],states=[],disposed=0;
 const lease=new SceneLease({read:()=>current,review,load:({signal})=>{const d=deferred();loads.push({...d,signal});return d.promise;},prepare:()=>{const d=deferred();prepares.push(d);return d.promise;},onChange:x=>states.push(x)});
 const scene=(patch={})=>({capability:'REVIEWED_SCENE',review:{...review,...patch},actorFactory(){},dispose(){disposed++;}});
 return {lease,loads,prepares,states,scene,disposed:()=>disposed,set:(f,c=context)=>current={frame:f,context:c}};
}
test('no provider call for fixture, incomplete bundle, wrong seat or stale frame',()=>{
 const f=fixture();for(const bad of [null,{...frame(),state:{...frame().state,sceneBinding:undefined}},{...frame(),state:{...frame().state,spatial:{self:{id:'wrong'}}}}]){
  f.set(bad);f.lease.refresh();
 }
 const partial=frame();delete partial.state.sceneBinding.actorSha256;f.set(partial);f.lease.refresh();
 f.set(frame(),{...context,connected:false});f.lease.refresh();assert.equal(f.loads.length,0);f.lease.close();
 assert.throws(()=>new SceneLease({read:()=>{},load:()=>{},prepare:()=>{},review:{...review,productionAllowed:true}}),/SCENE_SOURCE_REVIEW_REQUIRED/);
});
test('one load per current binding; generation change disposes late actor preparation',async()=>{
 const f=fixture();f.lease.refresh();f.lease.refresh();assert.equal(f.loads.length,1);
 f.loads[0].resolve({});await flush();assert.equal(f.prepares.length,1);
 f.set(frame(2));f.lease.refresh();assert.equal(f.loads[0].signal.aborted,true);assert.equal(f.loads.length,2);
 f.prepares[0].resolve(f.scene());await flush();assert.equal(f.disposed(),1);
 f.loads[1].resolve({});await flush();f.prepares[1].resolve(f.scene());await flush();
 assert.equal(f.states.at(-1).state,'READY');f.lease.close();assert.equal(f.disposed(),2);
});
test('disconnect during load prevents parsing; seat replacement invalidates ready scene',async()=>{
 const f=fixture();f.lease.refresh();f.set(frame(),{...context,now:1200});f.loads[0].resolve({});await flush();assert.equal(f.prepares.length,0);assert.equal(f.states.at(-1).state,'UNAVAILABLE');
 f.set(frame());f.lease.refresh();f.loads[1].resolve({});await flush();f.prepares[0].resolve(f.scene());await flush();assert.equal(f.states.at(-1).state,'READY');
 f.set(frame(1,'b'));f.lease.refresh();assert.equal(f.disposed(),1);assert.equal(f.states.at(-1).state,'LOADING');f.lease.close();
});
test('bad prepared review fails closed, retry explicit, closing fences late completion',async()=>{
 const f=fixture();f.lease.refresh();f.loads[0].resolve({});await flush();f.prepares[0].resolve(f.scene({actorSha256:'e'.repeat(64)}));await flush();assert.equal(f.states.at(-1).state,'ERROR');assert.equal(f.disposed(),1);
 f.lease.refresh();assert.equal(f.loads.length,1);f.lease.retry();assert.equal(f.loads.length,2);
 f.loads[1].resolve({});await flush();f.lease.close();f.prepares[1].resolve(f.scene());await flush();assert.equal(f.disposed(),2);
});
test('bundle binding cannot be downgraded to map-only and stale HUD hides private data',()=>{
 const v=frame(),mapOnly={capability:'REVIEWED_SCENE',review:{...review}};delete mapOnly.review.actorManifestSha256;delete mapOnly.review.actorSha256;
 assert.equal(sceneBindingMatches(v,mapOnly),false);
 Object.assign(v.state.round,{tasks:[{id:'secret',type:'WIRE'}],inspection:{results:[{id:'b',result:'IMPOSTOR'}]},outcome:{winner:'SOLDIER'}});
 const hud=mobileHud(v,{...context,connected:false});
 assert.equal(hud.phase,'WAITING');assert.equal(hud.role,'未知');assert.deepEqual(hud.tasks,[]);assert.deepEqual(hud.inspection,[]);assert.equal(hud.outcome,null);assert.deepEqual(hud.commands,[]);
});

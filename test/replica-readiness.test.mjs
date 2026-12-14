import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {replicaReadiness} from '../src/replica-readiness.mjs';
import {taskName,activeChallenge,meterConfirmationDue} from '../public/task-controls.js';
const reference=JSON.parse(readFileSync(new URL('../docs/data/map.reference.v0.2.json',import.meta.url),'utf8'));
test('readiness reports actual seven engineering adapters and two missing original task adapters',()=>{
 const r=replicaReadiness(reference);
 assert.equal(r.map.roomCount,8);assert.equal(r.map.observedRoutes,7);assert.equal(r.map.geometryReady,false);
 assert.equal(r.tasks.total,9);assert.equal(r.tasks.engineeringAdapters,7);assert.equal(r.tasks.originalVerified,0);
 assert.deepEqual(r.tasks.missingAdapters,['MEDICINE','LAB_RESTART']);assert.equal(r.productionAllowed,false);assert.equal(r.renderAuthorized,false);
 assert.ok(r.map.rooms.every(x=>x.measurementRequired&&!Object.hasOwn(x,'position')));
});
test('named but unsupported tasks cannot open a client challenge or pretend to be implemented',()=>{
 for(const [type,label] of [['MEDICINE','配置药品'],['LAB_RESTART','重启实验']]){
  assert.equal(taskName(type),label);
  assert.equal(activeChallenge({phase:'ACTION',self:{alive:true},tasks:[{id:'x',type}],activeTask:{taskId:'x',sessionId:'s',seq:0}}),null);
 }
 assert.equal(taskName('__proto__'),'未知任务');
});
function round(patch={}){
 return {phase:'ACTION',self:{alive:true},activeDefuse:{taskId:'x',sessionId:'s',seq:1,expires:5000,done:false,challenge:{value:.6,at:0,decayPerMs:.0001,dwell:0,dwellMs:1000,slot:2,...patch}}};
}
test('meter confirmation does not consume sequences before uninterrupted dwell is due',()=>{
 const r=round();
 for(const at of [0,100,250,500,999])assert.equal(meterConfirmationDue(r,at),null);
 assert.deepEqual(meterConfirmationDue(r,1000),{type:'STEP_DEFUSE',sessionId:'s',seq:2,action:{type:'UPDATE'}});
 assert.equal(meterConfirmationDue(r,5000),null);
 assert.equal(meterConfirmationDue({...r,phase:'MEETING'},1000),null);
 assert.equal(meterConfirmationDue({...r,self:{alive:false}},1000),null);
});
test('meter estimate handles delayed crossing and cannot forge accumulated dwell',()=>{
 assert.equal(meterConfirmationDue(round({value:.9,decayPerMs:.001,dwell:9999,dwellMs:200}),200),null);
 assert.ok(meterConfirmationDue(round({value:.9,decayPerMs:.001,dwell:0,dwellMs:200}),500));
 assert.equal(meterConfirmationDue(round({value:.51,decayPerMs:.001,dwellMs:20}),1000),null);
 assert.equal(meterConfirmationDue(round({decayPerMs:0}),1000),null);
 assert.equal(meterConfirmationDue(round(),NaN),null);
});

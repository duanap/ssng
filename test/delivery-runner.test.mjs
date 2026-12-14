import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deliveryPlan,dependencyProblems,verifyDelivery} from '../tools/verify-delivery.mjs';

test('delivery plan is local only and continues every independent step after failure',()=>{
 const ids=[],report=verifyDelivery({inspect:()=>[],run:step=>{ids.push(step.id);return {ok:step.id!=='root-check',status:step.id==='root-check'?1:0};}});
 assert.deepEqual(ids,deliveryPlan().map(s=>s.id));assert.equal(report.failed,1);assert.equal(report.passed,6);assert.equal(report.exitCode,1);assert.equal(report.productionAllowed,false);
 assert.ok(deliveryPlan().every(s=>!s.args.includes('install')&&!s.args.includes('deploy')));
});
test('missing dependencies block only their own steps, and browser smoke is opt-in',()=>{
 const called=[],report=verifyDelivery({inspect:(_,pkg)=>pkg==='network'?['missing socket.io']:[],run:s=>{called.push(s.id);return {ok:true,status:0};}});
 assert.equal(report.blocked,2);assert.equal(report.exitCode,2);assert.equal(report.failed,0);assert.ok(called.includes('rapier-native'));assert.ok(!called.includes('socket-native'));assert.ok(!called.includes('browser-lobby'));
 assert.equal(deliveryPlan({browser:true}).at(-1).id,'browser-hud');
});
test('exception in a step does not stop later checks or approve production',()=>{
 const report=verifyDelivery({browser:true,inspect:()=>[],run:s=>{if(s.id==='voice-build')throw Error('build fault');return {ok:true};}});
 assert.equal(report.failed,1);assert.equal(report.steps.at(-1).state,'PASS');assert.equal(report.productionAllowed,false);assert.ok(report.notCovered.includes('actual WebRTC audio and device acceptance'));
});
test('dependency preflight checks actual pinned metadata, not just a node_modules directory',t=>{
 const root=mkdtempSync(join(tmpdir(),'ssng-delivery-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'network');mkdirSync(join(dir,'node_modules','socket.io'),{recursive:true});
 writeFileSync(join(dir,'package.json'),JSON.stringify({dependencies:{'socket.io':'4.8.4','socket.io-client':'4.8.4'}}));
 writeFileSync(join(dir,'node_modules','socket.io','package.json'),JSON.stringify({version:'4.8.3'}));
 assert.deepEqual(dependencyProblems(root,'network'),['socket.io: installed 4.8.3, expected 4.8.4','socket.io-client: missing']);
 mkdirSync(join(dir,'node_modules','socket.io-client'),{recursive:true});writeFileSync(join(dir,'node_modules','socket.io-client','package.json'),JSON.stringify({version:'4.8.4'}));
 writeFileSync(join(dir,'node_modules','socket.io','package.json'),JSON.stringify({version:'4.8.4'}));assert.deepEqual(dependencyProblems(root,'network'),[]);
});

test('browser HUD requires its own successful build; other independent checks continue',()=>{
 const called=[],report=verifyDelivery({browser:true,inspect:()=>[],run:s=>{called.push(s.id);return {ok:s.id!=='hud-build',status:s.id==='hud-build'?1:0};}});
 assert.equal(report.failed,1);assert.equal(report.blocked,1);assert.equal(report.exitCode,1);
 assert.ok(called.includes('browser-lobby'));assert.ok(!called.includes('browser-hud'));
 assert.deepEqual(report.steps.at(-1),{id:'browser-hud',state:'BLOCKED',reason:'Prerequisite not passed: hud-build'});
 assert.equal(report.productionAllowed,false);
});

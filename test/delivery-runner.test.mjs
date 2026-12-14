import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {deliveryPlan,dependencyProblems,verifyDelivery,checkoutEvidence} from '../tools/verify-delivery.mjs';

test('delivery plan is local only and continues every independent step after failure',()=>{
 const ids=[],report=verifyDelivery({inspect:()=>[],run:step=>{ids.push(step.id);return {ok:step.id!=='root-check',status:step.id==='root-check'?1:0};}});
 assert.deepEqual(ids,deliveryPlan().map(s=>s.id));assert.equal(report.failed,1);assert.equal(report.passed,8);assert.equal(report.exitCode,1);assert.equal(report.productionAllowed,false);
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
 const manifest={name:'network-fixture',version:'1.0.0',dependencies:{'socket.io':'4.8.4','socket.io-client':'4.8.4'}};
 writeFileSync(join(dir,'package.json'),JSON.stringify(manifest));
 writeFileSync(join(dir,'node_modules','socket.io','package.json'),JSON.stringify({version:'4.8.3'}));
 assert.deepEqual(dependencyProblems(root,'network'),['package-lock.json missing or unreadable','socket.io: installed 4.8.3, expected 4.8.4','socket.io-client: missing']);
 const integrity='sha512-'+Buffer.from('verified-test-integrity').toString('base64');
 const resolved=name=>'https://registry.npmjs.org/'+name+'/-/'+name.split('/').at(-1)+'-4.8.4.tgz';
 const lock={name:manifest.name,version:manifest.version,lockfileVersion:3,requires:true,packages:{'':{name:manifest.name,version:manifest.version,dependencies:manifest.dependencies},'node_modules/socket.io':{version:'4.8.4',resolved:resolved('socket.io'),integrity},'node_modules/socket.io-client':{version:'4.8.4',resolved:resolved('socket.io-client'),integrity}}};
 writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'network'),['node_modules/socket.io: installed 4.8.3, expected 4.8.4','node_modules/socket.io-client: installed package missing']);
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

const cleanSource={version:'0.32.0-dev',commit:'a'.repeat(40),clean:true};
const pass=()=>({ok:true,status:0});
test('all selected checks are attributable only to a clean unchanged commit; manual gates remain',()=>{
 const r=verifyDelivery({inspect:()=>[],run:pass,provenance:()=>cleanSource});
 assert.equal(r.exitCode,0);assert.equal(r.selectedChecksComplete,true);assert.equal(r.source.attributable,true);
 assert.equal(r.productionAllowed,false);assert.ok(r.notCovered.includes('browser-hud'));assert.ok(r.notCovered.includes('original map/task/asset evidence'));
 assert.ok(r.steps.some(s=>s.id==='replica-readiness'));
});
test('dirty, unavailable and changed commit or version prevent complete acceptance',()=>{
 for(const after of [{...cleanSource,clean:false},{...cleanSource,commit:'b'.repeat(40)},{...cleanSource,version:'0.33.0-dev'},null]){
  let n=0;const r=verifyDelivery({inspect:()=>[],run:pass,provenance:()=>n++?after:cleanSource});
  assert.equal(r.failed,0);assert.equal(r.blocked,0);assert.equal(r.exitCode,2);assert.equal(r.selectedChecksComplete,false);
  assert.equal(r.source.attributable,false);assert.ok(r.notCovered.includes('clean unchanged checkout'));
 }
});
test('failed and blocked browser steps remain explicitly unverified, along with other failures',()=>{
 const r=verifyDelivery({browser:true,inspect:()=>[],provenance:()=>cleanSource,run:s=>({ok:!['hud-build','browser-lobby'].includes(s.id),status:['hud-build','browser-lobby'].includes(s.id)?1:0})});
 assert.equal(r.exitCode,1);assert.equal(r.selectedChecksComplete,false);
 for(const id of ['hud-build','browser-lobby','browser-hud'])assert.ok(r.notCovered.includes(id));
 assert.equal(r.productionAllowed,false);
});
function gitFixture(t,scripts={}){
 const root=mkdtempSync(join(tmpdir(),'ssng-evidence-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>{
  const r=spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:10000});
  assert.equal(r.status,0,r.error?.message??r.stderr);return r.stdout.trim();
 };
 git('init','-q');
 const manifest={name:'ssng-fixture',version:'0.37.0-dev',scripts};
 writeFileSync(join(root,'package.json'),JSON.stringify(manifest));
 writeFileSync(join(root,'package-lock.json'),JSON.stringify({name:manifest.name,version:manifest.version,lockfileVersion:3,requires:true,packages:{'':{name:manifest.name,version:manifest.version}}}));
 git('add','package.json','package-lock.json');git('-c','user.name=SSNG test','-c','user.email=ssng-test@example.invalid','-c','commit.gpgsign=false','commit','-qm','fixture');
 return {root,git};
}
test('actual git provenance rejects dirty files, untracked files and nested directories',t=>{
 const f=gitFixture(t);const baseline=checkoutEvidence(f.root);assert.equal(baseline.clean,true);assert.equal(baseline.commit,f.git('rev-parse','HEAD'));assert.equal(baseline.version,'0.37.0-dev');
 writeFileSync(join(f.root,'new.txt'),'untracked');assert.equal(checkoutEvidence(f.root).clean,false);rmSync(join(f.root,'new.txt'));
 writeFileSync(join(f.root,'package.json'),'{"version":"changed"}');assert.equal(checkoutEvidence(f.root).clean,false);
 const sub=join(f.root,'nested');mkdirSync(sub);writeFileSync(join(sub,'package.json'),'{"version":"nested"}');assert.equal(checkoutEvidence(sub).commit,null);
});
test('native subprocess runner records actual success, nonzero exit and missing optional dependency',t=>{
 const f=gitFixture(t,{check:'node -e "process.exit(0)"','replica:readiness':'node -e "process.exit(7)"'});
 const r=verifyDelivery({root:f.root,inspect:(_,pkg)=>pkg==='.'?[]:['fixture optional dependencies unavailable']});
 assert.equal(r.source.attributable,true);assert.equal(r.steps[0].state,'PASS');assert.equal(r.steps[1].state,'PASS');
 assert.deepEqual(r.steps[2],{id:'replica-readiness',state:'FAIL',reason:'exit 7'});
 assert.equal(r.failed,1);assert.equal(r.blocked,6);assert.equal(r.exitCode,1);assert.equal(r.selectedChecksComplete,false);
});

test('lockfile declarations and direct package records must match pinned manifests',t=>{
 const root=mkdtempSync(join(tmpdir(),'ssng-lock-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'client3d');mkdirSync(dir);
 const manifest={name:'client-fixture',version:'1.0.0',dependencies:{three:'0.187.0'},devDependencies:{esbuild:'0.28.2'}};
 writeFileSync(join(dir,'package.json'),JSON.stringify(manifest));
 assert.deepEqual(dependencyProblems(root,'client3d'),['package-lock.json missing or unreadable','three: missing','esbuild: missing']);
 const integrity='sha512-'+Buffer.from('verified-test-integrity').toString('base64');
 const resolved=name=>'https://registry.npmjs.org/'+name+'/-/'+name+'-0.1.0.tgz';
 const lock={name:manifest.name,version:manifest.version,lockfileVersion:3,requires:true,packages:{'':{name:manifest.name,version:manifest.version,dependencies:manifest.dependencies,devDependencies:manifest.devDependencies},'node_modules/three':{version:'0.187.0',resolved:resolved('three'),integrity},'node_modules/esbuild':{version:'0.28.2',resolved:resolved('esbuild'),integrity}}};
 writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 mkdirSync(join(dir,'node_modules','three'),{recursive:true});mkdirSync(join(dir,'node_modules','esbuild'),{recursive:true});
 writeFileSync(join(dir,'node_modules','three','package.json'),JSON.stringify({version:'0.187.0'}));writeFileSync(join(dir,'node_modules','esbuild','package.json'),JSON.stringify({version:'0.28.2'}));
 assert.deepEqual(dependencyProblems(root,'client3d'),[]);
 lock.name='other-package';writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'client3d'),['package-lock root identity mismatch']);
 lock.name=manifest.name;lock.packages['node_modules/three'].version='0.186.0';writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'client3d'),['three: package-lock package version missing or mismatched','node_modules/three: installed 0.187.0, expected 0.186.0']);
 lock.packages['node_modules/three'].version='0.187.0';
 lock.packages['node_modules/esbuild'].integrity='';writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'client3d'),['node_modules/esbuild: package integrity missing or invalid']);
});

test('root lockfile is mandatory even for a package with no third-party dependencies',t=>{
 const root=mkdtempSync(join(tmpdir(),'ssng-root-lock-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 writeFileSync(join(root,'package.json'),JSON.stringify({name:'root-fixture',version:'1.0.0'}));
 assert.deepEqual(dependencyProblems(root,'.'),['package-lock.json missing or unreadable']);
 writeFileSync(join(root,'package-lock.json'),JSON.stringify({name:'root-fixture',version:'1.0.0',lockfileVersion:3,requires:true,packages:{'':{name:'root-fixture',version:'1.0.0'}}}));
 assert.deepEqual(dependencyProblems(root,'.'),[]);
});
test('every transitive lock entry must include a version, HTTPS resolution and integrity',t=>{
 const root=mkdtempSync(join(tmpdir(),'ssng-transitive-lock-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'network');mkdirSync(dir);
 const manifest={name:'network-fixture',version:'1.0.0',dependencies:{'socket.io':'4.8.4'}};
 writeFileSync(join(dir,'package.json'),JSON.stringify(manifest));
 const integrity='sha512-'+Buffer.from('verified-test-integrity').toString('base64');
 const rootPackage={name:manifest.name,version:manifest.version,dependencies:manifest.dependencies};
 const direct={version:'4.8.4',resolved:'https://registry.npmjs.org/socket.io/-/socket.io-4.8.4.tgz',integrity};
 const transitive={version:'1.2.3',resolved:'https://registry.npmjs.org/transitive/-/transitive-1.2.3.tgz',integrity};
 const lock={name:manifest.name,version:manifest.version,lockfileVersion:3,requires:true,packages:{'':rootPackage,'node_modules/socket.io':direct,'node_modules/transitive':transitive}};
 writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'network'),['node_modules/socket.io: installed package missing','node_modules/transitive: installed package missing']);
 mkdirSync(join(dir,'node_modules','socket.io'),{recursive:true});writeFileSync(join(dir,'node_modules','socket.io','package.json'),JSON.stringify({version:'4.8.4'}));
 mkdirSync(join(dir,'node_modules','transitive'),{recursive:true});writeFileSync(join(dir,'node_modules','transitive','package.json'),JSON.stringify({version:'1.2.3'}));
 assert.deepEqual(dependencyProblems(root,'network'),[]);
 lock.packages['node_modules/transitive'].resolved='http://registry.npmjs.org/transitive/-/transitive-1.2.3.tgz';
 writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'network'),['node_modules/transitive: HTTPS package resolution missing']);
 lock.packages['node_modules/local-link']={link:true,resolved:'file:../local-link'};
 writeFileSync(join(dir,'package-lock.json'),JSON.stringify(lock));
 assert.deepEqual(dependencyProblems(root,'network'),['node_modules/transitive: HTTPS package resolution missing','node_modules/local-link: linked workspace package is unsupported']);
});

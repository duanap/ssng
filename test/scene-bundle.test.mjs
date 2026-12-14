import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {auditSceneBundle,readReviewedSceneBundle,inspectActorGlb} from '../client3d/scene-bundle.mjs';
import {inspectGlb,readReviewedMap} from '../client3d/scene-package.mjs';
import {auditSceneTopology} from '../src/scene-topology.mjs';
const encode=v=>Buffer.from(JSON.stringify(v));
const digest=b=>createHash('sha256').update(b).digest('hex');
function glb(doc){
 const s=encode(doc),n=Math.ceil(s.length/4)*4,b=Buffer.alloc(20+n,32);
 b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(n,12);b.writeUInt32LE(0x4e4f534a,16);s.copy(b,20);return b;
}
function mapCandidate(model){
 const ids=['HALL','MED','STORAGE','MONITOR','LAB','REC','WATER','POWER'],kinds=['MEDICINE','PASSWORD','ARCHIVE','BUG_SEARCH','LAB_RESTART','MOTOR','PIPE','WIRE'];
 const pt=(id,i,x=2)=>({id,room:ids[i],position:{x:i*8+x,z:3},evidence:['walk']});
 return {schemaVersion:1,kind:'MEASURED_MAP_CANDIDATE',baseline:'2021-04-eight-room',productionAllowed:false,id:'isolated-test',coordinateSystem:'Y_UP_METERS',collisionAdapter:'FLAT_AABB',floorY:0,bounds:{minX:0,maxX:64,minZ:0,maxZ:12},radius:.2,evidence:[['walk','WALKTHROUGH'],['scale','MEASUREMENT'],['asset','REVIEW']].map(([id,kind])=>({id,kind,version:'2021-04-eight-room',source:'https://example.invalid/test',locator:'synthetic unit test only'})),scale:{uncertaintyM:.1,method:'test',evidence:['scale']},rooms:ids.map((id,i)=>({id,polygon:[{x:i*8,z:0},{x:i*8+8,z:0},{x:i*8+8,z:8},{x:i*8,z:8}],evidence:['walk']})),walls:[{minX:30,maxX:31,minZ:9,maxZ:10,minY:0,maxY:3,evidence:['walk']}],tasks:kinds.map((type,i)=>({...pt('task-'+i,i),type})),emergencies:[pt('e1',1),pt('e2',2)],spawns:Array.from({length:10},(_,i)=>pt('spawn-'+i,i%8,2+i*.05)),meetingSeats:Array.from({length:10},(_,i)=>pt('seat-'+i,0,2+i*.05)),hallButton:pt('hall',0),monitor:pt('monitor',3),paths:ids.slice(0,-1).map((from,i)=>({from,to:ids[i+1],points:[pt('a',i).position,pt('b',i+1).position],evidence:['walk']})),passages:{nodes:[pt('p1',0),pt('p2',7)],links:[{from:'p1',to:'p2',evidence:['walk']},{from:'p2',to:'p1',evidence:['walk']}]},asset:{path:'assets/map.glb',sha256:digest(model),bytes:model.length,license:'INDEPENDENT_OR_LICENSED',licenseRecord:'synthetic map asset test fixture',evidence:['asset']}};
}
function actorDoc(){return {asset:{version:'2.0'},scenes:[{nodes:[0,1]}],nodes:[{mesh:0,skin:0},{}],meshes:[{primitives:[{}]}],skins:[{joints:[1]}],accessors:[{},{}],animations:['Idle','Walk'].map(name=>({name,samplers:[{input:0,output:1}],channels:[{sampler:0,target:{node:1,path:'rotation'}}]}))};}
function fixture(){
 // Structural JSON-only mock GLBs, not drawable assets or original geometry.
 const glbBytes=glb({asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{}]}]}),actorGlbBytes=glb(actorDoc());
 const actor={schemaVersion:1,kind:'ROLE_NEUTRAL_ACTOR_CANDIDATE',productionAllowed:false,roleNeutral:true,asset:{path:'assets/actor.glb',sha256:digest(actorGlbBytes),bytes:actorGlbBytes.length,license:'INDEPENDENT_OR_LICENSED',licenseRecord:'synthetic test only'},clips:{idle:'Idle',walk:'Walk'},forwardYawOffset:0};
 return {manifestBytes:encode(mapCandidate(glbBytes)),glbBytes,actorManifestBytes:encode(actor),actorGlbBytes};
}
function approval(report){return {...report,kind:'TRUSTED_SCENE_REVIEW',renderAllowed:true,reviewId:'isolated-test-review'};}
const clips={idleClip:'Idle',walkClip:'Walk'};
test('bundle reports actual digests and structural status without granting approval',async()=>{
 const f=fixture(),r=await auditSceneBundle(f);assert.equal(r.kind,'SCENE_PACKAGE_AUDIT');assert.equal(r.renderAllowed,false);assert.equal(r.productionAllowed,false);assert.equal(r.verification,'STRUCTURAL_ONLY');assert.equal(r.map.rooms,8);assert.equal(r.actor.skins,1);assert.deepEqual(r.actor.clips,['Idle','Walk']);
 for(const [key,b] of [['manifestSha256',f.manifestBytes],['assetSha256',f.glbBytes],['actorManifestSha256',f.actorManifestBytes],['actorSha256',f.actorGlbBytes]])assert.equal(r[key],digest(b));
});
test('trusted record binds all four byte sequences and animation choices',async()=>{
 const f=fixture(),r=await auditSceneBundle(f),review=approval(r),out=await readReviewedSceneBundle(f,review);
 assert.equal(out.review.mapId,r.mapId);assert.equal(out.actorOptions.review.sha256,r.actorSha256);assert.equal(out.actorOptions.idleClip,'Idle');assert.equal(out.actorOptions.walkClip,'Walk');
 const old=f.actorManifestBytes;f.actorManifestBytes=Buffer.concat([old,Buffer.from(' ')]);await assert.rejects(readReviewedSceneBundle(f,review),/SCENE_REVIEW_DIGEST_MISMATCH/);
 f.actorManifestBytes=old;const copied=out.glbBytes[0];f.glbBytes[0]=0;assert.equal(out.glbBytes[0],copied);
});
test('audit or embedded fake approval cannot authorize loading',async()=>{
 const f=fixture(),report=await auditSceneBundle(f);
 await assert.rejects(readReviewedSceneBundle({...f,review:approval(report)}),/SCENE_REVIEW_REQUIRED/);
 await assert.rejects(readReviewedSceneBundle(f,report),/SCENE_REVIEW_REQUIRED/);
 await assert.rejects(readReviewedSceneBundle(f,{...approval(report),productionAllowed:true}),/SCENE_REVIEW_REQUIRED/);
 for(const key of ['mapId','manifestSha256','assetSha256','actorManifestSha256','actorSha256'])await assert.rejects(readReviewedSceneBundle(f,{...approval(report),[key]:'a'.repeat(64)}),/SCENE_REVIEW_DIGEST_MISMATCH/);
});
test('corruption, false license or same-path asset declarations are rejected',async()=>{
 let f=fixture();f.actorGlbBytes[0]=0;await assert.rejects(auditSceneBundle(f),/ACTOR_ASSET_MISMATCH/);
 f=fixture();let a=JSON.parse(f.actorManifestBytes);a.roleNeutral=false;f.actorManifestBytes=encode(a);await assert.rejects(auditSceneBundle(f),/INVALID_ACTOR_MANIFEST/);
 f=fixture();a=JSON.parse(f.actorManifestBytes);a.asset.path='assets/map.glb';f.actorManifestBytes=encode(a);await assert.rejects(auditSceneBundle(f),/DUPLICATE_PACKAGE_ASSET/);
 f=fixture();a=JSON.parse(f.actorManifestBytes);a.asset.licenseRecord='   ';f.actorManifestBytes=encode(a);await assert.rejects(auditSceneBundle(f),/INVALID_ACTOR_MANIFEST/);
 f=fixture();a=JSON.parse(f.actorManifestBytes);a.asset.licenseRecord='bad'+String.fromCharCode(0);f.actorManifestBytes=encode(a);await assert.rejects(auditSceneBundle(f),/INVALID_ACTOR_MANIFEST/);
 f=fixture();const m=JSON.parse(f.manifestBytes);delete m.asset.licenseRecord;f.manifestBytes=encode(m);await assert.rejects(auditSceneBundle(f),/INVALID_ASSET/);
 f=fixture();const invalid=JSON.parse(f.manifestBytes);invalid.scale.evidence=['walk'];f.manifestBytes=encode(invalid);await assert.rejects(auditSceneBundle(f),/UNMEASURED_SCALE/);
});
test('skeletal clip inspection rejects absent skin, wrong channels and duplicate names',()=>{
 assert.deepEqual(inspectActorGlb(glb(actorDoc()),clips),{skins:1,joints:1,clips:['Idle','Walk']});
 let a=actorDoc();a.skins=[];assert.throws(()=>inspectActorGlb(glb(a),clips),/ACTOR_SKIN_REQUIRED/);
 a=actorDoc();a.animations[1].channels[0].target.node=0;assert.throws(()=>inspectActorGlb(glb(a),clips),/INVALID_ACTOR_CLIP/);
 a=actorDoc();a.animations.push(a.animations[0]);assert.throws(()=>inspectActorGlb(glb(a),clips),/ACTOR_CLIPS_MISSING/);
 a=actorDoc();a.animations[0].samplers[0].output=999;assert.throws(()=>inspectActorGlb(glb(a),clips),/INVALID_ACTOR_CLIP/);
});
test('existing reviewed-map path remains compatible with the shared GLB reader',async()=>{
 const f=fixture(),r=await auditSceneBundle(f),out=await readReviewedSceneBundle(f,approval(r));
 assert.deepEqual(inspectGlb(f.glbBytes,b=>new TextDecoder().decode(b)),{scenes:1,bytes:f.glbBytes.length});
 const m=await readReviewedMap(out);assert.equal(m.candidate.id,'isolated-test');
 const direct=await readReviewedMap({manifestBytes:f.manifestBytes,glbBytes:f.glbBytes,review:out.review});assert.equal(direct.glb.byteLength,f.glbBytes.byteLength);assert.deepEqual(Buffer.from(direct.glb),f.glbBytes);
});
test('offline CLI accepts local files and refuses path traversal or symbolic links',async t=>{
 const root=await mkdtemp(join(tmpdir(),'ssng-scene-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'assets'));
 const f=fixture();for(const [p,b] of [['map.json',f.manifestBytes],['actor.json',f.actorManifestBytes],['assets/map.glb',f.glbBytes],['assets/actor.glb',f.actorGlbBytes]])await writeFile(join(root,p),b);
 const run=()=>spawnSync(process.execPath,[new URL('../tools/verify-scene-package.mjs',import.meta.url).pathname,root],{encoding:'utf8',timeout:5000});
 let r=run();assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).renderAllowed,false);
 const a=JSON.parse(f.actorManifestBytes);a.asset.path='assets/../map.json';await writeFile(join(root,'actor.json'),encode(a));r=run();assert.notEqual(r.status,0);assert.match(r.stderr,/INVALID_ASSET_PATH/);
 await writeFile(join(root,'actor.json'),f.actorManifestBytes);await rm(join(root,'assets/actor.glb'));await symlink(join(root,'assets/map.glb'),join(root,'assets/actor.glb'));r=run();assert.notEqual(r.status,0);assert.match(r.stderr,/ELOOP/);
});
test('active scene must reference its mesh; unused nodes cannot satisfy the intake',async()=>{
 const f=fixture(),a=actorDoc();a.scenes=[{nodes:[1]}];assert.throws(()=>inspectActorGlb(glb(a),clips),/ACTOR_SKIN_REQUIRED/);
 const empty=glb({asset:{version:'2.0'},scenes:[{nodes:[]}],nodes:[{mesh:0}],meshes:[{primitives:[{}]}]});f.glbBytes=empty;f.manifestBytes=encode(mapCandidate(empty));await assert.rejects(auditSceneBundle(f),/EMPTY_GLB_SCENE/);
});

test('candidate topology report enumerates routes, task distribution and passage components without approval',()=>{
 const m=mapCandidate(glb({asset:{version:'2.0'},scenes:[{}]})),r=auditSceneTopology(m);
 assert.equal(r.kind,'SCENE_TOPOLOGY_AUDIT');assert.equal(r.rooms.count,8);assert.equal(r.rooms.connected,true);
 assert.equal(r.rooms.routeCount,7);assert.equal(r.tasks.count,8);assert.equal(r.spawns.count,10);assert.equal(r.meetingSeats.count,10);
 assert.equal(r.passages.weakComponents.length,1);assert.equal(r.originalAlignmentVerified,false);assert.equal(r.productionAllowed,false);
});
test('disconnected room route graph is rejected rather than reported as a complete map',()=>{
 const m=mapCandidate(glb({asset:{version:'2.0'},scenes:[{}]}));
 m.paths[6]={from:'HALL',to:'MED',points:[{x:2,z:3},{x:10,z:3}],evidence:['walk']};
 assert.throws(()=>auditSceneTopology(m),/DISCONNECTED_ROOMS/);
});

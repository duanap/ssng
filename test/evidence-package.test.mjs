import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,mkdir,writeFile,rm,symlink} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {auditEvidencePackage,validateEvidenceManifest} from "../src/evidence-package.mjs";
const baseline="2021-04-eight-room",png=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]),mp4=Buffer.from([0,0,0,24,102,116,121,112,105,115,111,109,0,0,0,0]),sha=b=>createHash("sha256").update(b).digest("hex");
function artifact(bytes,patch={}){return {id:"map-shot",path:"artifacts/map.png",kind:"SCREENSHOT",mediaType:"image/png",bytes:bytes.length,sha256:sha(bytes),description:"Synthetic fixture only",recordedAt:"2026-12-14T10:00:00Z",recordedBy:"fixture-reviewer",version:baseline,versionRelation:"MATCHES_BASELINE",sourceRefs:["S13"],ruleRefs:["R18"],gateRefs:["G1_MAP"],...patch};}
function manifest(artifacts=[artifact(png)]){return {schemaVersion:1,kind:"SSNG_REPLICA_EVIDENCE_PACKAGE",packageId:"map-review-fixture",baseline,createdAt:"2026-12-14T10:00:00Z",recordedBy:"fixture-reviewer",artifacts};}
async function fixture(t,bytes=png,artifacts=[artifact(bytes)]){const root=await mkdtemp(join(tmpdir(),"ssng-evidence-"));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,"artifacts"));await writeFile(join(root,"manifest.json"),JSON.stringify(manifest(artifacts)));await writeFile(join(root,"artifacts",artifacts[0].path.split("/").at(-1)),bytes);return root;}
test("valid package checks media signature, byte count and SHA-256 without approval",async t=>{
 const root=await fixture(t),r=await auditEvidencePackage(root);assert.equal(r.kind,"EVIDENCE_PACKAGE_AUDIT");assert.equal(r.artifactCount,1);assert.equal(r.totalBytes,png.length);
 assert.equal(r.verification,"FILE_HASH_AND_METADATA_ONLY");assert.equal(r.contentReviewed,false);assert.equal(r.releaseAllowed,false);
 assert.equal(r.ruleCoverage.find(x=>x.id==="R18").status,"INDEXED_PENDING_HUMAN_REVIEW");assert.equal(r.gateCoverage.find(x=>x.id==="G1_MAP").status,"INDEXED_PENDING_HUMAN_REVIEW");
});
test("tampered bytes and media signatures fail closed",async t=>{const root=await fixture(t);await writeFile(join(root,"artifacts","map.png"),Buffer.from("not a PNG"));await assert.rejects(auditEvidencePackage(root),/EVIDENCE_MEDIA_SIGNATURE_MISMATCH|EVIDENCE_SHA256_MISMATCH/);});
test("baseline mismatch cannot be labelled MATCHES_BASELINE",async t=>{const a=artifact(png,{version:"2021-06-23-update"}),root=await fixture(t,png,[a]);await assert.rejects(auditEvidencePackage(root),/ARTIFACT_VERSION_RELATION_MISMATCH/);});
test("task observations are indexed by behavior and remain pending review",async t=>{
 const observations=["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE"].map((behavior,i)=>({taskType:"PIPE",behavior,atMs:i*1000,note:"Synthetic test fixture"}));
 const a=artifact(mp4,{id:"pipe-run",path:"artifacts/pipe.mp4",kind:"TASK_RECORDING",mediaType:"video/mp4",bytes:mp4.length,sha256:sha(mp4),durationMs:5000,observations,ruleRefs:["R17"],gateRefs:["G3_TASKS"],sourceRefs:["S15"]});
 const root=await fixture(t,mp4,[a]),r=await auditEvidencePackage(root),pipe=r.taskCoverage.items.find(x=>x.taskType==="PIPE");
 assert.equal(pipe.status,"PARTIAL_PENDING_HUMAN_REVIEW");assert.equal(pipe.indexedBehaviors,4);assert.equal(pipe.reviewedBehaviors,0);
 assert.equal(pipe.behaviors.find(x=>x.behavior==="INTERRUPT").status,"MISSING");assert.equal(r.releaseAllowed,false);
});
test("task observation after video duration is rejected",async t=>{
 const observations=[{taskType:"PIPE",behavior:"START",atMs:6000,note:"outside"}],a=artifact(mp4,{id:"pipe-run",path:"artifacts/pipe.mp4",kind:"TASK_RECORDING",mediaType:"video/mp4",bytes:mp4.length,sha256:sha(mp4),durationMs:5000,observations});
 const root=await fixture(t,mp4,[a]);await assert.rejects(auditEvidencePackage(root),/INVALID_OBSERVATION_TIME/);
});
test("path traversal, symlinks and unlisted files are rejected",async t=>{
 const root=await fixture(t);await writeFile(join(root,"manifest.json"),JSON.stringify(manifest([artifact(png,{path:"artifacts/../outside.png"})])));
 await assert.rejects(auditEvidencePackage(root),/INVALID_ARTIFACT_PATH/);
 await writeFile(join(root,"manifest.json"),JSON.stringify(manifest()));await rm(join(root,"artifacts","map.png"));await symlink(join(root,"manifest.json"),join(root,"artifacts","map.png"));
 await assert.rejects(auditEvidencePackage(root),/UNSAFE_ARTIFACT_ENTRY|EVIDENCE_ARTIFACT_UNREADABLE/);
});
test("unreferenced artifact files and unknown source IDs are rejected",async t=>{
 const root=await fixture(t);await writeFile(join(root,"artifacts","extra.png"),png);await assert.rejects(auditEvidencePackage(root),/UNREFERENCED_ARTIFACT_FILE/);
 await rm(join(root,"artifacts","extra.png"));const a=artifact(png,{sourceRefs:["S999"]});await writeFile(join(root,"manifest.json"),JSON.stringify(manifest([a])));
 await assert.rejects(auditEvidencePackage(root),/INVALID_ARTIFACT_REFERENCES/);
});

test("pure manifest validation rejects cross-version claims, unsafe paths and malformed task references",()=>{
 const good=validateEvidenceManifest(manifest());assert.equal(good.totalBytes,png.length);
 assert.throws(()=>validateEvidenceManifest(manifest([artifact(png,{version:"2021-06-23",versionRelation:"MATCHES_BASELINE"})])),/ARTIFACT_VERSION_RELATION_MISMATCH/);
 assert.throws(()=>validateEvidenceManifest(manifest([artifact(png,{path:"artifacts/../x.png"})])),/INVALID_ARTIFACT_PATH/);
 assert.throws(()=>validateEvidenceManifest(manifest([artifact(png,{ruleRefs:["R99"]})])),/INVALID_ARTIFACT_REFERENCES/);
});
test("pure manifest validation requires video durations and task recording observations",()=>{
 assert.throws(()=>validateEvidenceManifest(manifest([artifact(mp4,{path:"artifacts/run.mp4",mediaType:"video/mp4",kind:"TASK_RECORDING",bytes:mp4.length,sha256:sha(mp4)})])),/INVALID_VIDEO_DURATION/);
 const video=artifact(mp4,{path:"artifacts/run.mp4",mediaType:"video/mp4",kind:"TASK_RECORDING",bytes:mp4.length,sha256:sha(mp4),durationMs:1000,observations:[{taskType:"PIPE",behavior:"START",atMs:1001,note:"late"}]});
 assert.throws(()=>validateEvidenceManifest(manifest([video])),/INVALID_OBSERVATION_TIME/);
});

test("manifest symlinks are rejected and oversized manifests fail before parsing",async t=>{
 const root=await fixture(t);await rm(join(root,"manifest.json"));await symlink(join(root,"artifacts","map.png"),join(root,"manifest.json"));
 await assert.rejects(auditEvidencePackage(root),/EVIDENCE_MANIFEST_UNREADABLE/);
 await rm(join(root,"manifest.json"));await writeFile(join(root,"manifest.json")," ".repeat(2_000_001));
 await assert.rejects(auditEvidencePackage(root),/INVALID_EVIDENCE_MANIFEST_FILE/);
});

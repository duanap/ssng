// Offline evidence-package intake. Hashes and metadata are checked; content truth remains human-reviewed.
import {createHash} from "node:crypto";
import {constants} from "node:fs";
import {lstat,open,readdir,realpath} from "node:fs/promises";
import {resolve} from "node:path";
import {REPLICA_EVIDENCE} from "./replica-evidence.mjs";
import {taskEvidenceCoverage} from "./task-evidence.mjs";
const MAX_MANIFEST_BYTES=2_000_000,MAX_ARTIFACTS=512,MAX_TOTAL_BYTES=8_000_000_000;
const SOURCES=new Set(REPLICA_EVIDENCE.sourceIds),RULES=new Set(REPLICA_EVIDENCE.rules.map(x=>x.id)),GATES=new Set(REPLICA_EVIDENCE.gates.map(x=>x.id));
const TASKS=new Set(["MEDICINE","PASSWORD","ARCHIVE","BUG_SEARCH","LAB_RESTART","MOTOR","PIPE","WIRE","BOMB_DEFUSE"]);
const KINDS=new Set(["SCREENSHOT","WALKTHROUGH","MEASUREMENT","RULE_OBSERVATION","TASK_RECORDING","LICENSE_RECORD","RESEARCH_REFERENCE","OTHER"]);
const MEDIA=Object.freeze({".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".heic":"image/heic",".heif":"image/heif",".avif":"image/avif",".mp4":"video/mp4",".m4v":"video/mp4",".webm":"video/webm",".mov":"video/quicktime",".pdf":"application/pdf",".csv":"text/csv",".json":"application/json",".txt":"text/plain"});
const LIMITS=Object.freeze({"image/png":100_000_000,"image/jpeg":100_000_000,"image/webp":100_000_000,"image/gif":100_000_000,"image/heic":100_000_000,"image/heif":100_000_000,"image/avif":100_000_000,"video/mp4":2_000_000_000,"video/webm":2_000_000_000,"video/quicktime":2_000_000_000,"application/pdf":100_000_000,"text/csv":20_000_000,"application/json":20_000_000,"text/plain":20_000_000});
const BEHAVIORS=new Set(["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"]);
const FLAGS=constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0);
function fail(code){throw Error(code);}
function object(v){return !!v&&typeof v==="object"&&!Array.isArray(v);}
function exact(v,keys){return Object.keys(v).every(k=>keys.has(k));}
function text(v,max){return typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\p{C}]/u.test(v);}
function iso(v){return typeof v==="string"&&v.length<=40&&!Number.isNaN(Date.parse(v))&&/^\d{4}-\d{2}-\d{2}T/.test(v);}
function refs(v,valid,max){return Array.isArray(v)&&v.length<=max&&new Set(v).size===v.length&&v.every(x=>typeof x==="string"&&valid.has(x));}
function safePath(p){
 if(typeof p!=="string"||p.includes("\\")||!p.startsWith("artifacts/"))return false;
 const name=p.slice(10);return !!name&&name!=="."&&name!==".."&&!name.includes("/")&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name)&&!name.endsWith(".");
}
function unchanged(a,b){return a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;}
function validateObservation(o,a){
 if(!object(o)||!exact(o,new Set(["taskType","behavior","atMs","note"]))||!TASKS.has(o.taskType)||!BEHAVIORS.has(o.behavior)||!Number.isSafeInteger(o.atMs)||o.atMs<0||!text(o.note,500))fail("INVALID_TASK_OBSERVATION");
 if(a.mediaType.startsWith("video/")){if(!Number.isSafeInteger(a.durationMs)||a.durationMs<1||a.durationMs>86_400_000||o.atMs>a.durationMs)fail("INVALID_OBSERVATION_TIME");}
 else if(!a.mediaType.startsWith("image/")||o.atMs!==0)fail("INVALID_OBSERVATION_TIME");
}
export function validateEvidenceManifest(m){
 if(!object(m)||!exact(m,new Set(["schemaVersion","kind","packageId","baseline","createdAt","recordedBy","artifacts"])))fail("INVALID_EVIDENCE_MANIFEST");
 if(m.schemaVersion!==1||m.kind!=="SSNG_REPLICA_EVIDENCE_PACKAGE"||!text(m.packageId,64)||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(m.packageId)||!text(m.baseline,80)||!iso(m.createdAt)||!text(m.recordedBy,80))fail("INVALID_EVIDENCE_MANIFEST");
 if(!Array.isArray(m.artifacts)||m.artifacts.length<1||m.artifacts.length>MAX_ARTIFACTS)fail("INVALID_ARTIFACT_LIST");
 const ids=new Set(),paths=new Set(),hashes=new Set();let total=0;
 for(const a of m.artifacts){
  const allowed=new Set(["id","path","kind","mediaType","bytes","sha256","description","recordedAt","recordedBy","observedAt","version","versionRelation","sourceRefs","ruleRefs","gateRefs","durationMs","observations"]);
  if(!object(a)||!exact(a,allowed)||!text(a.id,64)||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(a.id)||ids.has(a.id))fail("INVALID_ARTIFACT_METADATA");
  ids.add(a.id);if(!safePath(a.path)||paths.has(a.path))fail("INVALID_ARTIFACT_PATH");paths.add(a.path);
  const ext=a.path.slice(a.path.lastIndexOf(".")).toLowerCase();
  if(!KINDS.has(a.kind)||MEDIA[ext]!==a.mediaType||!Object.hasOwn(LIMITS,a.mediaType))fail("INVALID_ARTIFACT_MEDIA");
  if(!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>LIMITS[a.mediaType]||! /^[a-f0-9]{64}$/.test(a.sha256))fail("INVALID_ARTIFACT_DIGEST");
  total+=a.bytes;if(!Number.isSafeInteger(total)||total>MAX_TOTAL_BYTES)fail("EVIDENCE_PACKAGE_TOO_LARGE");
  if(hashes.has(a.sha256))fail("DUPLICATE_ARTIFACT_DIGEST");hashes.add(a.sha256);
  if(!text(a.description,500)||!iso(a.recordedAt)||!text(a.recordedBy,80)||(a.observedAt!==undefined&&!iso(a.observedAt)))fail("INVALID_ARTIFACT_METADATA");
  if(!text(a.version,80)||!["MATCHES_BASELINE","CROSS_VERSION_REFERENCE","UNKNOWN"].includes(a.versionRelation))fail("INVALID_ARTIFACT_VERSION");
  if((a.versionRelation==="MATCHES_BASELINE"&&a.version!==m.baseline)||(a.versionRelation==="CROSS_VERSION_REFERENCE"&&a.version===m.baseline)||(a.versionRelation==="UNKNOWN"&&a.version!=="UNKNOWN"))fail("ARTIFACT_VERSION_RELATION_MISMATCH");
  if((a.sourceRefs!==undefined&&!refs(a.sourceRefs,SOURCES,32))||(a.ruleRefs!==undefined&&!refs(a.ruleRefs,RULES,21))||(a.gateRefs!==undefined&&!refs(a.gateRefs,GATES,6)))fail("INVALID_ARTIFACT_REFERENCES");
  const observations=a.observations??[];if(!Array.isArray(observations)||observations.length>128)fail("INVALID_TASK_OBSERVATIONS");
  if(a.kind==="TASK_RECORDING"&&!a.mediaType.startsWith("video/"))fail("TASK_RECORDING_REQUIRES_VIDEO");
  if(observations.length&&!a.mediaType.startsWith("video/")&&!a.mediaType.startsWith("image/"))fail("OBSERVATIONS_REQUIRE_VISUAL_MEDIA");
  if(a.mediaType.startsWith("video/")){if(!Number.isSafeInteger(a.durationMs)||a.durationMs<1||a.durationMs>86_400_000)fail("INVALID_VIDEO_DURATION");}
  else if(a.durationMs!==undefined)fail("UNEXPECTED_VIDEO_DURATION");
  for(const o of observations)validateObservation(o,a);
  if((a.sourceRefs?.length??0)+(a.ruleRefs?.length??0)+(a.gateRefs?.length??0)+observations.length===0)fail("UNREFERENCED_EVIDENCE_METADATA");
 }
 return {totalBytes:total,ids,paths};
}
function signatureOk(type,p){
 const starts=a=>p.length>=a.length&&p.subarray(0,a.length).equals(Buffer.from(a));
 if(type==="image/png")return starts([137,80,78,71,13,10,26,10]);
 if(type==="image/jpeg")return p.length>=3&&p[0]===255&&p[1]===216&&p[2]===255;
 if(type==="image/webp")return p.toString("ascii",0,4)==="RIFF"&&p.toString("ascii",8,12)==="WEBP";
 if(type==="image/gif")return ["GIF87a","GIF89a"].includes(p.toString("ascii",0,6));
 if(["image/heic","image/heif","image/avif"].includes(type))return p.toString("ascii",4,8)==="ftyp";
 if(type==="video/mp4"||type==="video/quicktime")return p.toString("ascii",4,8)==="ftyp";
 if(type==="video/webm")return starts([26,69,223,163]);
 if(type==="application/pdf")return p.toString("ascii",0,5)==="%PDF-";
 if(type.startsWith("text/")||type==="application/json")return !p.includes(0);
 return false;
}
async function readManifest(path){
 let h;try{h=await open(path,FLAGS);}catch{fail("EVIDENCE_MANIFEST_UNREADABLE");}
 try{
  const before=await h.stat({bigint:true});if(!before.isFile()||before.size<1n||before.size>BigInt(MAX_MANIFEST_BYTES))fail("INVALID_EVIDENCE_MANIFEST_FILE");
  const size=Number(before.size),bytes=Buffer.alloc(size);let position=0;
  while(position<size){const r=await h.read(bytes,position,Math.min(65536,size-position),position);if(r.bytesRead<1)fail("EVIDENCE_FILE_CHANGED");position+=r.bytesRead;}
  const after=await h.stat({bigint:true});if(!unchanged(before,after))fail("EVIDENCE_FILE_CHANGED");
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{fail("INVALID_EVIDENCE_MANIFEST_JSON");}
 }finally{await h.close();}
}
async function hashArtifact(path,a){
 let h;try{h=await open(path,FLAGS);}catch{fail("EVIDENCE_ARTIFACT_UNREADABLE");}
 try{
  const before=await h.stat({bigint:true});if(!before.isFile()||before.size!==BigInt(a.bytes)||before.size>BigInt(LIMITS[a.mediaType]))fail("EVIDENCE_ARTIFACT_SIZE_MISMATCH");
  const hash=createHash("sha256"),buffer=Buffer.allocUnsafe(1024*1024),prefix=Buffer.alloc(32);let position=0,prefixBytes=0;
  while(position<a.bytes){const n=Math.min(buffer.length,a.bytes-position),r=await h.read(buffer,0,n,position);if(r.bytesRead<1)fail("EVIDENCE_FILE_CHANGED");const chunk=buffer.subarray(0,r.bytesRead);hash.update(chunk);
   if(prefixBytes<prefix.length){const take=Math.min(prefix.length-prefixBytes,chunk.length);chunk.copy(prefix,prefixBytes,0,take);prefixBytes+=take;}position+=r.bytesRead;
  }
  const after=await h.stat({bigint:true});if(!unchanged(before,after))fail("EVIDENCE_FILE_CHANGED");
  if(!signatureOk(a.mediaType,prefix.subarray(0,prefixBytes)))fail("EVIDENCE_MEDIA_SIGNATURE_MISMATCH");
  if(hash.digest("hex")!==a.sha256)fail("EVIDENCE_SHA256_MISMATCH");
 }finally{await h.close();}
}
function refCoverage(artifacts,field,ids,baseline,selected){
 return ids.map(id=>{const rows=artifacts.filter(a=>(a[field]??[]).includes(id));const matching=rows.some(a=>a.versionRelation==="MATCHES_BASELINE"&&a.version===baseline);
  const status=!selected?"OTHER_BASELINE_PACKAGE":matching?"INDEXED_PENDING_HUMAN_REVIEW":rows.some(a=>a.versionRelation==="CROSS_VERSION_REFERENCE")?"CROSS_VERSION_REFERENCE_ONLY":rows.length?"UNKNOWN_VERSION_ONLY":"MISSING";
  return {id,status,artifactIds:rows.map(a=>a.id)};
 });
}
export async function auditEvidencePackage(directory){
 if(typeof directory!=="string"||!directory.trim())fail("EVIDENCE_DIRECTORY_REQUIRED");
 const requested=resolve(directory);let rs;try{rs=await lstat(requested);}catch{fail("INVALID_EVIDENCE_DIRECTORY");}
 if(!rs.isDirectory()||rs.isSymbolicLink())fail("INVALID_EVIDENCE_DIRECTORY");
 const root=await realpath(requested),manifest=await readManifest(resolve(root,"manifest.json")),checked=validateEvidenceManifest(manifest);
 const dir=resolve(root,"artifacts");let ds;try{ds=await lstat(dir);}catch{fail("INVALID_ARTIFACT_DIRECTORY");}
 if(!ds.isDirectory()||ds.isSymbolicLink())fail("INVALID_ARTIFACT_DIRECTORY");
 let entries;try{entries=await readdir(dir,{withFileTypes:true});}catch{fail("ARTIFACT_DIRECTORY_UNREADABLE");}
 const expected=new Set([...checked.paths].map(p=>p.slice(10)));
 for(const e of entries){if(!e.isFile()||e.isSymbolicLink())fail("UNSAFE_ARTIFACT_ENTRY");if(!expected.has(e.name))fail("UNREFERENCED_ARTIFACT_FILE");}
 if(entries.length!==expected.size)fail("MISSING_ARTIFACT_FILE");
 for(const a of manifest.artifacts)await hashArtifact(resolve(dir,a.path.slice(10)),a);
 const selected=manifest.baseline===REPLICA_EVIDENCE.baseline,taskCoverage=taskEvidenceCoverage(manifest.artifacts,manifest.baseline,{selectedBaseline:selected});
 return {kind:"EVIDENCE_PACKAGE_AUDIT",packageId:manifest.packageId,baseline:manifest.baseline,selectedBaseline:selected,createdAt:manifest.createdAt,artifactCount:manifest.artifacts.length,totalBytes:checked.totalBytes,verification:"FILE_HASH_AND_METADATA_ONLY",
  ruleCoverage:refCoverage(manifest.artifacts,"ruleRefs",REPLICA_EVIDENCE.rules.map(x=>x.id),manifest.baseline,selected),
  gateCoverage:refCoverage(manifest.artifacts,"gateRefs",REPLICA_EVIDENCE.gates.map(x=>x.id),manifest.baseline,selected),taskCoverage,
  artifacts:manifest.artifacts.map(a=>({id:a.id,path:a.path,kind:a.kind,mediaType:a.mediaType,bytes:a.bytes,sha256:a.sha256,version:a.version,versionRelation:a.versionRelation,sourceRefs:a.sourceRefs??[],ruleRefs:a.ruleRefs??[],gateRefs:a.gateRefs??[],observationsCount:a.observations?.length??0})),
  contentReviewed:false,releaseAllowed:false,productionAllowed:false};
}

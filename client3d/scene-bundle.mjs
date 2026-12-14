// Byte-bound scene intake; structural checks are not a replica or license approval.
import {validateSceneCandidate} from '../src/scene-candidate.mjs';
import {readGlbDocument} from './scene-package.mjs';
const pathPattern=/^assets\/[a-zA-Z0-9_-]+\.glb$/;
const hashPattern=/^[a-f0-9]{64}$/;
function need(ok,code){if(!ok)throw Error(code);}
function bytes(value,max){
 const b=value instanceof Uint8Array?value:value instanceof ArrayBuffer?new Uint8Array(value):null;
 need(b&&b.byteLength>0&&b.byteLength<=max,'INVALID_PACKAGE_BYTES');return Uint8Array.from(b);
}
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
async function hash(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');}
function json(b){try{return JSON.parse(decode(b));}catch{throw Error('INVALID_PACKAGE_JSON');}}
export function validateActorManifest(a){
 const x=a?.asset,c=a?.clips;
 need(a?.schemaVersion===1&&a.kind==='ROLE_NEUTRAL_ACTOR_CANDIDATE'&&a.productionAllowed===false&&a.roleNeutral===true&&typeof x?.path==='string'&&pathPattern.test(x.path)&&typeof x.sha256==='string'&&hashPattern.test(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&x.bytes<=15_000_000&&x.license==='INDEPENDENT_OR_LICENSED'&&typeof x.licenseRecord==='string'&&x.licenseRecord.trim().length>0&&x.licenseRecord.length<=1024&&!/[\\p{C}]/u.test(x.licenseRecord)&&typeof c?.idle==='string'&&c.idle.trim()&&typeof c.walk==='string'&&c.walk.trim()&&c.idle!==c.walk&&Number.isFinite(a.forwardYawOffset)&&Math.abs(a.forwardYawOffset)<=Math.PI*2,'INVALID_ACTOR_MANIFEST');
 return {asset:{path:x.path,sha256:x.sha256,bytes:x.bytes,license:x.license,licenseRecord:x.licenseRecord},clips:{idle:c.idle,walk:c.walk},forwardYawOffset:a.forwardYawOffset};
}
function visibleNodes(g){
 const roots=g.scenes[g.scene??0]?.nodes,nodes=g.nodes;
 need(Array.isArray(roots)&&roots.length>0&&Array.isArray(nodes)&&nodes.length<=20000,'EMPTY_GLB_SCENE');
 const pending=[...roots],seen=new Set();
 while(pending.length){const i=pending.pop();need(Number.isInteger(i)&&i>=0&&i<nodes.length&&nodes[i]&&typeof nodes[i]==='object','INVALID_GLB_NODE');if(seen.has(i))continue;seen.add(i);const c=nodes[i].children??[];need(Array.isArray(c)&&c.length<=nodes.length,'INVALID_GLB_NODE');for(const child of c)pending.push(child);}
 return [...seen].map(i=>nodes[i]);
}
function hasMesh(g,n){return Number.isInteger(n?.mesh)&&n.mesh>=0&&Array.isArray(g.meshes)&&Array.isArray(g.meshes[n.mesh]?.primitives)&&g.meshes[n.mesh].primitives.length>0;}
export function inspectActorGlb(input,{idleClip,walkClip}){
 const {json:g}=readGlbDocument(input,decode),nodes=g.nodes,skins=g.skins,animations=g.animations,accessors=g.accessors;
 const index=(v,arr)=>Array.isArray(arr)&&Number.isInteger(v)&&v>=0&&v<arr.length;
 need(Array.isArray(nodes)&&Array.isArray(skins)&&skins.length>0&&skins.every(s=>Array.isArray(s?.joints)&&s.joints.length>0&&new Set(s.joints).size===s.joints.length&&s.joints.every(j=>index(j,nodes)))&&visibleNodes(g).some(n=>index(n?.skin,skins)&&hasMesh(g,n)),'ACTOR_SKIN_REQUIRED');
 const joints=new Set(skins.flatMap(s=>s.joints));
 need(typeof idleClip==='string'&&idleClip&&typeof walkClip==='string'&&walkClip&&idleClip!==walkClip&&Array.isArray(animations),'ACTOR_CLIPS_MISSING');
 for(const name of [idleClip,walkClip]){
  const matching=animations.filter(a=>a?.name===name);need(matching.length===1,'ACTOR_CLIPS_MISSING');
  const a=matching[0];
  need(Array.isArray(a.samplers)&&a.samplers.length>0&&a.samplers.every(s=>index(s?.input,accessors)&&index(s?.output,accessors))&&Array.isArray(a.channels)&&a.channels.length>0&&a.channels.every(c=>index(c?.sampler,a.samplers)&&index(c?.target?.node,nodes)&&['translation','rotation','scale','weights'].includes(c.target.path))&&a.channels.some(c=>joints.has(c.target.node)&&c.target.path!=='weights'),'INVALID_ACTOR_CLIP');
 }
 return {skins:skins.length,joints:joints.size,clips:[idleClip,walkClip]};
}
async function inspect(input){
 const mapManifest=bytes(input.manifestBytes,2_000_000),mapGlb=bytes(input.glbBytes,30_000_000),actorManifest=bytes(input.actorManifestBytes,64_000),actorGlb=bytes(input.actorGlbBytes,15_000_000);
 const candidate=json(mapManifest),map=validateSceneCandidate(candidate),actor=validateActorManifest(json(actorManifest));
 const [manifestSha256,assetSha256,actorManifestSha256,actorSha256]=await Promise.all([mapManifest,mapGlb,actorManifest,actorGlb].map(hash));
 need(candidate.asset.path!==actor.asset.path,'DUPLICATE_PACKAGE_ASSET');
 need(candidate.asset.sha256===assetSha256&&candidate.asset.bytes===mapGlb.byteLength,'SCENE_ASSET_MISMATCH');
 need(actor.asset.sha256===actorSha256&&actor.asset.bytes===actorGlb.byteLength,'ACTOR_ASSET_MISMATCH');
 const scene=readGlbDocument(mapGlb,decode);
 need(visibleNodes(scene.json).some(n=>hasMesh(scene.json,n)),'SCENE_MESH_REQUIRED');
 const actorStats=inspectActorGlb(actorGlb,{idleClip:actor.clips.idle,walkClip:actor.clips.walk});
 const actorStructure=readGlbDocument(actorGlb,decode).structure;
 return {candidate,actor,manifestBytes:mapManifest,glbBytes:mapGlb,actorGlbBytes:actorGlb,report:{kind:'SCENE_PACKAGE_AUDIT',verification:'STRUCTURAL_ONLY',renderAllowed:false,productionAllowed:false,mapId:map.id,manifestSha256,assetSha256,actorManifestSha256,actorSha256,map:{...map,bytes:mapGlb.byteLength,scenes:scene.json.scenes.length,structure:scene.structure},actor:{...actorStats,bytes:actorGlb.byteLength,licenseRecord:actor.asset.licenseRecord,structure:actorStructure}}};
}
export async function auditSceneBundle(input){return (await inspect(input)).report;}
// Review must be supplied separately by a trusted host, never read from a candidate bundle.
export async function readReviewedSceneBundle(input,review){
 need(review?.kind==='TRUSTED_SCENE_REVIEW'&&review.renderAllowed===true&&review.productionAllowed===false&&typeof review.reviewId==='string'&&review.reviewId.trim()&&typeof review.mapId==='string'&&['manifestSha256','assetSha256','actorManifestSha256','actorSha256'].every(k=>typeof review[k]==='string'&&hashPattern.test(review[k])),'SCENE_REVIEW_REQUIRED');
 const approved={...review};const pack=await inspect(input),r=pack.report;
 need(['mapId','manifestSha256','assetSha256','actorManifestSha256','actorSha256'].every(k=>approved[k]===r[k]),'SCENE_REVIEW_DIGEST_MISMATCH');
 return {manifestBytes:pack.manifestBytes,glbBytes:pack.glbBytes,review:{reviewId:approved.reviewId,mapId:r.mapId,manifestSha256:r.manifestSha256,assetSha256:r.assetSha256,actorManifestSha256:r.actorManifestSha256,actorSha256:r.actorSha256,renderAllowed:true},actorOptions:{glbBytes:pack.actorGlbBytes,review:{reviewId:approved.reviewId,sha256:r.actorSha256,renderAllowed:true,roleNeutral:true,license:pack.actor.asset.license},idleClip:pack.actor.clips.idle,walkClip:pack.actor.clips.walk,forwardYawOffset:pack.actor.forwardYawOffset}};
}

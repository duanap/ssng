// Offline review boundary. A trusted human-reviewed digest record must be provided; this does not open the game gate.
import {validateSceneCandidate} from '../src/scene-candidate.mjs';
import {inspectAssetStructure} from './asset-budget.mjs';
function need(ok,code){if(!ok)throw Error(code);}

function bytesOf(v){if(v instanceof ArrayBuffer)return new Uint8Array(v);if(v instanceof Uint8Array)return v;throw Error("INVALID_BYTES");}

export function readGlbDocument(input,decode){
 const b=bytesOf(input);need(b.byteLength>=20&&b.byteLength<=30_000_000&&typeof decode==="function","INVALID_GLB");
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 need(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===b.byteLength,"INVALID_GLB_HEADER");
 let offset=12,json=null,binary=0,chunk=0;
 while(offset<b.byteLength){
  need(offset+8<=b.byteLength,"INVALID_GLB_CHUNK");const n=v.getUint32(offset,true),kind=v.getUint32(offset+4,true);offset+=8;
  need(n%4===0&&offset+n<=b.byteLength,"INVALID_GLB_CHUNK");
  if(kind===0x4e4f534a){need(chunk===0&&!json,"INVALID_GLB_JSON");try{json=JSON.parse(decode(b.subarray(offset,offset+n)));}catch{throw Error("INVALID_GLB_JSON");}}
  else if(kind===0x004e4942){need(chunk===1&&binary===0&&n>0,"INVALID_GLB_BIN");binary=n;}
  else throw Error("UNSUPPORTED_GLB_CHUNK");
  offset+=n;chunk++;
 }
 need(json?.asset?.version==="2.0"&&Array.isArray(json.scenes)&&json.scenes.length>0&&(!Object.hasOwn(json,"scene")||Number.isInteger(json.scene)&&json.scene>=0&&json.scene<json.scenes.length),"INVALID_GLB_SCENE");
 need(Array.isArray(json.buffers??[])&&(json.buffers??[]).length<=1&&(json.buffers??[]).every(x=>!Object.hasOwn(x,"uri")&&Number.isSafeInteger(x.byteLength)&&x.byteLength>0&&x.byteLength<=binary&&binary-x.byteLength<4),"EXTERNAL_GLB_BUFFER");
 need(Array.isArray(json.images??[])&&(json.images??[]).every(x=>!Object.hasOwn(x,"uri")&&Number.isInteger(x.bufferView)&&x.bufferView>=0&&["image/png","image/jpeg","image/webp"].includes(x.mimeType)),"EXTERNAL_GLB_IMAGE");
 need(Array.isArray(json.extensionsRequired??[])&&!(json.extensionsRequired??[]).some(x=>!["KHR_lights_punctual","KHR_materials_unlit","KHR_materials_emissive_strength","KHR_texture_transform"].includes(x)),"UNSUPPORTED_GLB_EXTENSION");
 const structure=inspectAssetStructure(json,binary);
 return {json,bytes:b.byteLength,binaryBytes:binary,structure};
}
export function inspectGlb(input,decode){const doc=readGlbDocument(input,decode);return {scenes:doc.json.scenes.length,bytes:doc.bytes};}

async function sha256(bytes){const digest=await crypto.subtle.digest("SHA-256",bytes);return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");}

export async function readReviewedMap({manifestBytes,glbBytes,review,digest=sha256,decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b)}){
 need(review&&review.renderAllowed===true&&typeof review.reviewId==="string"&&review.reviewId.trim()&&typeof review.mapId==="string"&&/^[a-f0-9]{64}$/.test(review.manifestSha256)&&/^[a-f0-9]{64}$/.test(review.assetSha256),"SCENE_REVIEW_REQUIRED");
 const source=bytesOf(manifestBytes),asset=bytesOf(glbBytes);
 need(source.byteLength>0&&source.byteLength<=2_000_000&&asset.byteLength<=30_000_000,"SCENE_SIZE");
 const manifest=Uint8Array.from(source),glb=Uint8Array.from(asset);review={...review};
 const [mapHash,assetHash]=await Promise.all([digest(manifest),digest(glb)]);
 need(mapHash===review.manifestSha256&&assetHash===review.assetSha256,"SCENE_DIGEST_MISMATCH");
 let candidate;try{candidate=JSON.parse(decode(manifest));}catch{throw Error("INVALID_SCENE_MANIFEST");}
 validateSceneCandidate(candidate);
 need(candidate.id===review.mapId&&candidate.asset.sha256===assetHash&&candidate.asset.bytes===glb.byteLength,"SCENE_ASSET_MISMATCH");
 inspectGlb(glb,decode);
 return {candidate,glb:glb.buffer,reviewId:review.reviewId};
}

function validActor(p){return p&&typeof p.id==="string"&&p.id&&Number.isFinite(p.position?.x)&&Number.isFinite(p.position?.z)&&Number.isFinite(p.yaw);}

export class SceneActors{
 #adapter;#actors=new Map();
 constructor(adapter){need(adapter&&["create","place","remove","visible"].every(k=>typeof adapter[k]==="function"),"INVALID_ACTOR_ADAPTER");this.#adapter=adapter;}
 update(sample,{phase="ACTION",hideSelf=false}={}){
  if(phase!=="ACTION"||!sample){this.clear();return;}
  need(validActor(sample.self)&&Array.isArray(sample.others)&&sample.others.every(validActor)&&sample.others.length<=9&&new Set([sample.self.id,...sample.others.map(p=>p.id)]).size===sample.others.length+1,"INVALID_ACTOR_SAMPLE");
  const desired=[sample.self,...sample.others],keys=new Set(desired.map(p=>p.id));
  for(const [id,actor] of this.#actors)if(!keys.has(id)){this.#adapter.remove(actor);this.#actors.delete(id);}
  try{
   for(const p of desired){
    const self=p.id===sample.self.id;let actor=this.#actors.get(p.id);
    if(!actor){actor=this.#adapter.create({id:p.id,self});need(actor,"INVALID_ACTOR");this.#actors.set(p.id,actor);}
    this.#adapter.place(actor,{x:p.position.x,z:p.position.z,yaw:p.yaw});
    this.#adapter.visible(actor,!self||!hideSelf);
   }
  }catch(err){this.clear();throw err;}
 }
 clear(){for(const actor of this.#actors.values())this.#adapter.remove(actor);this.#actors.clear();}
}

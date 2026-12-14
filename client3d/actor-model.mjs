import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {inspectGlb} from './scene-package.mjs';
import {locomotion} from './motion.mjs';
function disposeShared(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();
}
// Only a human-reviewed independent/licensed, role-neutral asset is accepted.
export async function prepareActorFactory({glbBytes,review,idleClip,walkClip,forwardYawOffset=0}){
 if(!review||review.renderAllowed!==true||review.roleNeutral!==true||review.license!=='INDEPENDENT_OR_LICENSED'||typeof review.reviewId!=='string'||!review.reviewId.trim()||!/^[a-f0-9]{64}$/.test(review.sha256)||typeof idleClip!=='string'||!idleClip||typeof walkClip!=='string'||!walkClip||idleClip===walkClip||!Number.isFinite(forwardYawOffset))throw Error('ACTOR_REVIEW_REQUIRED');
 const bytes=glbBytes instanceof Uint8Array?glbBytes.slice():glbBytes instanceof ArrayBuffer?new Uint8Array(glbBytes.slice(0)):null;
 if(!bytes||bytes.byteLength>15_000_000)throw Error('INVALID_ACTOR_ASSET');
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==review.sha256)throw Error('ACTOR_DIGEST_MISMATCH');
 inspectGlb(bytes,b=>new TextDecoder('utf-8',{fatal:true}).decode(b));
 const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error('EXTERNAL_ACTOR_RESOURCE');return url;});
 const gltf=await new GLTFLoader(manager).parseAsync(bytes.buffer,'');
 const idle=gltf.animations.filter(c=>c.name===idleClip),walk=gltf.animations.filter(c=>c.name===walkClip);
 if(idle.length!==1||walk.length!==1||idle[0].duration<=0||walk[0].duration<=0){disposeShared(gltf.scene);throw Error('ACTOR_CLIPS_MISSING');}
 let dead=false;const instances=new Set();
 return {
  create(info){
   if(dead||typeof info?.id!=='string'||typeof info.self!=='boolean')throw Error('INVALID_ACTOR_INSTANCE');
   const object=clone(gltf.scene),mixer=new THREE.AnimationMixer(object),actions={IDLE:mixer.clipAction(idle[0]),WALK:mixer.clipAction(walk[0])};
   let mode='IDLE',closed=false;actions.IDLE.play();
   const instance={object,forwardYawOffset,animate(motion){
    if(closed)return;const next=locomotion(motion,mode),action=actions[next.mode];
    if(next.mode!==mode){const old=actions[mode];action.reset().setEffectiveWeight(1).setEffectiveTimeScale(next.timeScale).play();if(motion.teleport)old.stop();else old.crossFadeTo(action,.15,false);mode=next.mode;}
    action.setEffectiveTimeScale(next.timeScale);mixer.update(motion.dt);
   },dispose(){if(closed)return;closed=true;mixer.stopAllAction();mixer.uncacheRoot(object);object.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();});instances.delete(instance);}};
   instances.add(instance);return instance;
  },
  dispose(){if(dead)return;dead=true;for(const instance of [...instances])instance.dispose();disposeShared(gltf.scene);}
 };
}

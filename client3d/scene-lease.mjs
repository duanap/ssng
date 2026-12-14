// Optional trusted host integration. No default URL, scene, or approval.
import {sceneBindingMatches,mobileHud} from './game-model.mjs';
const fields=['mapId','manifestSha256','assetSha256','actorManifestSha256','actorSha256'];
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function validReview(r){return r?.kind==='TRUSTED_SCENE_REVIEW'&&r.renderAllowed===true&&r.productionAllowed===false&&typeof r.reviewId==='string'&&r.reviewId.trim()&&typeof r.mapId==='string'&&r.mapId&&fields.slice(1).every(k=>sha(r[k]));}
function dispose(scene){try{scene?.dispose();}catch{/* local asset handle is already revoked */}}
export class SceneLease{
 #read;#load;#prepare;#review;#change;#entry=null;#closed=false;
 constructor({read,load,prepare,review,onChange=()=>{}}){
  if(![read,load,prepare,onChange].every(f=>typeof f==='function')||!validReview(review))throw Error('SCENE_SOURCE_REVIEW_REQUIRED');
  this.#read=read;this.#load=load;this.#prepare=prepare;this.#review=Object.freeze({...review});this.#change=onChange;
 }
 #key(){
  const {frame,context}=this.#read(),id=frame?.state?.round?.self?.id;
  if(typeof id!=='string'||!id||frame?.state?.spatial?.self?.id!==id||!mobileHud(frame,context).fresh||!sceneBindingMatches(frame,{capability:'REVIEWED_SCENE',review:this.#review}))return null;
  return JSON.stringify([frame.generation,id,...fields.map(k=>this.#review[k])]);
 }
 #publish(state,scene=null){if(!this.#closed)this.#change({state,scene});}
 #clear(){
  const e=this.#entry;this.#entry=null;
  if(e){e.controller.abort();dispose(e.scene);}
 }
 #current(e){return !this.#closed&&this.#entry===e&&!e.controller.signal.aborted&&this.#key()===e.key;}
 refresh(){
  if(this.#closed)return;
  const key=this.#key();
  if(this.#entry?.key===key)return;
  if(!key&&!this.#entry)return;
  this.#clear();
  if(!key){this.#publish('UNAVAILABLE');return;}
  const entry={key,controller:new AbortController(),scene:null};this.#entry=entry;
  this.#publish('LOADING');
  void this.#start(entry);
 }
 async #start(e){
  let scene=null;
  try{
   const input=await this.#load({signal:e.controller.signal,review:this.#review});
   if(!this.#current(e)){if(this.#entry===e){this.#clear();this.#publish('UNAVAILABLE');}return;}
   scene=await this.#prepare(input,this.#review);
   if(!this.#current(e)){dispose(scene);if(this.#entry===e){this.#clear();this.#publish('UNAVAILABLE');}return;}
   if(scene?.capability!=='REVIEWED_SCENE'||scene.review?.reviewId!==this.#review.reviewId||scene.review?.renderAllowed!==true||fields.some(k=>scene.review[k]!==this.#review[k])||typeof scene.dispose!=='function'||typeof scene.actorFactory!=='function')throw Error('SCENE_PREPARE_MISMATCH');
   e.scene=scene;scene=null;this.#publish('READY',e.scene);
  }catch{
   dispose(scene);
   if(this.#entry===e){
    if(!this.#current(e)){this.#clear();this.#publish('UNAVAILABLE');}
    else this.#publish('ERROR');
   }
  }
 }
 retry(){if(this.#closed)return;this.#clear();this.#publish('UNAVAILABLE');this.refresh();}
 close(){if(this.#closed)return;this.#closed=true;this.#clear();}
}

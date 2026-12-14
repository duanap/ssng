import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readReviewedMap,SceneActors} from './scene-package.mjs';
import {cameraPose} from '../public/camera-rig.js';
import {MotionTracker} from './motion.mjs';
import {renderResolution} from './asset-budget.mjs';
function disposeTree(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});
 for(const x of textures)x.dispose();for(const x of materials)x.dispose();for(const x of geometries)x.dispose();
}
// This module never builds a substitute map or opens the formal game.
export async function createThreeScene({canvas,manifestBytes,glbBytes,review,actorFactory,pixelRatioCap=1.5}){
 if(!canvas||typeof actorFactory!=='function'||!Number.isFinite(pixelRatioCap)||pixelRatioCap<.5||pixelRatioCap>2)throw Error('INVALID_SCENE_OPTIONS');
 const pack=await readReviewedMap({manifestBytes,glbBytes,review});
 const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error('EXTERNAL_SCENE_RESOURCE');return url;});
 const gltf=await new GLTFLoader(manager).parseAsync(pack.glb,'');
 let renderer;
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});}
 catch(err){disposeTree(gltf.scene);throw err;}
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,1,.05,1000);
 scene.add(gltf.scene);let dead=false,boom,width=0,height=0,pixelRatio=0;
 const motion=new MotionTracker(),models=new Map();
 const onLost=e=>{e.preventDefault();lost=true;motion.clear();};
 const onRestored=()=>{lost=false;boom=undefined;motion.clear();};
 let lost=false;canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);
 const actors=new SceneActors({
  create:info=>{const a=actorFactory(info);if(!a?.object?.isObject3D||typeof a.dispose!=='function')throw Error('INVALID_ACTOR_MODEL');scene.add(a.object);models.set(info.id,a);return a;},
  place:(a,p)=>{a.object.position.set(p.x,pack.candidate.floorY,p.z);a.object.rotation.y=p.yaw+(a.forwardYawOffset??0);},
  visible:(a,v)=>{a.object.visible=v;},
  remove:a=>{for(const [id,model] of models)if(model===a)models.delete(id);scene.remove(a.object);a.dispose();}
 });
 function resize(){
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),d=renderResolution(w,h,window.devicePixelRatio||1,pixelRatioCap).ratio;
  if(w===width&&h===height&&d===pixelRatio)return;
  width=w;height=h;pixelRatio=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 return {
  render({sample,pitch=0,dt=0,phase='ACTION'}){
   if(dead||lost)return;resize();
   if(phase!=='ACTION'||!sample){actors.clear();motion.clear();boom=undefined;renderer.clear();return;}
   const self=sample.self,p=cameraPose({position:{x:self.position.x,y:pack.candidate.floorY,z:self.position.z},yaw:self.yaw,pitch,dt,previousDistance:boom,walls:pack.candidate.walls});
   boom=p.distance;actors.update(sample,{phase,hideSelf:p.firstPerson});
   for(const [id,state] of motion.update(sample,dt))models.get(id)?.animate?.(state);
   camera.position.set(p.position.x,p.position.y,p.position.z);
   if(p.firstPerson)camera.lookAt(p.target.x+Math.sin(self.yaw)*Math.cos(pitch),p.target.y-Math.sin(pitch),p.target.z+Math.cos(self.yaw)*Math.cos(pitch));
   else camera.lookAt(p.target.x,p.target.y,p.target.z);
   renderer.render(scene,camera);
  },
  dispose(){if(dead)return;dead=true;canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);motion.clear();try{actors.clear();}finally{disposeTree(gltf.scene);scene.clear();renderer.dispose();}}
 };
}

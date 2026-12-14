import {createApp,h,shallowRef} from 'vue';
import {MobileGame} from './mobile-game.mjs';
import {SceneLease} from './scene-lease.mjs';
import {prepareReviewedScene} from './reviewed-scene.mjs';
// Reuses the existing lab transport and authenticated session. Never opens a second stream.
// sceneSource is an optional trusted-host provider; the ordinary lab supplies neither.
export function mountMobileHud(root,host,{scene=null,sceneSource=null}={}){
 if(!root||!host||!['read','dispatch','move','turn','stop','close'].every(k=>typeof host[k]==='function')||scene&&sceneSource)throw Error('INVALID_HUD_HOST');
 const current=shallowRef(scene),state=shallowRef('UNAVAILABLE');
 let lease=null,closed=false;
 const boundHost=sceneSource?Object.fromEntries(Object.entries(host).map(([k,v])=>[k,typeof v==='function'?v.bind(host):v])):host;
 if(sceneSource){
  lease=new SceneLease({read:()=>host.read(),review:sceneSource.review,load:args=>sceneSource.load(args),prepare:prepareReviewedScene,onChange:x=>{current.value=x.scene;state.value=x.state;}});
  boundHost.refreshScene=()=>lease.refresh();boundHost.sceneStatus=()=>state.value;boundHost.retryScene=()=>lease.retry();
 }
 const app=createApp({render:()=>h(MobileGame,{host:boundHost,scene:current.value})});
 try{app.mount(root);}catch(e){lease?.close();throw e;}
 return ()=>{if(!closed){closed=true;try{app.unmount();}finally{lease?.close();}}};
}

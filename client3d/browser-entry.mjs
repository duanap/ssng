import {createApp,h} from 'vue';
import {MobileGame} from './mobile-game.mjs';
// Reuses the existing lab transport and authenticated session. Never opens a second stream.
export function mountMobileHud(root,host,{scene=null}={}){
 if(!root||!host||!['read','dispatch','move','turn','stop','close'].every(k=>typeof host[k]==='function'))throw Error('INVALID_HUD_HOST');
 const app=createApp({render:()=>h(MobileGame,{host,scene})});
 app.mount(root);let closed=false;
 return ()=>{if(!closed){closed=true;app.unmount();}};
}

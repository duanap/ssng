import {defineComponent,h,ref,onMounted,onBeforeUnmount} from 'vue';
import {createThreeScene} from './three-scene.mjs';
// The host supplies a verified asset package, role-neutral actor models and
// the current server-authorized/interpolated snapshot. No default geometry.
export const GameScene=defineComponent({
 name:'SSNGGameScene',
 props:{manifestBytes:{required:true},glbBytes:{required:true},review:{type:Object,required:true},actorFactory:{type:Function,required:true},getFrame:{type:Function,required:true}},
 emits:['ready','error'],
 setup(props,{emit}){
  const canvas=ref(null);let renderer=null,dead=false,frame=0,last=0;
  function stop(){cancelAnimationFrame(frame);renderer?.dispose();renderer=null;}
  function loop(now){
   if(dead||!renderer)return;
   try{const dt=last?Math.min(.25,Math.max(0,(now-last)/1000)):0;last=now;if(!document.hidden){const value=props.getFrame();renderer.render({...value,dt});}frame=requestAnimationFrame(loop);}
   catch(e){stop();emit('error',e);}
  }
  onMounted(async()=>{try{const r=await createThreeScene({canvas:canvas.value,manifestBytes:props.manifestBytes,glbBytes:props.glbBytes,review:props.review,actorFactory:props.actorFactory});if(dead){r.dispose();return;}renderer=r;emit('ready');frame=requestAnimationFrame(loop);}catch(e){if(!dead)emit('error',e);}});
  onBeforeUnmount(()=>{dead=true;stop();});
  return ()=>h('canvas',{ref:canvas,style:{display:'block',width:'100%',height:'100%',touchAction:'none'},'aria-label':'游戏场景'});
 }
});

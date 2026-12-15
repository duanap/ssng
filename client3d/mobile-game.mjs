import {defineComponent,h,ref,shallowRef,watch,onMounted,onBeforeUnmount} from 'vue';
import {mobileHud,resolveHudIntent,sceneFrame,sceneBindingMatches} from './game-model.mjs';
import {TouchControls} from './touch-controls.mjs';
import {KeyboardControls} from './keyboard-controls.mjs';
import {CommunicationPanel} from './communication-panel.mjs';
import {cameraAngle} from '../public/camera-rig.js';
import {GameScene} from './game-scene.mjs';
import {TaskOverlay} from './task-overlay.mjs';
import {GameAudio} from './game-audio.mjs';
const sec=ms=>Math.max(0,Math.ceil(ms/1000));
export const MobileGame=defineComponent({
 name:'SSNGMobileGame',
 props:{host:{type:Object,required:true},scene:{type:Object,default:null}},
 setup(props){
  const read=()=>props.host.read(),view=shallowRef(read()),pitch=ref(0),sceneError=ref(''),stick=ref({x:0,z:0});
  const communicationOpen=ref(false),audioEnabled=ref(false),audioBusy=ref(false),audioMessage=ref('');
  const audio=new GameAudio();
  async function toggleAudio(){
   if(audioBusy.value)return;
   audioMessage.value='';
   if(audioEnabled.value){audio.disable();audioEnabled.value=false;return;}
   audioBusy.value=true;
   try{audioEnabled.value=await audio.enable();if(!audioEnabled.value)audioMessage.value='此浏览器暂不能播放游戏音效';}
   finally{audioBusy.value=false;}
  }
  watch(()=>props.scene,()=>{sceneError.value='';});
  let timer=null,lastGeneration=0,lastPhase='WAITING',communicationTrigger=null;
  const model=()=>mobileHud(view.value.frame,view.value.context);
  const liveModel=()=>{const x=read();return mobileHud(x.frame,x.context);};
  const canMove=()=>!document.hidden&&!communicationOpen.value&&liveModel().canMove;
  const touch=new TouchControls({canMove,move:(x,z)=>props.host.move(x,z),look:(dx,dy)=>{pitch.value=cameraAngle(0,pitch.value,dx,dy).pitch;props.host.turn(dx*.006);},stop:()=>props.host.stop(),stick:v=>stick.value=v});
  const keyboard=new KeyboardControls({canMove:()=>!touch.active&&canMove(),move:(x,z)=>props.host.move(x,z),turn:delta=>props.host.turn(delta),stop:()=>props.host.stop(),stick:v=>stick.value=v});
  const keyDown=e=>keyboard.down(e),keyUp=e=>keyboard.up(e);
  const focusIn=e=>{if(e.target?.isContentEditable||e.target?.closest?.('input,textarea,select'))keyboard.cancel();};
  function startTouch(kind,e){if(canMove()&&e.button<=0)keyboard.cancel();return touch.start(kind,e);}
  function stop(){keyboard.cancel();touch.cancel();}
  function openCommunication(){if(communicationOpen.value)return;communicationTrigger=document.activeElement;stop();communicationOpen.value=true;}
  function closeCommunication(){communicationOpen.value=false;stop();const trigger=communicationTrigger;communicationTrigger=null;queueMicrotask(()=>{if(trigger?.isConnected)trigger.focus();});}
  function refresh(){
   const next=read(),m=mobileHud(next.frame,next.context);
   if(m.generation!==lastGeneration){lastGeneration=m.generation;pitch.value=0;sceneError.value='';communicationOpen.value=false;stop();}
   else if((!m.canMove||communicationOpen.value)&&(touch.active||keyboard.active))stop();
   if(!m.fresh||m.phase!==lastPhase&&(m.phase==='MEETING'||m.phase==='ENDED')){communicationOpen.value=false;communicationTrigger=null;}
   lastPhase=m.phase;
   audio.observe(m,next.frame?.state?.spatial?.self?.position,next.context.now,{visible:!document.hidden});
   props.host.refreshScene?.();
   view.value=next;
  }
  function intent(request){
   const live=read(),msg=resolveHudIntent(live.frame,live.context,request);
   if(msg){const epoch=audio.epoch,generation=live.frame.generation;stop();void Promise.resolve(props.host.dispatch(msg)).then(ok=>{if(!document.hidden)audio.acknowledge(msg,ok,liveModel(),generation,epoch);}).catch(()=>{});}
  }
  const hide=()=>{if(document.hidden){audio.silence();communicationOpen.value=false;stop();}};
  onMounted(()=>{refresh();timer=setInterval(refresh,100);window.addEventListener('blur',stop);window.addEventListener('resize',stop);window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',hide);window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);document.addEventListener('focusin',focusIn);});
  onBeforeUnmount(()=>{clearInterval(timer);window.removeEventListener('blur',stop);window.removeEventListener('resize',stop);window.removeEventListener('pagehide',stop);document.removeEventListener('visibilitychange',hide);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);document.removeEventListener('focusin',focusIn);audio.close();stop();});
  function renderScene(){
   const scene=props.scene,live=read(),fresh=mobileHud(live.frame,live.context).fresh;
   if(!fresh)return h('div',{class:'sg-scene-placeholder'},[h('strong','等待最新对局状态')]);
   const status=props.host.sceneStatus?.()??'UNAVAILABLE';
   if(!sceneBindingMatches(live.frame,scene)||sceneError.value)return h('div',{class:'sg-scene-placeholder'},[h('strong',sceneError.value||status==='ERROR'?'场景不可用':status==='LOADING'?'正在校验场景资源':'场景尚未审核'),h('small','仅显示联机 HUD，不加载替代地图'),live.frame?h('small','服务端坐标 '+live.frame.state.spatial.self.position.x.toFixed(2)+' / '+live.frame.state.spatial.self.position.z.toFixed(2)+' · 可见 '+live.frame.state.spatial.others.length+' 人'):null,live.frame?.state.prediction&&live.sample?h('small','本地显示 '+live.sample.self.position.x.toFixed(2)+' / '+live.sample.self.position.z.toFixed(2)):null]);
   return h(GameScene,{key:live.frame.generation+':'+scene.review.mapId,manifestBytes:scene.manifestBytes,glbBytes:scene.glbBytes,review:scene.review,actorFactory:scene.actorFactory,getFrame:()=>{const x=read();return sceneFrame(x.frame,x.sample,x.context,scene,pitch.value);},onError:e=>{sceneError.value=e.message;}});
  }
  return ()=>{
   const m=model(),ctx=view.value.context,at=m.at+Math.min(250,Math.max(0,ctx.now-ctx.receivedAt));
   const b=(label,click,disabled=false,cls='')=>h('button',{type:'button',onClick:click,disabled,class:cls},label);
   const command=c=>h('button',{key:c.id,type:'button',disabled:!c.enabled,onClick:()=>intent({generation:m.generation,id:c.id})},c.label);
   const controls=m.commands.filter(c=>c.group!=='meeting'&&!c.id.startsWith('cancel:'));
   const voice=()=>m.fresh&&view.value.voice?.enabled?h('div',{class:'sg-voice'},[h('small',view.value.voice.microphone?'麦克风开启':'语音接收'),b('关闭语音',()=>props.host.stopVoice?.())]):null;
   const message=()=>h('p',{class:'sg-message',role:'status'},view.value.message??'');
   return h('main',{class:'sg-client','aria-label':'手机游戏 HUD'},[
    h('header',{class:'sg-top',inert:communicationOpen.value},[h('div',[h('strong',m.role+(m.promoted?' · 已晋升':'')),h('small',m.exileMode+(m.spyMode?' · 双面间谍':'')),h('small',m.fresh?(m.alive?({ACTION:'行动',MEETING:'会议',ENDED:'已结束'}[m.phase]??'等待'):'已淘汰'):'连接中断')]),h('div',{class:'sg-progress'},[h('span','任务 '+m.progress.completed+'/'+m.progress.total),h('progress',{max:Math.max(1,m.progress.total),value:m.progress.completed})]),h('div',{class:'sg-time'},[h('strong',sec(m.remaining)+' 秒'),m.emergency!==null?h('small','紧急 '+sec(m.emergency)+' 秒'):null]),voice(),b('交流',openCommunication,!m.fresh),b('返回',()=>props.host.close())]),
    message(),m.exileNotice&&m.phase==='ACTION'?h('p',{class:'sg-message',role:'status'},m.exileNotice):null,
    h('div',{class:'sg-content',inert:communicationOpen.value},[
     h('aside',{class:'sg-tasks'},[h('h2','个人任务'),...m.tasks.map(t=>h('div',{key:t.id,class:t.completed?'sg-done':''},(t.completed?'✓ ':'○ ')+t.label)),...m.inspection.map((x,i)=>h('p',{key:i},'私人查证：'+x.name+' · '+x.result))]),
     h('section',{class:'sg-stage'},[
      renderScene(),
      h('div',{class:'sg-look','aria-label':'滑动视角',onPointerdown:e=>startTouch('look',e),onPointermove:e=>touch.drag('look',e),onPointerup:e=>touch.end('look',e),onPointercancel:e=>touch.end('look',e),onLostpointercapture:e=>touch.end('look',e)},m.canMove?[h('span','滑动视角'),h('span',{class:'sg-keyboard-hint'},'WASD / 方向键移动 · Q/E 转向')]:null),
      h('div',{class:['sg-joystick',!m.canMove?'sg-inactive':''],'aria-label':'移动摇杆',onPointerdown:e=>startTouch('move',e),onPointermove:e=>touch.drag('move',e),onPointerup:e=>touch.end('move',e),onPointercancel:e=>touch.end('move',e),onLostpointercapture:e=>touch.end('move',e)},[h('span',{class:'sg-knob',style:{transform:'translate('+Math.round(stick.value.x*25)+'px,'+Math.round(-stick.value.z*25)+'px)'}},'移动')]),
      !m.fresh?h('div',{class:'sg-overlay'},'等待最新对局状态'):null,
      m.inside?h('div',{class:'sg-overlay'},'通道内，请选择可用出口'):null,
      !m.alive&&m.phase==='ACTION'?h('div',{class:'sg-overlay'},'已淘汰'):null
     ]),
     h('aside',{class:'sg-actions'},[h('h2','操作'),...controls.map(command),!controls.length?h('p','暂无可用操作'):null,m.fresh&&(sceneError.value||props.host.sceneStatus?.()==='ERROR')?b('重试场景加载',()=>{sceneError.value='';props.host.retryScene?.();}):null,...(m.fresh?view.value.monitor?.counts??[]:[]).map(x=>h('p',{key:x.id},x.id+'：'+x.count)),b('语音 / 文字 / 笔记',openCommunication,!m.fresh),b(audioEnabled.value?'关闭音效':'开启音效',()=>void toggleAudio(),audioBusy.value),audioMessage.value?h('small',{role:'status'},audioMessage.value):null])
    ]),
    m.task?h('div',{class:'sg-modal',inert:communicationOpen.value},[h(TaskOverlay,{key:m.task.session.sessionId,active:m.task,generation:m.generation,disabled:!m.fresh||ctx.busy,at,onIntent:intent}),message()]):null,
    m.phase==='MEETING'?h('div',{class:'sg-modal',inert:communicationOpen.value},[h('section',{class:'sg-task-dialog'},[h('h2','会议'),h('p',m.meeting?(m.meeting.phase==='SPEECH'?'发言：'+m.meeting.speaker:'投票')+' · '+sec(m.meeting.remaining)+' 秒':'已淘汰'),h('div',{class:'sg-votes'},m.commands.filter(c=>c.group==='meeting').map(command)),m.meeting?.voted?h('p','已投票'):null,voice(),message(),b('语音 / 文字 / 笔记',openCommunication)])]):null,
    m.phase==='ENDED'?h('div',{class:'sg-modal',inert:communicationOpen.value},[h('section',{class:'sg-task-dialog'},[h('h2','对局结束'),h('p',(m.outcome?.winner==='SOLDIER'?'特种兵':'内鬼')+' 胜利'),m.exileNotice?h('p',m.exileNotice):null,b('返回结算与重开',()=>props.host.close())])]):null,
    communicationOpen.value?h('div',{class:'sg-modal sg-communication-modal'},[h(CommunicationPanel,{key:m.generation,view:view.value,host:props.host,onClose:closeCommunication})]):null
   ]);
  };
 }
});

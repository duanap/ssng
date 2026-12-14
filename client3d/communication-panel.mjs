import {defineComponent,h,ref,watch,onMounted} from 'vue';
import {communicationModel,communicationIntent} from './communication-model.mjs';
export const CommunicationPanel=defineComponent({
 name:'SSNGCommunicationPanel',
 props:{view:{type:Object,required:true},host:{type:Object,required:true}},emits:['close'],
 setup(props,{emit}){
  const text=ref(''),note=ref(''),target=ref(''),dialog=ref(null);
  const live=()=>props.host.read();
  const rendered=()=>communicationModel(props.view.frame,props.view.context,props.view.voice);
  // Never carry a text draft into a different speaking window.
  watch(()=>rendered().epoch,()=>{text.value='';},{flush:'sync'});
  onMounted(()=>dialog.value?.focus());
  async function submit(type){
   const displayed=rendered(),current=live(),m=communicationModel(current.frame,current.context,current.voice);
   const draft=type==='TEXT'?text.value:note.value,selected=target.value;
   const message=communicationIntent(current.frame,current.context,{type,generation:displayed.generation,epoch:displayed.epoch,target:selected,text:draft});
   if(!message)return;
   if(await props.host.dispatch(message)){
    const after=live(),next=communicationModel(after.frame,after.context,after.voice);
    if(next.generation!==m.generation)return;
    if(type==='TEXT'&&text.value===draft&&next.epoch===m.epoch)text.value='';
    if(type==='NOTE'&&target.value===selected&&note.value===draft)note.value='';
   }
  }
  const select=id=>{target.value=id;const m=communicationModel(props.view.frame,props.view.context,props.view.voice);note.value=m.notes.find(n=>n.target===id)?.text??'';};
  return ()=>{
   const m=communicationModel(props.view.frame,props.view.context,props.view.voice),v=m.voice;
   const b=(label,fn,disabled=false)=>h('button',{type:'button',onClick:fn,disabled},label);
   return h('section',{ref:dialog,tabindex:-1,role:'dialog','aria-modal':'true',class:'sg-task-dialog sg-communication','aria-label':'语音、文字与私人笔记',onKeydown:e=>{if(e.key==='Escape'){e.preventDefault();emit('close');}}},[
    h('header',{class:'sg-communication-header'},[h('h2','交流'),b('返回对局',()=>emit('close'))]),
    h('p',{role:'status'},m.fresh?(m.canText?'当前允许发言':'当前无文字发言权限'):'连接中断，等待恢复'),
    v.available?h('div',{class:'sg-communication-voice'},[h('p',{role:'status'},v.status),b(v.enabled?'关闭语音':'启用语音',()=>props.host.toggleVoice?.(),v.busy),b(v.microphone?'关闭麦克风与语音':'开启麦克风',()=>v.microphone?props.host.stopVoice?.():props.host.startVoiceMic?.(),v.busy||(!v.microphone&&!v.canMic)),b('恢复音频播放',()=>props.host.resumeAudio?.(),!v.enabled)]):null,
    h('div',{class:'sg-communication-log',role:'log','aria-live':'polite'},m.messages.map(x=>h('p',{key:x.id},x.name+'：'+x.text))),
    h('form',{class:'sg-communication-row',onSubmit:e=>{e.preventDefault();void submit('TEXT');}},[h('input',{value:text.value,maxlength:180,disabled:!m.canText,placeholder:'文字发言','aria-label':'文字发言',onInput:e=>text.value=e.target.value}),h('button',{disabled:!m.canText||!text.value.trim()},'发送')]),
    h('h2','私人笔记'),h('form',{class:'sg-communication-row',onSubmit:e=>{e.preventDefault();void submit('NOTE');}},[h('select',{value:target.value,disabled:!m.canNote,'aria-label':'笔记对象',onChange:e=>select(e.target.value)},[h('option',{value:''},'选择玩家'),...m.players.map(p=>h('option',{key:p.id,value:p.id},p.name))]),h('input',{value:note.value,maxlength:180,disabled:!m.canNote||!target.value,placeholder:'清空后保存可删除','aria-label':'私人笔记',onInput:e=>note.value=e.target.value}),h('button',{disabled:!m.canNote||!m.players.some(p=>p.id===target.value)},'保存')]),
    ...m.notes.map(n=>h('p',{key:n.target},n.name+'：'+n.text))
   ]);
  };
 }
});

import {defineComponent,h,ref,watch} from 'vue';
import {taskName,pipePorts,motorPhase,displayMeter} from '../public/task-controls.js';
const colors={red:'红',green:'绿',blue:'蓝'};
export const TaskOverlay=defineComponent({
 name:'SSNGTaskOverlay',
 props:{active:{type:Object,required:true},generation:{type:Number,required:true},disabled:Boolean,at:Number},
 emits:['intent'],
 setup(props,{emit}){
  const selected=ref(-1);
  watch(()=>props.active.session.sessionId,()=>{selected.value=-1;});
  return ()=>{
   const {type,session:s}=props.active,c=s.challenge,disabled=props.disabled;
   const generation=props.generation;
   const send=action=>emit('intent',{generation,sessionId:s.sessionId,seq:s.seq,action});
   const b=(label,onClick,off=false,cls='')=>h('button',{type:'button',onClick,disabled:disabled||off,class:cls},label);
   const grid=children=>h('div',{class:'sg-task-grid'},children);
   const p=text=>h('p',text);let body=[];
   if(type==='WIRE'){
    body=[p('选择左右同色端点'),h('div',{class:'sg-wire-grid'},c.left.flatMap((color,i)=>[b((colors[color]??color)+(c.links[i]!==null?' ✓':''),()=>selected.value=i,false,'sg-wire-'+color+(selected.value===i?' sg-selected':'')),b(colors[c.right[i]]??c.right[i],()=>{const left=selected.value;selected.value=-1;if(left>=0)send({type:'CONNECT',left,right:i});},selected.value<0,'sg-wire-'+c.right[i])]))];
    if(c.allowDisconnect&&selected.value>=0&&c.links[selected.value]!==null)body.push(b('断开',()=>send({type:'DISCONNECT',left:selected.value})));
   }else if(type==='PASSWORD'){
    body=[p(c.clues.join(' · ')),p('输入：'+(c.entry.join(' ')||'—')+' · 尝试 '+c.attempts),grid(c.digits.map((d,i)=>b(d,()=>send({type:'DIGIT',index:i}),c.entry.includes(d)||c.entry.length>=3))),b('清空',()=>send({type:'CLEAR'}),!c.entry.length),...(c.submitMode==='CONFIRM'?[b('确认',()=>send({type:'CONFIRM'}),c.entry.length!==3)]:[])];
   }else if(type==='PIPE'){
    const glyph={1:'↑',2:'→',4:'↓',8:'←'};
    body=[p('旋转管件，连接入口与出口'),grid(c.grid.map((mask,i)=>b((i===c.entry*3?'入口 ':i===c.exit*3+2?'出口 ':'')+(pipePorts(mask).map(x=>glyph[x]).join(' ')||'空'),()=>send({type:'ROTATE',index:i}),!mask)))];
   }else if(type==='BUG_SEARCH'){
    body=[p('检查玩偶'),grid(c.objects.map((id,i)=>b('玩偶 '+(i+1)+(c.checked.includes(id)?' ✓':''),()=>send({type:'SEARCH',object:id}),c.checked.includes(id))))];
   }else if(type==='MOTOR'){
    const ring=c.rings[c.index];if(ring){const angle=motorPhase(ring,c.start,props.at);body=[p('转盘 '+(c.index+1)+'/3 · 目标 '+Math.round(ring.target*360)+'° ±'+Math.round(ring.tolerance*360)+'°'),h('progress',{max:1,value:angle}),p('当前 '+Math.round(angle*360)+'° · 失误 '+c.misses),b('停止转盘',()=>send({type:'STOP',ring:c.index}))];}
   }else if(type==='ARCHIVE'){
    body=[p('将四个门锁滑至中间刻度。'),h('div',{class:'archive-sliders'},c.values.map((value,index)=>h('label',{key:index},['锁 '+(index+1)+' · '+(Math.abs(value-c.center)<=c.tolerance?'已对齐':'待对齐'),h('input',{type:'range',min:0,max:100,step:1,value,disabled,'aria-label':'档案锁 '+(index+1),onChange:e=>send({type:'SLIDE',index,value:Number(e.target.value)})})])))];
   }else if(type==='BOMB_DEFUSE'){
    const d=displayMeter(c,props.at);body=[p('目标 '+Math.round(d.lo*100)+'–'+Math.round(d.hi*100)+'%'),h('div',{class:'sg-meter',role:'img','aria-label':'光标 '+Math.round(d.value*100)+'%，目标 '+Math.round(d.lo*100)+'–'+Math.round(d.hi*100)+'%'},[...Array.from({length:4},(_,i)=>h('span',{class:['sg-meter-slot',i===c.slot?'sg-meter-target':'']})),h('i',{class:'sg-meter-cursor',style:{left:Math.max(0,Math.min(100,d.value*100))+'%'}})]),p('已确认 '+Math.floor(d.confirmedDwell)+' / '+d.requiredDwell+' ms'),b('点击维持光标',()=>send({type:'TAP'}))];
   }
   return h('section',{class:'sg-task-dialog','aria-label':taskName(type)},[h('h2',taskName(type)),...body,b('关闭任务',()=>emit('intent',{generation,id:'cancel:'+s.sessionId}))]);
  };
 }
});

import {StreamParser} from './stream.js';
import {SnapshotBuffer,InputState,joystickVector} from './lab-client.js';
import {LocalPrediction} from './prediction.js';
import {voicePolicyForFrame} from './voice-policy.js';
import {LabPageFence,matchesLabFrame,freshLabFrame,currentVote} from './lab-lifecycle.js';
import {lastLabEndMessage} from './lab-summary.js';
import {exileNotice,exileModeName} from './exile-mode.js';
import {taskName,activeChallenge,taskCommand,pipePorts,motorPhase,displayMeter,meterConfirmationDue} from './task-controls.js';
import {auxiliaryControls,monitorSnapshot,monitorVisible} from './aux-controls.js';
const $=id=>document.getElementById(id);
const token=sessionStorage.getItem('ssng-session');
const snapshots=new SnapshotBuffer(),input=new InputState(),prediction=new LocalPrediction(),fence=new LabPageFence();
let lobby=null,stream=null,streamGeneration=0,lastFrameAt=0,commandBusy=false,lobbyBusy=false,pollBusy=false,selectedWire=-1,taskKey='',movePointer=null,lookPointer=null,moveOrigin=null,lookX=0,disposed=false,connected=false;
const keys=new Set(),renderKeys=new Map();
let monitorRecord=null,meterCheckKey='';
let activeSocket=null,socketFailedGeneration=0,replacedGeneration=0;
let hudUnmount=null,hudOpening=false,hudAttempt=0;
let voiceClient=null,voiceBusy=false,voiceAttempt=0,voiceClosing=null;
const roleName={SOLDIER:'特种兵',IMPOSTOR:'内鬼',SPY:'双面间谍'};
const phaseName={ACTION:'行动',MEETING:'会议',ENDED:'已结束'};
const colors={red:'红色',green:'绿色',blue:'蓝色'};
const outcomeName={SOLDIER_TASKS:'完成任务',ALL_IMPOSTORS_OUT:'内鬼全部出局',ALL_SOLDIERS_OUT:'特种兵全部出局',ACTION_TIMEOUT:'行动超时',BOMB_TIMEOUT:'紧急任务超时'};
const errors={LAB_NOT_READY:'请先返回房间，让所有人准备',LAB_RUNTIME_FAILURE:'对局发生异常，已安全结束',LAB_SPY_MIN_PLAYERS:'双面间谍工程模式至少需要三人',INVALID_SPY_MODE:'双面间谍设置无效',LAB_GENERATION:'测试局已改变',SESSION_EXPIRED:'会话已过期，请返回房间',LAB_NOT_STARTED:'尚未开局',TASK_FORBIDDEN:'请靠近任务或关闭当前任务',MEETING_FORBIDDEN:'当前不可召开会议',ELIMINATION_FORBIDDEN:'距离、身份或冷却条件未满足',DEFUSE_FORBIDDEN:'请靠近紧急任务点',COMMUNICATION_FORBIDDEN:'当前无发言权限',TEXT_RATE:'发言太快',TASK_RATE:'操作太快',INPUT_RATE:'输入频率过高',VOTE_WINDOW:'投票轮次已变化，请重新选择',TASK_SESSION:'任务会话已变化，请重新打开'};
function notice(s=''){$('message').textContent=s;}
function status(s){$('connection').textContent=s;}
function name(id){return lobby?.players.find(p=>p.id===id)?.name??String(id??'').slice(0,6);}
function sec(ms){return Math.max(0,Math.ceil(ms/1000));}
function point(p){return p? p.x.toFixed(2)+' / '+p.z.toFixed(2):'—';}
function btn(text,fn,disabled=false,cls=''){const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.className=cls;b.addEventListener('click',fn);return b;}
function paragraph(text){const p=document.createElement('p');p.textContent=text;return p;}
function line(text,control){const div=document.createElement('div');div.className='line';const span=document.createElement('span');span.textContent=text;div.append(span);if(control)div.append(control);return div;}
function keyed(id,key,make){if(renderKeys.get(id)===key)return;renderKeys.set(id,key);$(id).replaceChildren(...make());}
function selectOptions(id,players){
  const select=$(id),value=select.value;
  const key=JSON.stringify(players.map(p=>[p.id,p.name]));
  keyed(id,key,()=>players.map(p=>{const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;return opt;}));
  if(players.some(p=>p.id===value))select.value=value;
}
async function api(path,body,{signal,timeout=3500}={}){
  if(!token)throw Object.assign(new Error('请返回房间创建或加入'),{status:401});
  const headers={Authorization:'Bearer '+token};if(body!==undefined)headers['Content-Type']='application/json';
  const r=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),signal:signal??AbortSignal.timeout(timeout),cache:'no-store'});
  const data=await r.json();
  if(!r.ok)throw Object.assign(new Error(errors[data.error]??data.error??'请求失败'),{status:r.status,code:data.error});
  return data;
}
function halt(){prediction.stop();keys.clear();movePointer=null;lookPointer=null;moveOrigin=null;input.stop();$('move-value').textContent='0 / 0';}
function closeStream(){const c=stream;stream=null;connected=false;const socket=activeSocket;activeSocket=null;c?.abort();socket?.close();if(voiceClient||voiceBusy)void stopVoice();}
function resetState(){fence.invalidate();renderKeys.clear();socketFailedGeneration=0;closeMobileHud();monitorRecord=null;void stopVoice();closeStream();snapshots.reset();prediction.clear();selectedWire=-1;taskKey='';meterCheckKey='';lastFrameAt=0;halt();}
function pageCurrent(ticket=fence.ticket()){return fence.current(ticket,{hidden:document.hidden,disposed});}
function fresh(){return freshLabFrame(snapshots.latest,lobby,{connected,now:performance.now(),receivedAt:lastFrameAt,hidden:document.hidden,disposed,replaced:fence.replaced});}
function markReplaced(generation){
  if(fence.replaced)return;
  replacedGeneration=generation;fence.replace();connected=false;monitorRecord=null;closeMobileHud();halt();void stopVoice();render();status('此会话已在其他连接打开');notice('此页面已停止操作，请返回房间或手动刷新页面重新连接');
}
function accept(frame){
  if(!pageCurrent()||!matchesLabFrame(frame,lobby))return false;
  const old=snapshots.latest,changed=snapshots.push(frame,performance.now());
  if(!changed)return false;
  lastFrameAt=performance.now();input.sync(frame);prediction.sync(frame,lastFrameAt);
  const current=frame.state.round;
  if(old&&(old.generation!==frame.generation||old.state.round.phase!==current.phase||old.state.round.self.alive!==current.self.alive))halt();
  if(current.phase!=='ACTION'||!current.self.alive||current.activeTask||current.activeDefuse||frame.state.passage?.inside)halt();
  if(!monitorVisible(frame,monitorRecord))monitorRecord=null;
  connected=true;status(activeSocket?.ready?'已连接 · Socket.IO':'已连接 · HTTP');render();return true;
}
async function fetchLobby(){
  if(lobbyBusy||!pageCurrent()||!token)return;lobbyBusy=true;const ticket=fence.ticket();
  try{
    const next=await api('state');
    if(!pageCurrent(ticket))return;
    if(!next.lab){notice('工程测试未启用，请返回房间');return;}
    if(lobby&&next.lab.generation!==lobby.lab.generation&&snapshots.latest?.generation!==next.lab.generation)resetState();
    lobby=next;
    if(next.lab.active){if(next.lab.generation!==replacedGeneration&&(!stream||streamGeneration!==next.lab.generation))void openStream(next.lab.generation);}
    else if(snapshots.latest||stream)resetState();
    render();
  }catch(e){if(!pageCurrent(ticket))return;status('连接中断');if(e.status===401){resetState();lobby=null;}notice(e.message);render();}
  finally{lobbyBusy=false;}
}
async function pollState(){
  if(pollBusy||!pageCurrent()||!lobby?.lab?.active)return;pollBusy=true;
  const generation=lobby.lab.generation,ticket=fence.ticket();
  try{const frame=await api('lab/state');if(pageCurrent(ticket)&&lobby?.lab?.active&&lobby.lab.generation===generation)accept(frame);}
  catch(e){if(!pageCurrent(ticket))return;if(e.code==='LAB_NOT_STARTED'||e.code==='LAB_GENERATION')void fetchLobby();else if(e.status===401){resetState();notice(e.message);}}
  finally{pollBusy=false;}
}
async function openStream(generation){
  if(!pageCurrent()||!token||generation!==lobby?.lab?.generation)return;closeStream();
  const c=new AbortController();stream=c;streamGeneration=generation;let last=performance.now(),ownedSocket=null,socketAttempt=false,socketEndCode=null;
  const watch=setInterval(()=>{if(stream!==c||c.signal.aborted)return;if(performance.now()-last>3000){if(socketAttempt){socketFailedGeneration=generation;if(ownedSocket)ownedSocket.close();else c.abort();}else c.abort();}},500);
  try{
    if(lobby?.lab?.realtime&&socketFailedGeneration!==generation){
      socketAttempt=true;
      try{
        const module=await import('/socket-bundle.js');
        if(stream!==c||c.signal.aborted)return;
        await new Promise(resolve=>{
          const end=()=>{c.signal.removeEventListener('abort',end);resolve();};
          c.signal.addEventListener('abort',end,{once:true});
          ownedSocket=module.createLabSocket({token,generation,onFrame:frame=>{
            if(stream!==c||c.signal.aborted)return;
            last=performance.now();accept(frame);status('已连接 · Socket.IO');
          },onClose:code=>{socketEndCode=code;if(stream===c){connected=false;halt();if(voiceClient||voiceBusy)void stopVoice();if(code==='TRANSPORT_REPLACED')markReplaced(generation);}end();}});
          activeSocket=ownedSocket;
        });
      }catch{/* The optional bundle may be unavailable. */}
      socketAttempt=false;if(activeSocket===ownedSocket)activeSocket=null;ownedSocket?.close();
      if(stream!==c||c.signal.aborted)return;
      if(socketEndCode==='TRANSPORT_REPLACED'){markReplaced(generation);return;}
      // Never queue stale actions for a later reconnect. Keep the same
      // generation but fall back to the authenticated HTTP transport.
      socketFailedGeneration=generation;connected=false;halt();last=performance.now();
      status('Socket.IO 中断，切换 HTTP');
    }
    const r=await fetch('/api/lab/stream',{headers:{Authorization:'Bearer '+token},signal:c.signal,cache:'no-store'});
    if(!r.ok||!r.body||!r.headers.get('content-type')?.startsWith('application/x-ndjson'))throw Error('STREAM_UNAVAILABLE');
    const parser=new StreamParser(),reader=r.body.getReader();
    while(stream===c&&!disposed){
      const {value,done}=await reader.read();if(done)break;if(stream!==c)break;
      for(const f of parser.push(value)){
        last=performance.now();
        if(f.type==='state'&&f.state.generation===generation)accept(f.state);
        if(f.type==='error'){if(f.code==='TRANSPORT_REPLACED')markReplaced(generation);throw Error(f.code);}
      }
    }
  }catch{/* polling fallback */}
  finally{clearInterval(watch);c.abort();if(activeSocket===ownedSocket)activeSocket=null;ownedSocket?.close();if(stream===c){stream=null;connected=false;halt();if(voiceClient||voiceBusy)void stopVoice();if(pageCurrent()){status('正在重连');void pollState();}}}
}
async function control(type){
  if(commandBusy||!pageCurrent()||!lobby?.lab||lobby.host!==lobby.self.id||!['LAB_START','LAB_RESET'].includes(type)||type==='LAB_START'&&lobby.lab.active||type==='LAB_RESET'&&(!lobby.lab.active||!fresh()))return;
  const ticket=fence.ticket();commandBusy=true;render();
  try{
    const body={type};
    if(type==='LAB_START'){body.generation=lobby.lab.generation;body.suite=$('lab-suite').value;body.exileMode=$('exile-mode').value;const spy=$('spy-mode').value;if(spy==='ON'||spy==='OFF')body.spyMode=spy==='ON';}
    if(type==='LAB_RESET')body.generation=snapshots.latest?.generation??lobby.lab.generation;
    const result=await api('lab/command',body);
    if(!pageCurrent(ticket))return;
    // Both start and reset change the generation; wait for the authoritative
    // lobby projection before accepting any new match frame.
    resetState();notice();await fetchLobby();
  }catch(e){if(pageCurrent(ticket)){notice(e.message);void fetchLobby();}}
  finally{commandBusy=false;render();}
}
async function action(message){
  const latest=snapshots.latest;
  if(commandBusy||!fresh())return false;
  const ticket=fence.ticket();halt();commandBusy=true;
  const envelope={type:'LAB_ACTION',generation:latest.generation,seq:latest.lastSequence+1,message};
  try{
    let result;
    try{result=activeSocket?.ready?await activeSocket.request('action',envelope):await api('lab/command',envelope);}catch(e){if(e.status||!pageCurrent(ticket)||lobby?.lab?.generation!==envelope.generation)throw e;result=await api('lab/command',envelope);}
    if(!pageCurrent(ticket)||lobby?.lab?.generation!==envelope.generation||!matchesLabFrame(result,lobby))return false;
    accept(result);
    if(message.type==='MONITOR'){const record=monitorSnapshot(result,result.ack);monitorRecord=monitorVisible(snapshots.latest,record)?record:null;}
    notice();return true;
  }catch(e){if(pageCurrent(ticket)){notice(e.message);await pollState();}return false;}
  finally{commandBusy=false;render();}
}
function movable(){const f=snapshots.latest,r=f?.state.round;return fresh()&&performance.now()-lastFrameAt<1000&&r?.phase==='ACTION'&&r.self.alive&&!r.activeTask&&!r.activeDefuse&&!f.state.passage?.inside;}
function samplePresentation(now){
  const sample=snapshots.sample(now);if(!sample)return null;
  const self=prediction.sample(now,input.intent,movable()&&!commandBusy);
  return self&&self.id===sample.self.id?{...sample,self}:sample;
}
function setMove(x,z){if(!movable()||commandBusy)return;input.move(x,z);$('move-value').textContent=x.toFixed(2)+' / '+z.toFixed(2);}
function keyMove(){const x=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),z=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));setMove(x,z);}
const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e']);
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if(!movementKeys.has(k)||e.target.closest?.('input,textarea,select')||!movable()||commandBusy||hudUnmount)return;
  e.preventDefault();if(k==='q'||k==='e'){input.turn(k==='q'?-.08:.08);return;}keys.add(k);keyMove();
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(keys.delete(k))keyMove();});
$('move-pad').addEventListener('pointerdown',e=>{
  if(movePointer!==null||!movable())return;movePointer=e.pointerId;moveOrigin={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);setMove(0,0);
});
$('move-pad').addEventListener('pointermove',e=>{
  if(movePointer!==e.pointerId||!moveOrigin||!movable())return;
  const v=joystickVector(e.clientX-moveOrigin.x,e.clientY-moveOrigin.y,44);setMove(v.x,v.z);
});
function endMove(e){if(e.pointerId===movePointer){movePointer=null;moveOrigin=null;input.stop();$('move-value').textContent='0 / 0';}}
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('move-pad').addEventListener(event,endMove);
$('look-pad').addEventListener('pointerdown',e=>{if(lookPointer!==null||!movable())return;lookPointer=e.pointerId;lookX=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);});
$('look-pad').addEventListener('pointermove',e=>{
  if(e.pointerId!==lookPointer||!movable())return;const delta=(e.clientX-lookX)*.012;lookX=e.clientX;input.turn(delta);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('look-pad').addEventListener(event,e=>{if(lookPointer===e.pointerId)lookPointer=null;});
async function pump(){
  if(!movable())return;
  const packet=input.next();if(!packet)return;const ticket=fence.ticket();
  try{if(activeSocket?.ready)await activeSocket.request('input',packet,1000);else await api('lab/input',packet,{timeout:1000});input.settle(packet);}
  catch(e){const current=pageCurrent(ticket)&&lobby?.lab?.generation===packet.generation;input.settle(packet,{retry:current&&(!e.status||e.status===429)});if(!current)return;if(e.code==='LAB_GENERATION')void fetchLobby();if(!e.status){halt();connected=false;status('输入重连');}}
}
function taskStep(kind,s,act){
  const r=snapshots.latest?.state.round,message=taskCommand(r,s.sessionId,s.seq,act);
  if(message&&!commandBusy)void action(message);
}
function latestTaskStep(act){
  const active=activeChallenge(snapshots.latest?.state.round);
  if(active)taskStep(active.type,active.session,act);
}
function serverDisplayTime(){
  const at=snapshots.latest?.state.spatial.at??0;
  return at+Math.min(250,Math.max(0,performance.now()-lastFrameAt));
}
function renderTask(r){
  const active=activeChallenge(r),s=active?.session,type=active?.type;
  $('task-panel').hidden=!s;
  if(!s){selectedWire=-1;taskKey='';return;}
  if(taskKey!==s.sessionId){taskKey=s.sessionId;selectedWire=-1;}
  const c=s.challenge,send=act=>taskStep(type,s,act);
  $('task-title').textContent=taskName(type)+' · 工程夹具';
  $('cancel-task').disabled=commandBusy;
  const key=JSON.stringify([s.sessionId,s.seq,selectedWire,commandBusy]);
  if(type==='WIRE'){
    keyed('challenge',key,()=>{
      const g=document.createElement('div');g.className='grid';
      for(let i=0;i<c.left.length;i++){
        g.append(btn((colors[c.left[i]]??c.left[i])+(c.links[i]!==null?' · 已连':''),()=>{selectedWire=i;render();},commandBusy,'wire-'+c.left[i]+(selectedWire===i?' selected':'')+(c.links[i]!==null?' wire-linked':'')));
        g.append(btn(colors[c.right[i]]??c.right[i],()=>{if(selectedWire<0)return;const left=selectedWire;selectedWire=-1;send({type:'CONNECT',left,right:i});},commandBusy||selectedWire<0,'wire-'+c.right[i]));
      }
      const result=[paragraph('选择左侧和右侧同色端点。'),g];
      if(c.allowDisconnect&&selectedWire>=0&&c.links[selectedWire]!==null)result.push(btn('断开所选电线',()=>send({type:'DISCONNECT',left:selectedWire}),commandBusy,'secondary'));
      return result;
    });
  }else if(type==='PASSWORD'){
    keyed('challenge',key,()=>{
      const clue=paragraph(c.clues.join(' · ')),entry=paragraph('输入：'+(c.entry.join(' ')||'—')+'　尝试 '+c.attempts);
      const g=document.createElement('div');g.className='task-grid-three';
      c.digits.forEach((d,i)=>g.append(btn(d,()=>send({type:'DIGIT',index:i}),commandBusy||c.entry.includes(d)||c.entry.length===3)));
      const controls=document.createElement('div');controls.className='row';
      controls.append(btn('清空',()=>send({type:'CLEAR'}),commandBusy||!c.entry.length,'secondary'));
      if(c.submitMode==='CONFIRM')controls.append(btn('确认',()=>send({type:'CONFIRM'}),commandBusy||c.entry.length!==3));
      return [clue,entry,g,controls];
    });
  }else if(type==='PIPE'){
    keyed('challenge',key,()=>{
      const g=document.createElement('div');g.className='task-grid-three pipe-grid';
      const glyph={1:'↑',2:'→',4:'↓',8:'←'};
      c.grid.forEach((mask,i)=>{
        const ports=pipePorts(mask);
        const prefix=i===c.entry*3?'入口 · ':i===c.exit*3+2?'出口 · ':'';
        const button=btn(prefix+(ports.map(p=>glyph[p]).join(' ')||'空'),()=>send({type:'ROTATE',index:i}),commandBusy||!ports.length,'secondary');
        button.setAttribute('aria-label','第 '+(Math.floor(i/3)+1)+' 行第 '+(i%3+1)+' 列，'+prefix+ports.map(p=>glyph[p]).join(' '));g.append(button);
      });
      return [paragraph('点按旋转管件，连接入口与出口。'),g];
    });
  }else if(type==='BUG_SEARCH'){
    keyed('challenge',key,()=>{
      const g=document.createElement('div');g.className='task-grid-three';
      c.objects.forEach((id,i)=>g.append(btn('玩偶 '+(i+1)+(c.checked.includes(id)?' · 已检查':''),()=>send({type:'SEARCH',object:id}),commandBusy||c.checked.includes(id),'secondary')));
      return [paragraph('逐个检查玩偶，寻找隐藏物。'),g];
    });
  }else if(type==='MOTOR'){
    keyed('challenge','motor:'+s.sessionId,()=>{
      const output=document.createElement('p');output.id='motor-value';
      const progress=document.createElement('progress');progress.id='motor-bar';progress.max=1;
      const stop=btn('停止当前转盘',()=>{const a=activeChallenge(snapshots.latest?.state.round);if(a?.type==='MOTOR'&&a.session.sessionId===s.sessionId)taskStep(a.type,a.session,{type:'STOP',ring:a.session.challenge.index});});stop.id='motor-stop';
      return [paragraph('在目标角度停止，依次完成三个转盘。'),output,progress,stop];
    });
    const ring=c.rings[c.index];
    if(ring){
      const phase=motorPhase(ring,c.start,serverDisplayTime());
      $('motor-bar').value=phase;$('motor-value').textContent='转盘 '+(c.index+1)+'/3 · 当前 '+Math.round(phase*360)+'° · 目标 '+Math.round(ring.target*360)+'° ±'+Math.round(ring.tolerance*360)+'° · 失误 '+c.misses;
    }
    $('motor-stop').disabled=commandBusy||!ring;
  }else if(type==='ARCHIVE'){
    keyed('challenge',key,()=>{
      const g=document.createElement('div');g.className='archive-sliders';
      c.values.forEach((value,index)=>{
        const label=document.createElement('label');label.textContent='锁 '+(index+1)+' · '+(Math.abs(value-c.center)<=c.tolerance?'已对齐':'待对齐');
        const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.value=String(value);slider.disabled=commandBusy;slider.setAttribute('aria-label','档案锁 '+(index+1));
        slider.addEventListener('change',()=>send({type:'SLIDE',index,value:Number(slider.value)}));label.append(slider);g.append(label);
      });
      return [paragraph('将四个门锁滑至中间刻度。'),g];
    });
  }else if(type==='BOMB_DEFUSE'){
    keyed('challenge','meter:'+s.sessionId,()=>{
      const output=document.createElement('p');output.id='meter-value';
      const progress=document.createElement('progress');progress.id='meter-bar';progress.max=1;
      const tap=btn('点击维持光标',()=>{const a=activeChallenge(snapshots.latest?.state.round);if(a?.type==='BOMB_DEFUSE'&&a.session.sessionId===s.sessionId)taskStep(a.type,a.session,{type:'TAP'});});tap.id='meter-tap';
      return [output,progress,tap];
    });
    const d=displayMeter(c,serverDisplayTime());
    $('meter-bar').value=d.value;$('meter-value').textContent='目标 '+Math.round(d.lo*100)+'–'+Math.round(d.hi*100)+'% · 当前 '+Math.round(d.value*100)+'% · 服务端确认 '+Math.floor(d.confirmedDwell)+' / '+d.requiredDwell+' ms';
    $('meter-tap').disabled=commandBusy;
  }
}
function currentVoicePolicy(){
  return voicePolicyForFrame(snapshots.latest,lobby,{connected,hidden:document.hidden,disposed,now:performance.now(),receivedAt:lastFrameAt,replacedGeneration});
}
function voiceStatus(text){$('voice-status').textContent=text;voiceButtons();}
function voiceButtons(){
  const p=currentVoicePolicy();
  $('voice-panel').hidden=!p;
  $('voice-toggle').disabled=voiceBusy||!!voiceClosing||!p;
  $('voice-toggle').textContent=voiceClient?.enabled?'关闭语音':'启用语音';
  $('voice-mic').disabled=voiceBusy||!p?.publish||!voiceClient?.enabled||voiceClient.microphone;
  $('voice-mic').textContent=voiceClient?.microphone?'麦克风已开启':'开启麦克风';
}
async function stopVoice(){
  ++voiceAttempt;const c=voiceClient;voiceClient=null;
  if(c){const closing=Promise.resolve(c.disable()).catch(()=>{});voiceClosing=closing;voiceButtons();await closing;if(voiceClosing===closing)voiceClosing=null;}
  voiceButtons();
}
function syncVoice(){
  const p=currentVoicePolicy();
  if(!p){if(voiceClient||voiceBusy)void stopVoice();voiceButtons();return;}
  if(voiceClient)try{voiceClient.update(p);}catch(e){voiceStatus(e.message);void stopVoice();}
  voiceButtons();
}
async function toggleVoice(){
  if(voiceBusy||voiceClosing)return;voiceBusy=true;voiceButtons();
  const attempt=++voiceAttempt;
  try{
    if(voiceClient?.enabled){await stopVoice();return;}
    const p=currentVoicePolicy();if(!p)return;
    const module=await import('/voice-bundle.js');
    if(attempt!==voiceAttempt||document.hidden||!currentVoicePolicy())return;
    voiceClient=module.createBrowserVoice({call:body=>api('lab/voice',body),audioRoot:$('voice-audio'),notify:voiceStatus});
    voiceClient.update(currentVoicePolicy());await voiceClient.enable();
  }catch(e){voiceStatus(e.message);await stopVoice();}
  finally{voiceBusy=false;voiceButtons();}
}
async function startVoiceMic(){
  if(voiceBusy||!voiceClient?.enabled||!currentVoicePolicy()?.publish)return;
  voiceBusy=true;voiceButtons();
  try{await voiceClient.startMicrophone();}catch(e){voiceStatus(e.message);}
  finally{voiceBusy=false;voiceButtons();}
}
function render(){
  const f=snapshots.latest,blocked=!pageCurrent(),active=!fence.replaced&&matchesLabFrame(f,lobby),live=fresh();
  $('waiting').hidden=active;$('game').hidden=!active;$('game').inert=!live;
  $('refresh').disabled=blocked;$('mobile-hud-open').disabled=!live||hudOpening;
  $('room-title').textContent=lobby?'房间 '+lobby.code:'未连接房间';
  const reason=lastLabEndMessage(lobby?.lab);
  $('last-lab-end').hidden=!reason;$('last-lab-end').textContent=reason??'';
  $('room-detail').textContent=lobby?lobby.players.map(p=>p.name+' '+(p.ready?'已准备':'未准备')+(p.connected?'':' · 离线')).join(' / '):'请先创建或加入房间';
  $('start').disabled=blocked||commandBusy||!lobby||lobby.lab.active||lobby.host!==lobby.self.id||lobby.players.length<2||!lobby.players.every(p=>p.ready&&p.connected);
  if(($('lab-suite').value==='EXTENDED'||$('spy-mode').value==='ON')&&lobby?.players.length<3)$('start').disabled=true;
  $('lab-suite').disabled=blocked||commandBusy||!lobby||lobby.host!==lobby.self.id||!!lobby.lab.active;
  $('exile-mode').disabled=$('lab-suite').disabled;$('spy-mode').disabled=$('lab-suite').disabled;
  syncVoice();if(!active)return;
  const {round:r,spatial,nearby,navigation,communication:c,bodies}=f.state,a=auxiliaryControls(f),actionPhase=r.phase==='ACTION'&&r.self.alive&&!a.inside;
  const sample=snapshots.sample(performance.now());
  $('identity').textContent=(roleName[r.self.role]??r.self.role)+(r.self.promoted?' · 已晋升':'')+(r.self.alive?' · 存活':' · 已淘汰');
  $('phase').textContent=(phaseName[r.phase]??r.phase)+' · '+({FULL:'六类常规任务',EXTENDED:'扩展技能',QUICK:'快速'}[f.suite]??'快速')+' · '+exileModeName(f.exileMode)+(f.spyMode?' · 双面间谍':'');$('clock').textContent='行动 '+sec(r.remaining)+' 秒';$('progress').textContent='任务 '+r.progress.completed+'/'+r.progress.total;
  const exile=connected&&performance.now()-lastFrameAt<1200&&r.phase!=='MEETING'?exileNotice(f.exileMode,r.lastExile,lobby.players):null;
  $('exile-result').hidden=!exile;$('exile-result').textContent=exile??'';
  $('reset').hidden=lobby.host!==lobby.self.id;$('reset').disabled=commandBusy||!live;
  $('action').hidden=!actionPhase;$('position').textContent='本人坐标 X/Z：'+point(spatial.self.position);
  $('look-value').textContent=Math.round(spatial.self.yaw*180/Math.PI)+'°';
  const other=sample?.others??[];
  const canEliminate=actionPhase&&!r.activeTask&&!r.activeDefuse&&(r.self.role==='IMPOSTOR'||r.self.promoted)&&spatial.at>=r.self.readyAt;
  keyed('visible',JSON.stringify([other.map(p=>p.id),canEliminate,a.fire,commandBusy]),()=>other.length?other.map(p=>{
    const actions=document.createElement('div');actions.className='row';
    if(canEliminate)actions.append(btn('淘汰',()=>void action({type:'ELIMINATE',target:p.id}),commandBusy,'secondary'));
    if(a.fire.includes(p.id))actions.append(btn('使用手枪',()=>void action({type:'FIRE_PISTOL',target:p.id}),commandBusy,'secondary'));
    const row=line('',actions.children.length?actions:null);row.dataset.player=p.id;return row;
  }):[paragraph('无可见玩家')]);
  for(const row of $('visible').children){const p=other.find(x=>x.id===row.dataset.player);if(p)row.firstElementChild.textContent=name(p.id)+' · '+point(p.position);}
  keyed('bodies',JSON.stringify([bodies.map(p=>[p.id,point(p.position),name(p.id)]),a.discover,actionPhase,commandBusy]),()=>bodies.length?bodies.map(p=>{
    const actions=document.createElement('div');actions.className='row';
    if(a.discover.includes(p.id))actions.append(btn('查证资格',()=>void action({type:'DISCOVER_BODY',bodyId:p.id}),commandBusy,'secondary'));
    actions.append(btn('报告',()=>void action({type:'MEET',kind:'REPORT',bodyId:p.id}),!actionPhase||commandBusy));
    return line(name(p.id)+' · '+point(p.position),actions);
  }):[paragraph('无可见盒子')]);
  const skillKey=JSON.stringify([actionPhase,nearby?.hall,r.self.role,r.self.promoted,r.sabotage?.bomb?.pending,r.sabotage?.cooldownMs===0,r.sabotage?.smokeMs>0]);
  keyed('skills',skillKey,()=>{const nodes=[];if(actionPhase){if(nearby?.hall)nodes.push(btn('紧急会议',()=>void action({type:'MEET',kind:'HALL'})));if(r.self.role==='IMPOSTOR'||r.self.promoted){nodes.push(btn('炸弹',()=>void action({type:'SABOTAGE',kind:'BOMB'}),r.sabotage?.cooldownMs!==0),btn('烟雾',()=>void action({type:'SABOTAGE',kind:'SMOKE'}),r.sabotage?.cooldownMs!==0));}}return nodes;});
  keyed('objectives',JSON.stringify(navigation),()=>navigation?[paragraph('会议点 '+point(navigation.hall)),...navigation.tasks.map(t=>paragraph(taskName(r.tasks.find(x=>x.id===t.id)?.type)+' · '+point(t.position))),...navigation.bombs.map(b=>paragraph('紧急点 '+b.id+' · '+point(b.position)))]:[]);
  keyed('tasks',JSON.stringify([r.tasks,nearby?.tasks,r.activeTask?.sessionId,r.activeDefuse?.sessionId,actionPhase]),()=>r.tasks.length?r.tasks.map(t=>line(taskName(t.type)+(t.completed?' · 完成':''),!t.completed?btn('执行',()=>{halt();void action({type:'BEGIN_TASK',taskId:t.id});},!actionPhase||!nearby?.tasks.includes(t.id)||!!r.activeTask||!!r.activeDefuse):null)):[paragraph('无个人任务')]);
  keyed('bombs',JSON.stringify([r.sabotage?.bomb?.pending,nearby?.bombs,r.activeTask?.sessionId,r.activeDefuse?.sessionId,r.self.role,actionPhase]),()=>(r.sabotage?.bomb?.pending??[]).map(id=>line('紧急点 '+id,r.self.role==='SOLDIER'?btn('解除',()=>{halt();void action({type:'BEGIN_DEFUSE',point:id});},!actionPhase||!nearby?.bombs.includes(id)||!!r.activeTask||!!r.activeDefuse):null)));
  if(r.sabotage?.bomb)$('progress').textContent+=' · 紧急 '+sec(r.sabotage.bomb.remainingMs)+' 秒';
  $('passage-panel').hidden=r.phase!=='ACTION'||(!a.inside&&!f.state.passage);
  const passage=f.state.passage;
  $('passage-status').textContent=a.inside?'通道内 · '+sec(passage.expiresAt-spatial.at)+' 秒后返回入口':passage?.cooldownMs>0?'冷却 '+sec(passage.cooldownMs)+' 秒':'靠近入口后可进入';
  keyed('passage-actions',JSON.stringify([a.entry,a.exit,commandBusy]),()=>[
    ...a.entry.map(node=>btn('进入 '+node,()=>{halt();void action({type:'ENTER_PASSAGE',node});},commandBusy)),
    ...a.exit.map(node=>btn('前往 '+node,()=>void action({type:'EXIT_PASSAGE',node}),commandBusy))
  ]);
  $('aux-panel').hidden=f.suite!=='EXTENDED'||!r.self.alive||r.phase==='ENDED';
  keyed('aux-actions',JSON.stringify([a.monitor,a.pickup,a.inspect,r.pistol?.held,r.inspection?.credits,commandBusy]),()=>{
    const nodes=[];
    if(a.monitor)nodes.push(btn('查看监控人数',()=>void action({type:'MONITOR'}),commandBusy));
    if(a.pickup)nodes.push(btn('领取手枪（测试）',()=>void action({type:'PICKUP_PISTOL'}),commandBusy));
    if(r.pistol?.held)nodes.push(paragraph('已领取一次性道具，请选择可见目标。'));
    if(r.inspection?.credits>0)nodes.push(paragraph('剩余查证 '+r.inspection.credits+' 次'));
    nodes.push(...a.inspect.map(id=>btn('查证 '+name(id),()=>void action({type:'INSPECT',target:id}),commandBusy)));
    return nodes;
  });
  if(!connected||document.hidden||!monitorVisible(f,monitorRecord))monitorRecord=null;
  keyed('monitor-result',JSON.stringify(monitorRecord),()=>monitorRecord?[paragraph('监控快照（仅区域人数）'),...monitorRecord.counts.map(p=>line(p.id,String(p.count)))]:[]);
  keyed('inspection-result',JSON.stringify(r.inspection?.results??[]),()=>(r.inspection?.results??[]).map(p=>paragraph('私人查证：'+name(p.id)+' · '+(roleName[p.result]??p.result))));
  renderTask(r);
  $('meeting').hidden=r.phase!=='MEETING';const m=r.meeting;
  $('meeting-status').textContent=m?(m.phase==='SPEECH'?'发言：'+name(m.speaker):'投票')+' · '+sec(m.deadline-spatial.at)+' 秒':'已淘汰，不参加活人会议';
  const vote=target=>{if(fresh()&&currentVote(snapshots.latest,{generation:f.generation,deadline:m?.deadline,target}))void action({type:'VOTE',target,voteDeadline:m.deadline});};
  keyed('votes',JSON.stringify([f.generation,m?.deadline,m?.phase,m?.voted,m?.voters,m?.ownVote,commandBusy,live]),()=>m?.phase==='VOTE'?m.voted?[paragraph('已投票：'+(m.ownVote?name(m.ownVote):'弃权'))]:[...m.voters.filter(id=>id!==r.self.id).map(id=>btn(name(id),()=>vote(id),commandBusy||!live)),btn('弃权',()=>vote(null),commandBusy||!live,'secondary')]:[]);
  $('result').hidden=r.phase!=='ENDED';$('outcome').textContent=r.outcome?(roleName[r.outcome.winner]??r.outcome.winner)+' 胜利 · '+(outcomeName[r.outcome.reason]??r.outcome.reason):'';
  $('communication-status').textContent=c?.canPublish?'允许文字发言':'当前无文字发言权限';$('text').disabled=!c?.canPublish;$('send-text').disabled=!c?.canPublish;
  keyed('messages',JSON.stringify(c?.messages??[]),()=>(c?.messages??[]).map(m=>paragraph(name(m.from)+'：'+m.text)));
  selectOptions('note-target',lobby.players.filter(p=>p.id!==r.self.id));
  keyed('notes',JSON.stringify(c?.notes??[]),()=>(c?.notes??[]).map(n=>paragraph(name(n.target)+'：'+n.text)));
}
function closeMobileHud(){
 ++hudAttempt;const dispose=hudUnmount;hudUnmount=null;
 try{dispose?.();}finally{
  $('mobile-hud-root').hidden=true;
  document.querySelector('header.top').inert=false;document.querySelector('body > main').inert=false;
  if(dispose){halt();void pump();if(!document.hidden)$('mobile-hud-open').focus();}
 }
}
async function openMobileHud(){
 if(hudUnmount||hudOpening||!fresh())return;
 const attempt=++hudAttempt;hudOpening=true;render();
 try{
  const module=await import('/client-bundle.js');
  if(attempt!==hudAttempt||!fresh())return;
  halt();
  const root=$('mobile-hud-root');root.hidden=false;
  document.querySelector('header.top').inert=true;document.querySelector('body > main').inert=true;
  hudUnmount=module.mountMobileHud(root,{
   read:()=>{
    const f=snapshots.latest,frame=pageCurrent()&&matchesLabFrame(f,lobby)?f:null;
    return {frame,sample:frame?samplePresentation(performance.now()):null,context:{connected:fresh(),now:performance.now(),receivedAt:lastFrameAt,busy:commandBusy,players:lobby?.players??[]},monitor:monitorVisible(frame,monitorRecord)?monitorRecord:null,message:$('message').textContent,voice:{available:!!currentVoicePolicy(),busy:voiceBusy||!!voiceClosing,enabled:!!voiceClient?.enabled,microphone:!!voiceClient?.microphone,status:$('voice-status').textContent}};
   },
   dispatch:message=>action(message),move:(x,z)=>setMove(x,z),turn:delta=>{if(movable()&&!commandBusy)input.turn(delta);},stop:()=>{halt();void pump();},toggleVoice:()=>void toggleVoice(),startVoiceMic:()=>void startVoiceMic(),stopVoice:()=>void stopVoice(),resumeAudio:()=>{for(const audio of $('voice-audio').querySelectorAll('audio'))void audio.play().catch(()=>voiceStatus('音频仍不可播放'));},close:closeMobileHud
  });root.focus();
 }catch(e){closeMobileHud();notice('新版 HUD 尚未构建或加载失败：'+e.message);}
 finally{hudOpening=false;render();}
}
$('mobile-hud-open').addEventListener('click',()=>void openMobileHud());
$('voice-toggle').addEventListener('click',()=>void toggleVoice());
$('voice-mic').addEventListener('click',()=>void startVoiceMic());
$('lab-suite').addEventListener('change',render);
$('exile-mode').addEventListener('change',render);
$('spy-mode').addEventListener('change',render);
$('start').addEventListener('click',()=>void control('LAB_START'));
$('reset').addEventListener('click',()=>void control('LAB_RESET'));
$('refresh').addEventListener('click',()=>void fetchLobby());
$('cancel-task').addEventListener('click',()=>{const active=activeChallenge(snapshots.latest?.state.round);if(active)void action({type:'CANCEL_TASK',sessionId:active.session.sessionId});});
$('text-form').addEventListener('submit',async e=>{e.preventDefault();const c=snapshots.latest?.state.communication,field=$('text'),draft=field.value,text=draft.trim();if(!c?.canPublish||!text||!fresh())return;const ticket=fence.ticket();if(await action({type:'TEXT',epoch:c.epoch,text})&&pageCurrent(ticket)&&field.value===draft)field.value='';});
$('note-form').addEventListener('submit',e=>{e.preventDefault();const target=$('note-target').value;if(target)void action({type:'NOTE',target,text:$('note').value});});
setInterval(()=>{if(!document.hidden){void fetchLobby();if(!stream)void pollState();if(currentVoicePolicy()&&voiceClient?.enabled)void voiceClient.refresh();else if(voiceClient||voiceBusy&&!currentVoicePolicy())void stopVoice();}},1000);
setInterval(()=>void pump(),67);
setInterval(()=>{if(!document.hidden){if(!fence.replaced&&performance.now()-lastFrameAt>=1200&&snapshots.latest){connected=false;halt();if(voiceClient||voiceBusy)void stopVoice();status('正在重连');}render();}},100);
setInterval(()=>{
  if(!fresh()||commandBusy)return;
  const f=snapshots.latest,cmd=meterConfirmationDue(f.state.round,serverDisplayTime());
  if(!cmd)return;
  const key=f.generation+':'+cmd.sessionId+':'+cmd.seq;
  if(meterCheckKey===key)return;
  meterCheckKey=key;
  void action(cmd).then(ok=>{if(!ok&&meterCheckKey===key)meterCheckKey='';});
},100);
document.addEventListener('visibilitychange',()=>{if(document.hidden){fence.invalidate();closeMobileHud();monitorRecord=null;halt();closeStream();void stopVoice();render();}else void fetchLobby();});
window.addEventListener('blur',()=>{halt();void pump();});
window.addEventListener('pagehide',()=>{disposed=true;fence.invalidate();closeMobileHud();monitorRecord=null;halt();closeStream();void stopVoice();});
window.addEventListener('pageshow',()=>{disposed=false;void fetchLobby();});
render();if(token)void fetchLobby();else notice('请返回房间创建或加入后再测试');

import {StreamParser} from './stream.js';
import {SnapshotBuffer,InputState,joystickVector} from './lab-client.js';
const $=id=>document.getElementById(id);
const token=sessionStorage.getItem('ssng-session');
const snapshots=new SnapshotBuffer(),input=new InputState();
let lobby=null,stream=null,streamGeneration=0,lastFrameAt=0,commandBusy=false,lobbyBusy=false,pollBusy=false,selectedWire=-1,taskKey='',movePointer=null,lookPointer=null,moveOrigin=null,lookX=0,disposed=false,connected=false;
const keys=new Set(),renderKeys=new Map();
let voiceClient=null,voiceBusy=false,voiceAttempt=0,voiceClosing=null;
const roleName={SOLDIER:'特种兵',IMPOSTOR:'内鬼',SPY:'双面间谍'};
const phaseName={ACTION:'行动',MEETING:'会议',ENDED:'已结束'};
const colors={red:'红色',green:'绿色',blue:'蓝色'};
const outcomeName={SOLDIER_TASKS:'完成任务',ALL_IMPOSTORS_OUT:'内鬼全部出局',ALL_SOLDIERS_OUT:'特种兵全部出局',ACTION_TIMEOUT:'行动超时',BOMB_TIMEOUT:'紧急任务超时'};
const errors={LAB_NOT_READY:'请先返回房间，让所有人准备',LAB_GENERATION:'测试局已改变',SESSION_EXPIRED:'会话已过期，请返回房间',LAB_NOT_STARTED:'尚未开局',TASK_FORBIDDEN:'请靠近任务或关闭当前任务',MEETING_FORBIDDEN:'当前不可召开会议',ELIMINATION_FORBIDDEN:'距离、身份或冷却条件未满足',DEFUSE_FORBIDDEN:'请靠近紧急任务点',COMMUNICATION_FORBIDDEN:'当前无发言权限',TEXT_RATE:'发言太快',TASK_RATE:'操作太快',INPUT_RATE:'输入频率过高'};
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
function halt(){keys.clear();movePointer=null;lookPointer=null;moveOrigin=null;input.stop();$('move-value').textContent='0 / 0';}
function closeStream(){const c=stream;stream=null;connected=false;c?.abort();}
function resetState(){void stopVoice();closeStream();snapshots.reset();selectedWire=-1;taskKey='';lastFrameAt=0;halt();}
function accept(frame){
  if(lobby?.lab&&frame.generation<lobby.lab.generation)return false;
  const old=snapshots.latest,changed=snapshots.push(frame,performance.now());
  if(!changed)return false;
  lastFrameAt=performance.now();input.sync(frame);
  const current=frame.state.round;
  if(old&&(old.generation!==frame.generation||old.state.round.phase!==current.phase||old.state.round.self.alive!==current.self.alive))halt();
  if(current.phase!=='ACTION'||!current.self.alive||current.activeTask||current.activeDefuse)halt();
  connected=true;status('已连接');render();return true;
}
async function fetchLobby(){
  if(lobbyBusy||disposed||document.hidden||!token)return;lobbyBusy=true;
  try{
    const next=await api('state');
    if(disposed)return;
    if(!next.lab){notice('工程测试未启用，请返回房间');return;}
    if(lobby&&next.lab.generation!==lobby.lab.generation&&snapshots.latest?.generation!==next.lab.generation)resetState();
    lobby=next;
    if(next.lab.active){if(!stream||streamGeneration!==next.lab.generation)void openStream(next.lab.generation);}
    else if(snapshots.latest||stream)resetState();
    render();
  }catch(e){status('连接中断');if(e.status===401){resetState();lobby=null;}notice(e.message);render();}
  finally{lobbyBusy=false;}
}
async function pollState(){
  if(pollBusy||disposed||document.hidden||!lobby?.lab?.active)return;pollBusy=true;
  const generation=lobby.lab.generation;
  try{const frame=await api('lab/state');if(!disposed&&lobby?.lab?.active&&lobby.lab.generation===generation)accept(frame);}
  catch(e){if(e.code==='LAB_NOT_STARTED'||e.code==='LAB_GENERATION')void fetchLobby();else if(e.status===401){resetState();notice(e.message);}}
  finally{pollBusy=false;}
}
async function openStream(generation){
  if(disposed||document.hidden||!token)return;closeStream();
  const c=new AbortController();stream=c;streamGeneration=generation;let last=performance.now();
  const watch=setInterval(()=>{if(performance.now()-last>3000)c.abort();},500);
  try{
    const r=await fetch('/api/lab/stream',{headers:{Authorization:'Bearer '+token},signal:c.signal,cache:'no-store'});
    if(!r.ok||!r.body||!r.headers.get('content-type')?.startsWith('application/x-ndjson'))throw Error('STREAM_UNAVAILABLE');
    const parser=new StreamParser(),reader=r.body.getReader();
    while(stream===c&&!disposed){
      const {value,done}=await reader.read();if(done)break;if(stream!==c)break;
      for(const f of parser.push(value)){
        last=performance.now();
        if(f.type==='state'&&f.state.generation===generation)accept(f.state);
        if(f.type==='error')throw Error(f.code);
      }
    }
  }catch{/* polling fallback */}
  finally{clearInterval(watch);c.abort();if(stream===c){stream=null;connected=false;status('正在重连');void pollState();}}
}
async function control(type){
  if(commandBusy||!lobby)return;commandBusy=true;render();
  try{
    const body={type};
    if(type==='LAB_RESET')body.generation=snapshots.latest?.generation??lobby.lab.generation;
    const result=await api('lab/command',body);
    if(result.reset)resetState();else accept(result);
    notice();await fetchLobby();
  }catch(e){notice(e.message);void fetchLobby();}
  finally{commandBusy=false;render();}
}
async function action(message){
  const latest=snapshots.latest;
  if(commandBusy||!latest||document.hidden||disposed)return;
  commandBusy=true;
  const envelope={type:'LAB_ACTION',generation:latest.generation,seq:latest.lastSequence+1,message};
  try{
    let result;
    try{result=await api('lab/command',envelope);}catch(e){if(e.status)throw e;result=await api('lab/command',envelope);}
    if(disposed||lobby?.lab?.generation!==envelope.generation)return;
    accept(result);notice();
  }catch(e){notice(e.message);await pollState();}
  finally{commandBusy=false;render();}
}
function movable(){const f=snapshots.latest,r=f?.state.round;return !disposed&&!document.hidden&&connected&&performance.now()-lastFrameAt<1000&&r?.phase==='ACTION'&&r.self.alive&&!r.activeTask&&!r.activeDefuse;}
function setMove(x,z){if(!movable())return;input.move(x,z);$('move-value').textContent=x.toFixed(2)+' / '+z.toFixed(2);}
function keyMove(){const x=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),z=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));setMove(x,z);}
const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e']);
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if(!movementKeys.has(k)||e.target.closest?.('input,textarea,select')||!movable())return;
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
  const packet=input.next();if(!packet)return;
  try{await api('lab/input',packet,{timeout:1000});input.settle(packet);}
  catch(e){input.settle(packet,{retry:!e.status||e.status===429});if(e.code==='LAB_GENERATION')void fetchLobby();if(!e.status){halt();connected=false;status('输入重连');}}
}
function taskStep(kind,s,act){void action({type:kind==='defuse'?'STEP_DEFUSE':'STEP_TASK',sessionId:s.sessionId,seq:s.seq+1,action:act});}
function renderTask(r){
  const s=r.activeDefuse??r.activeTask,kind=r.activeDefuse?'defuse':'task';
  $('task-panel').hidden=!s;
  if(!s){selectedWire=-1;taskKey='';return;}
  if(taskKey!==s.sessionId){taskKey=s.sessionId;selectedWire=-1;}
  const c=s.challenge;
  $('task-title').textContent=kind==='defuse'?'限时光标 · 工程夹具':'连接电线 · 工程夹具';
  if(Array.isArray(c.left)&&Array.isArray(c.right)){
    const key=JSON.stringify([s.sessionId,s.seq,c.links,selectedWire]);
    keyed('challenge',key,()=>{
      const g=document.createElement('div');g.className='grid';
      for(let i=0;i<c.left.length;i++){
        g.append(btn((colors[c.left[i]]??c.left[i])+(c.links[i]!==null?' · 已连':''),()=>{selectedWire=i;render();},false,'wire-'+c.left[i]+(selectedWire===i?' selected':'')+(c.links[i]!==null?' wire-linked':'')));
        g.append(btn(colors[c.right[i]]??c.right[i],()=>{if(selectedWire<0)return;const left=selectedWire;selectedWire=-1;taskStep(kind,s,{type:'CONNECT',left,right:i});},selectedWire<0,'wire-'+c.right[i]));
      }
      return [paragraph('先选择左侧，再选择右侧同色端点。'),g];
    });
  }else if(Number.isFinite(c.value)&&Number.isInteger(c.slot)){
    keyed('challenge','meter:'+s.sessionId,()=>{
      const output=document.createElement('p');output.id='meter-value';
      const progress=document.createElement('progress');progress.id='meter-bar';progress.max=1;
      const tap=btn('点击维持光标',()=>{const a=snapshots.latest?.state.round.activeDefuse;if(a)taskStep('defuse',a,{type:'TAP'});});
      return [output,progress,tap];
    });
    $('meter-bar').value=c.value;$('meter-value').textContent='目标 '+(c.slot*25)+'–'+((c.slot+1)*25)+'% · 当前 '+Math.round(c.value*100)+'% · 停留 '+Math.floor(c.dwell)+' / '+c.dwellMs+' ms';
  }else keyed('challenge','unsupported:'+s.sessionId,()=>[paragraph('当前任务类型暂未接入客户端')]);
}
function currentVoicePolicy(){
  const f=snapshots.latest,c=f?.state.communication;
  if(!lobby?.lab?.voice||!lobby.lab.active||f?.generation!==lobby.lab.generation||!c)return null;
  return {generation:f.generation,epoch:c.epoch,publish:c.canPublish,subscribe:c.canSubscribe};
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
  if(!p){if(voiceClient)void stopVoice();voiceButtons();return;}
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
  const f=snapshots.latest,active=!!f&&!!lobby?.lab?.active&&f.generation===lobby.lab.generation;
  $('waiting').hidden=active;$('game').hidden=!active;
  $('room-title').textContent=lobby?'房间 '+lobby.code:'未连接房间';
  $('room-detail').textContent=lobby?lobby.players.map(p=>p.name+' '+(p.ready?'已准备':'未准备')+(p.connected?'':' · 离线')).join(' / '):'请先创建或加入房间';
  $('start').disabled=commandBusy||!lobby||lobby.lab.active||lobby.host!==lobby.self.id||lobby.players.length<2||!lobby.players.every(p=>p.ready&&p.connected);
  syncVoice();if(!active)return;
  const {round:r,spatial,nearby,navigation,communication:c,bodies}=f.state,actionPhase=r.phase==='ACTION'&&r.self.alive;
  const sample=snapshots.sample(performance.now());
  $('identity').textContent=(roleName[r.self.role]??r.self.role)+(r.self.alive?' · 存活':' · 已淘汰');
  $('phase').textContent=phaseName[r.phase]??r.phase;$('clock').textContent='行动 '+sec(r.remaining)+' 秒';$('progress').textContent='任务 '+r.progress.completed+'/'+r.progress.total;
  $('reset').hidden=lobby.host!==lobby.self.id;$('reset').disabled=commandBusy;
  $('action').hidden=!actionPhase;$('position').textContent='本人坐标 X/Z：'+point(spatial.self.position);
  $('look-value').textContent=Math.round(spatial.self.yaw*180/Math.PI)+'°';
  const other=sample?.others??[];
  keyed('visible',JSON.stringify([other.map(p=>p.id),actionPhase,r.self.role,r.self.promoted]),()=>other.length?other.map(p=>{const row=line('',actionPhase&&(r.self.role==='IMPOSTOR'||r.self.promoted)?btn('淘汰',()=>void action({type:'ELIMINATE',target:p.id}),false,'secondary'):null);row.dataset.player=p.id;return row;}):[paragraph('无可见玩家')]);
  for(const row of $('visible').children){const p=other.find(x=>x.id===row.dataset.player);if(p)row.firstElementChild.textContent=name(p.id)+' · '+point(p.position);}
  keyed('bodies',JSON.stringify(bodies.map(p=>[p.id,point(p.position),name(p.id)])),()=>bodies.length?bodies.map(p=>line(name(p.id)+' · '+point(p.position),btn('报告',()=>void action({type:'MEET',kind:'REPORT',bodyId:p.id})))):[paragraph('无可见盒子')]);
  const skillKey=JSON.stringify([actionPhase,nearby?.hall,r.self.role,r.self.promoted,r.sabotage?.bomb?.pending,r.sabotage?.cooldownMs===0,r.sabotage?.smokeMs>0]);
  keyed('skills',skillKey,()=>{const nodes=[];if(actionPhase){if(nearby?.hall)nodes.push(btn('紧急会议',()=>void action({type:'MEET',kind:'HALL'})));if(r.self.role==='IMPOSTOR'||r.self.promoted){nodes.push(btn('炸弹',()=>void action({type:'SABOTAGE',kind:'BOMB'}),r.sabotage?.cooldownMs!==0),btn('烟雾',()=>void action({type:'SABOTAGE',kind:'SMOKE'}),r.sabotage?.cooldownMs!==0));}}return nodes;});
  keyed('objectives',JSON.stringify(navigation),()=>navigation?[paragraph('会议点 '+point(navigation.hall)),...navigation.tasks.map(t=>paragraph('个人任务 '+point(t.position))),...navigation.bombs.map(b=>paragraph('紧急点 '+b.id+' · '+point(b.position)))]:[]);
  keyed('tasks',JSON.stringify([r.tasks,nearby?.tasks,r.activeTask?.sessionId,r.activeDefuse?.sessionId,actionPhase]),()=>r.tasks.length?r.tasks.map(t=>line((t.type==='WIRE'?'连接电线':t.type)+(t.completed?' · 完成':''),!t.completed?btn('执行',()=>{halt();void action({type:'BEGIN_TASK',taskId:t.id});},!actionPhase||!nearby?.tasks.includes(t.id)||!!r.activeTask||!!r.activeDefuse):null)):[paragraph('无个人任务')]);
  keyed('bombs',JSON.stringify([r.sabotage?.bomb?.pending,nearby?.bombs,r.activeTask?.sessionId,r.activeDefuse?.sessionId,r.self.role,actionPhase]),()=>(r.sabotage?.bomb?.pending??[]).map(id=>line('紧急点 '+id,r.self.role==='SOLDIER'?btn('解除',()=>{halt();void action({type:'BEGIN_DEFUSE',point:id});},!actionPhase||!nearby?.bombs.includes(id)||!!r.activeTask||!!r.activeDefuse):null)));
  if(r.sabotage?.bomb)$('progress').textContent+=' · 紧急 '+sec(r.sabotage.bomb.remainingMs)+' 秒';
  renderTask(r);
  $('meeting').hidden=r.phase!=='MEETING';const m=r.meeting;
  $('meeting-status').textContent=m?(m.phase==='SPEECH'?'发言：'+name(m.speaker):'投票')+' · '+sec(m.deadline-spatial.at)+' 秒':'已淘汰，不参加活人会议';
  keyed('votes',JSON.stringify([m?.phase,m?.voted,m?.voters,m?.ownVote]),()=>m?.phase==='VOTE'?m.voted?[paragraph('已投票：'+(m.ownVote?name(m.ownVote):'弃权'))]:[...m.voters.filter(id=>id!==r.self.id).map(id=>btn(name(id),()=>void action({type:'VOTE',target:id}))),btn('弃权',()=>void action({type:'VOTE',target:null}),false,'secondary')]:[]);
  $('result').hidden=r.phase!=='ENDED';$('outcome').textContent=r.outcome?(roleName[r.outcome.winner]??r.outcome.winner)+' 胜利 · '+(outcomeName[r.outcome.reason]??r.outcome.reason):'';
  $('communication-status').textContent=c?.canPublish?'允许文字发言':'当前无发言权限；实时音频未接入';$('text').disabled=!c?.canPublish;$('send-text').disabled=!c?.canPublish;
  keyed('messages',JSON.stringify(c?.messages??[]),()=>(c?.messages??[]).map(m=>paragraph(name(m.from)+'：'+m.text)));
  selectOptions('note-target',lobby.players.filter(p=>p.id!==r.self.id));
  keyed('notes',JSON.stringify(c?.notes??[]),()=>(c?.notes??[]).map(n=>paragraph(name(n.target)+'：'+n.text)));
}
$('voice-toggle').addEventListener('click',()=>void toggleVoice());
$('voice-mic').addEventListener('click',()=>void startVoiceMic());
$('start').addEventListener('click',()=>void control('LAB_START'));
$('reset').addEventListener('click',()=>void control('LAB_RESET'));
$('refresh').addEventListener('click',()=>void fetchLobby());
$('cancel-task').addEventListener('click',()=>void action({type:'CANCEL_TASK'}));
$('text-form').addEventListener('submit',e=>{e.preventDefault();const c=snapshots.latest?.state.communication,text=$('text').value.trim();if(!c?.canPublish||!text)return;void action({type:'TEXT',epoch:c.epoch,text});$('text').value='';});
$('note-form').addEventListener('submit',e=>{e.preventDefault();const target=$('note-target').value;if(target)void action({type:'NOTE',target,text:$('note').value});});
setInterval(()=>{if(!document.hidden){void fetchLobby();if(!stream)void pollState();if(voiceClient?.enabled)void voiceClient.refresh();}},1000);
setInterval(()=>void pump(),67);
setInterval(()=>{if(!document.hidden){if(performance.now()-lastFrameAt>1200&&snapshots.latest){connected=false;halt();status('正在重连');}render();}},100);
setInterval(()=>{const r=snapshots.latest?.state.round;if(!document.hidden&&connected&&!commandBusy&&r?.phase==='ACTION'&&r.activeDefuse&&Number.isFinite(r.activeDefuse.challenge.value))taskStep('defuse',r.activeDefuse,{type:'UPDATE'});},250);
document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();closeStream();void stopVoice();}else void fetchLobby();});
window.addEventListener('blur',()=>{halt();void pump();});
window.addEventListener('pagehide',()=>{disposed=true;halt();closeStream();void stopVoice();});
window.addEventListener('pageshow',()=>{disposed=false;void fetchLobby();});
render();if(token)void fetchLobby();else notice('请返回房间创建或加入后再测试');

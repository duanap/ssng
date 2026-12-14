const $ = id => document.getElementById(id);
let token = sessionStorage.getItem('ssng-session'), state = null, pending = 0, queue = Promise.resolve();
const errors={INVALID_NAME:'昵称应为 1–16 个字符',INVALID_CODE:'请输入 6 位房间码',ROOM_FULL:'房间已满',ROOM_NOT_FOUND:'未找到房间',SESSION_EXPIRED:'会话已过期，请重新加入',REPLICA_NOT_VERIFIED:'原版地图及规则尚未冻结',RATE_LIMIT:'操作过于频繁',UNAUTHORIZED:'会话无效',CAPACITY:'房间容量已满'};
$('code').value=(new URL(location.href).searchParams.get('room')??'').toUpperCase().slice(0,6);
function notice(text=''){ $('message').textContent=text; }
function clearSession(){token=null;state=null;sessionStorage.removeItem('ssng-session');render();}
async function api(path, body){
  const headers={}; if(token) headers.Authorization='Bearer '+token;
  if(body!==undefined) headers['Content-Type']='application/json';
  const res=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000),cache:'no-store'});
  const data=await res.json();
  if(!res.ok){const e=new Error(errors[data.error]??data.error??'请求失败');e.status=res.status;throw e;}
  return data;
}
function render(){
  $('entry').hidden=!!state; $('lobby').hidden=!state;
  if(!state)return;
  $('room-code').textContent=state.code; $('count').textContent=`${state.players.length}/10 人`;
  const seats=[];
  for(let i=0;i<10;i++){
    const p=state.players[i], el=document.createElement('div');el.className='seat'+(p?'':' empty');
    if(p){const title=document.createElement('span'), status=document.createElement('small');title.textContent=p.name+(p.id===state.host?' · 房主':'')+(p.id===state.self.id?' · 你':'');status.textContent=!p.connected?'离线':p.ready?'已准备':'未准备';el.append(title,status);}else el.textContent='空位';
    seats.push(el);
  }
  $('players').replaceChildren(...seats);
  $('preference').value=state.self.preference;
  const me=state.players.find(p=>p.id===state.self.id);
  $('ready').textContent=me?.ready?'取消准备':'准备';
}
function run(work, silent=false){
  if(silent && pending)return Promise.resolve();
  pending++;
  const job=queue.then(async()=>{
    try{await work();$('connection').textContent='已连接';if(!silent)notice();}
    catch(e){if(e.status===401)clearSession();$('connection').textContent=e.status?'已连接':'连接中断';notice(e.message);}
  }).finally(()=>pending--);
  queue=job.catch(()=>{}); return job;
}
async function enter(path){await run(async()=>{if(token)return;const body={name:$('nickname').value};if(path==='join')body.code=$('code').value.trim().toUpperCase();const result=await api(path,body);token=result.token;sessionStorage.setItem('ssng-session',token);state=result.state;render();});}
$('join-form').addEventListener('submit',e=>{e.preventDefault();void enter('join');});
$('create').addEventListener('click',()=>{if($('nickname').reportValidity())void enter('create');});
function command(type,value){return run(async()=>{if(!token)return;const result=await api('command',{type,value});if(result.left)clearSession();else{state=result;render();}});}
$('ready').addEventListener('click',()=>{const me=state?.players.find(p=>p.id===state.self.id);if(me)void command('READY',!me.ready);});
$('preference').addEventListener('change',()=>void command('PREFERENCE',$('preference').value));
$('leave').addEventListener('click',()=>void command('LEAVE'));
$('invite').addEventListener('click',async()=>{if(!state)return;const url=new URL(location.origin);url.searchParams.set('room',state.code);try{await navigator.clipboard.writeText(url.href);notice('邀请链接已复制');}catch{notice('邀请链接：'+url.href);}});
function poll(){if(token)void run(async()=>{const next=await api('state');if(!state||next.version!==state.version||next.code!==state.code){state=next;render();}},true);}
setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
render();if(token)poll();else void run(()=>api('health'),true);

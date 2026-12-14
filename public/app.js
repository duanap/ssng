import {StreamParser,chooseState} from './stream.js';
import {lastLabEndMessage} from './lab-summary.js';
const $=id=>document.getElementById(id);
let token=sessionStorage.getItem('ssng-session'),state=null,pending=0,queue=Promise.resolve(),stream=null,healthy=false,replaced=false;
const errors={INVALID_NAME:'\u6635\u79f0\u5e94\u4e3a 1-16 \u4e2a\u5b57\u7b26',INVALID_CODE:'\u8bf7\u8f93\u5165 6 \u4f4d\u623f\u95f4\u7801',ROOM_FULL:'\u623f\u95f4\u5df2\u6ee1',ROOM_NOT_FOUND:'\u672a\u627e\u5230\u623f\u95f4',SESSION_EXPIRED:'\u4f1a\u8bdd\u5df2\u8fc7\u671f\uff0c\u8bf7\u91cd\u65b0\u52a0\u5165',REPLICA_NOT_VERIFIED:'\u539f\u7248\u5730\u56fe\u53ca\u89c4\u5219\u5c1a\u672a\u51bb\u7ed3',RATE_LIMIT:'\u64cd\u4f5c\u8fc7\u4e8e\u9891\u7e41',UNAUTHORIZED:'\u4f1a\u8bdd\u65e0\u6548',CAPACITY:'\u623f\u95f4\u5bb9\u91cf\u5df2\u6ee1'};
const CONNECTED='\u5df2\u8fde\u63a5',RECONNECTING='\u6b63\u5728\u91cd\u8fde';
$('code').value=(new URL(location.href).searchParams.get('room')??'').toUpperCase().slice(0,6);
function notice(text=''){$('message').textContent=text;}
function stopStream(){const current=stream;stream=null;healthy=false;current?.abort();}
function markReplaced(){replaced=true;stopStream();render();$('connection').textContent='\u6b64\u4f1a\u8bdd\u5df2\u5728\u5176\u4ed6\u9875\u9762\u6253\u5f00';notice('\u5982\u9700\u5728\u6b64\u9875\u7ee7\u7eed\u64cd\u4f5c\uff0c\u8bf7\u624b\u52a8\u5237\u65b0\u3002');}
function clearSession(){stopStream();replaced=false;token=null;state=null;sessionStorage.removeItem('ssng-session');render();}
function accept(next){if(replaced)return;const chosen=chooseState(state,next);if(chosen===state||state?.version===chosen.version)return;state=chosen;render();}
async function api(path,body){
  const headers={};if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';
  const res=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000),cache:'no-store'});
  const data=await res.json();
  if(!res.ok){const e=new Error(errors[data.error]??data.error??'\u8bf7\u6c42\u5931\u8d25');e.status=res.status;throw e;}return data;
}
function render(){
  $('entry').hidden=!!state;$('lobby').hidden=!state;$('lab-link').hidden=replaced||!state?.lab;if(!state)return;
  const end=lastLabEndMessage(state.lab);$('lab-room-status').hidden=!end;$('lab-room-status').textContent=end;
  $('lab-link').textContent=state.lab?.active?'返回当前工程对局':'本机联机测试';
  $('room-code').textContent=state.code;$('count').textContent=state.players.length+'/10 \u4eba';const seats=[];
  for(let i=0;i<10;i++){
    const p=state.players[i],el=document.createElement('div');el.className='seat'+(p?'':' empty');
    if(p){const title=document.createElement('span'),status=document.createElement('small');title.textContent=p.name+(p.id===state.host?' \u00b7 \u623f\u4e3b':'')+(p.id===state.self.id?' \u00b7 \u4f60':'');status.textContent=!p.connected?'\u79bb\u7ebf':p.ready?'\u5df2\u51c6\u5907':'\u672a\u51c6\u5907';el.append(title,status);}else el.textContent='\u7a7a\u4f4d';seats.push(el);
  }
  $('players').replaceChildren(...seats);$('preference').value=state.self.preference;
  $('ready').disabled=replaced||!!state.lab?.active;$('preference').disabled=replaced||!!state.lab?.active;$('leave').disabled=replaced;$('invite').disabled=replaced;const me=state.players.find(p=>p.id===state.self.id);$('ready').textContent=me?.ready?'\u53d6\u6d88\u51c6\u5907':'\u51c6\u5907';
}
function run(work,silent=false){
  if(replaced||silent&&pending)return Promise.resolve();pending++;
  const job=queue.then(async()=>{if(replaced)return;try{await work();if(replaced)return;$('connection').textContent=CONNECTED;if(!silent)notice();}catch(e){if(replaced)return;if(e.status===401)clearSession();$('connection').textContent=e.status?CONNECTED:RECONNECTING;notice(e.message);}}).finally(()=>pending--);
  queue=job.catch(()=>{});return job;
}
async function startStream(){
  if(!token||stream||document.hidden||replaced)return;
  const current=new AbortController(),session=token;stream=current;let last=Date.now();
  const watchdog=setInterval(()=>{if(Date.now()-last>7000)current.abort();},1000);
  try{
    const response=await fetch('/api/stream',{headers:{Authorization:'Bearer '+session},signal:current.signal,cache:'no-store'});
    if(stream!==current||token!==session)return;
    if(response.status===401){clearSession();notice(errors.SESSION_EXPIRED);return;}
    if(!response.ok||!response.body||!response.headers.get('content-type')?.startsWith('application/x-ndjson'))throw new Error('STREAM_UNAVAILABLE');
    const parser=new StreamParser(),reader=response.body.getReader();
    while(stream===current&&token===session){
      const {value,done}=await reader.read();if(done)break;
      if(stream!==current||token!==session)break;
      for(const frame of parser.push(value)){
        last=Date.now();healthy=true;$('connection').textContent=CONNECTED;
        if(frame.type==='state')accept(frame.state);
        if(frame.type==='error'){if(frame.code==='TRANSPORT_REPLACED'){markReplaced();return;}if(['SESSION_EXPIRED','UNAUTHORIZED'].includes(frame.code)){clearSession();notice(errors.SESSION_EXPIRED);return;}throw new Error(frame.code);}
      }
    }
  }catch{/* Poll fallback and a later stream retry are handled below. */}
  finally{clearInterval(watchdog);current.abort();if(stream===current){stream=null;healthy=false;$('connection').textContent=RECONNECTING;if(!replaced)setTimeout(()=>void startStream(),2000);}}
}
async function enter(path){await run(async()=>{if(token)return;const body={name:$('nickname').value};if(path==='join')body.code=$('code').value.trim().toUpperCase();const result=await api(path,body);token=result.token;sessionStorage.setItem('ssng-session',token);accept(result.state);void startStream();});}
$('join-form').addEventListener('submit',e=>{e.preventDefault();void enter('join');});
$('create').addEventListener('click',()=>{if($('nickname').reportValidity())void enter('create');});
function command(type,value){return run(async()=>{if(!token)return;const session=token,result=await api('command',{type,value});if(token!==session||replaced)return;if(result.left)clearSession();else accept(result);});}
$('ready').addEventListener('click',()=>{const me=state?.players.find(p=>p.id===state.self.id);if(me)void command('READY',!me.ready);});
$('preference').addEventListener('change',()=>void command('PREFERENCE',$('preference').value));
$('leave').addEventListener('click',()=>void command('LEAVE'));
$('invite').addEventListener('click',async()=>{if(!state||replaced)return;const url=new URL(location.origin);url.searchParams.set('room',state.code);try{await navigator.clipboard.writeText(url.href);if(!replaced)notice('\u9080\u8bf7\u94fe\u63a5\u5df2\u590d\u5236');}catch{if(!replaced)notice('\u9080\u8bf7\u94fe\u63a5\uff1a'+url.href);}});
function poll(){if(token&&!healthy&&!document.hidden&&!replaced)void run(async()=>{const session=token;if(!session)return;const next=await api('state');if(session===token)accept(next);},true);}
setInterval(poll,1000);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopStream();else{poll();void startStream();}});window.addEventListener('pagehide',stopStream);window.addEventListener('pageshow',()=>{poll();void startStream();});
render();if(token){poll();void startStream();}else void run(()=>api('health'),true);

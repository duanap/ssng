// Framework-independent projection for the mobile client. Never infer hidden roles.
import {auxiliaryControls} from '../public/aux-controls.js';
import {taskName,activeChallenge,taskCommand} from '../public/task-controls.js';
import {exileNotice,exileModeName} from '../public/exile-mode.js';
const roles={SOLDIER:'特种兵',IMPOSTOR:'内鬼',SPY:'双面间谍'};
export function mobileHud(frame,{connected=false,now=0,receivedAt=0,busy=false,players=[]}={}){
 const r=frame?.state?.round,s=frame?.state;
 const fresh=!!r&&connected&&Number.isFinite(now)&&Number.isFinite(receivedAt)&&now>=receivedAt&&now-receivedAt<1200;
 if(!fresh)return {generation:frame?.generation??0,revision:frame?.revision??0,fresh:false,canMove:false,phase:'WAITING',role:'未知',promoted:false,alive:false,inside:false,remaining:0,progress:{completed:0,total:0},tasks:[],task:null,commands:[],meeting:null,emergency:null,outcome:null,exileMode:'',spyMode:false,exileNotice:null,inspection:[],at:0};
 const a=auxiliaryControls(frame),alive=r?.self?.alive===true,action=alive&&r.phase==='ACTION',free=action&&!a.inside&&!r.activeTask&&!r.activeDefuse;
 const canAct=fresh&&!busy,commands=[];
 const name=id=>players.find(p=>p.id===id)?.name??String(id).slice(0,6);
 const add=(id,label,message,group='action')=>commands.push({id,label,message,group,enabled:canAct});
 const task=activeChallenge(r);
 if(free){
  if(s.nearby?.hall)add('meet','紧急会议',{type:'MEET',kind:'HALL'});
  for(const t of r.tasks??[])if(!t.completed&&s.nearby?.tasks?.includes(t.id))add('task:'+t.id,taskName(t.type),{type:'BEGIN_TASK',taskId:t.id},'task');
  if(r.self.role==='SOLDIER')for(const id of s.nearby?.bombs??[])add('defuse:'+id,'紧急任务 '+id,{type:'BEGIN_DEFUSE',point:id},'task');
  for(const p of s.bodies??[])add('report:'+p.id,'报告 '+name(p.id),{type:'MEET',kind:'REPORT',bodyId:p.id});
  if(r.self.role==='IMPOSTOR'||r.self.promoted){
   if(s.spatial.at>=r.self.readyAt)for(const p of s.spatial.others)add('eliminate:'+p.id,'淘汰 '+name(p.id),{type:'ELIMINATE',target:p.id});
   if(r.sabotage?.cooldownMs===0){add('bomb','紧急技能',{type:'SABOTAGE',kind:'BOMB'});add('smoke','烟雾',{type:'SABOTAGE',kind:'SMOKE'});}
  }
  for(const id of a.entry)add('entry:'+id,'进入 '+id,{type:'ENTER_PASSAGE',node:id});
  if(a.monitor)add('monitor','监控人数',{type:'MONITOR'});
  if(a.pickup)add('pickup','领取道具',{type:'PICKUP_PISTOL'});
  for(const id of a.fire)add('item:'+id,'使用道具 '+name(id),{type:'FIRE_PISTOL',target:id});
  for(const id of a.discover)add('discover:'+id,'查证资格 '+name(id),{type:'DISCOVER_BODY',bodyId:id});
 }
 if(a.inside)for(const id of a.exit)add('exit:'+id,'前往 '+id,{type:'EXIT_PASSAGE',node:id});
 if(task)add('cancel:'+task.session.sessionId,'关闭任务',{type:'CANCEL_TASK',sessionId:task.session.sessionId},'task');
 const m=r?.meeting;
 if(alive&&r.phase==='MEETING'&&m){
  for(const id of a.inspect)add('inspect:'+m.deadline+':'+id,'查证 '+name(id),{type:'INSPECT',target:id},'meeting');
  if(m.phase==='VOTE'&&!m.voted){for(const id of m.voters.filter(id=>id!==r.self.id))add('vote:'+m.deadline+':'+id,name(id),{type:'VOTE',target:id,voteDeadline:m.deadline},'meeting');add('skip:'+m.deadline,'弃权',{type:'VOTE',target:null,voteDeadline:m.deadline},'meeting');}
 }
 return {generation:frame?.generation??0,revision:frame?.revision??0,fresh,canMove:!!(fresh&&free&&!busy),phase:r?.phase??'WAITING',role:roles[r?.self?.role]??'未知',promoted:!!r?.self?.promoted,alive,inside:a.inside,remaining:Math.max(0,r?.remaining??0),progress:{completed:r?.progress?.completed??0,total:r?.progress?.total??0},tasks:(r?.tasks??[]).map(t=>({id:t.id,label:taskName(t.type),completed:!!t.completed})),task,commands,meeting:m?{phase:m.phase,speaker:m.speaker?name(m.speaker):null,remaining:Math.max(0,m.deadline-s.spatial.at),voted:m.voted}:null,emergency:r?.sabotage?.bomb?.remainingMs??null,outcome:r?.outcome??null,exileMode:exileModeName(frame?.exileMode),spyMode:frame?.spyMode===true,exileNotice:fresh&&r?.phase!=='MEETING'?exileNotice(frame?.exileMode,r?.lastExile,players):null,inspection:(r?.inspection?.results??[]).map(x=>({name:name(x.id),result:roles[x.result]??x.result})),at:s?.spatial?.at??0};
}
// IDs are recomputed from the newest frame; a button cannot target an old round.
export function resolveHudIntent(frame,context,{generation,id,sessionId,seq,action}){
 const hud=mobileHud(frame,context);
 if(generation!==hud.generation||!hud.fresh||context.busy)return null;
 if(sessionId!==undefined)return taskCommand(frame.state.round,sessionId,seq,action);
 const command=hud.commands.find(c=>c.id===id&&c.enabled);return command?{...command.message}:null;
}
// No fixture may enter the reviewed 3D scene. The trusted host and server
// must agree on the exact map and digest for this generation.
export function sceneBindingMatches(frame,scene){
 const binding=frame?.state?.sceneBinding,review=scene?.review;
 const bundled=['actorManifestSha256','actorSha256'].some(k=>review?.[k]!==undefined||binding?.[k]!==undefined);
 const actorsMatch=!bundled||(['actorManifestSha256','actorSha256'].every(k=>typeof review?.[k]==='string'&&/^[a-f0-9]{64}$/.test(review[k])&&binding?.[k]===review[k]));
 return !!(actorsMatch&&Number.isSafeInteger(frame?.generation)&&frame.generation>0&&scene?.capability==='REVIEWED_SCENE'&&review?.renderAllowed===true&&binding?.kind==='REVIEWED_SCENE'&&binding.generation===frame.generation&&binding.mapId===review.mapId&&binding.manifestSha256===review.manifestSha256&&binding.assetSha256===review.assetSha256&&typeof binding.mapId==='string'&&binding.mapId.length>0&&/^[a-f0-9]{64}$/.test(binding.manifestSha256)&&/^[a-f0-9]{64}$/.test(binding.assetSha256));
}
export function sceneFrame(frame,sample,context,scene,pitch=0){
 const hud=mobileHud(frame,context);
 if(!sceneBindingMatches(frame,scene)||!hud.fresh||!hud.alive||hud.inside||hud.phase!=='ACTION'||!sample)return {sample:null,phase:hud.phase,pitch:0};
 // Project from current authorized IDs, never retain a disappeared actor.
 const latest=frame.state.spatial,ids=new Set(latest.others.map(p=>p.id)),seen=new Set();
 const copy=p=>({id:p.id,position:{x:p.position.x,z:p.position.z},yaw:p.yaw});
 const valid=p=>p&&typeof p.id==='string'&&Number.isFinite(p.position?.x)&&Number.isFinite(p.position?.z)&&Number.isFinite(p.yaw);
 if(!valid(sample.self)||sample.self.id!==latest.self.id||!Array.isArray(sample.others))return {sample:null,phase:hud.phase,pitch:0};
 const others=sample.others.filter(p=>valid(p)&&ids.has(p.id)&&!seen.has(p.id)&&seen.add(p.id)).map(copy);
 return {sample:{self:copy(sample.self),others},phase:hud.phase,pitch:Number.isFinite(pitch)?Math.max(-.6,Math.min(.8,pitch)):0};
}

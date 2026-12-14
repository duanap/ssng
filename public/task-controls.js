// Browser presentation only. The authoritative task state and clock remain on the server.
const taskNames={"WIRE":"连接电线","PASSWORD":"破译密码","PIPE":"连接水管","BUG_SEARCH":"寻找窃听器","MOTOR":"维修电机","ARCHIVE":"档案解锁","BOMB_DEFUSE":"拆除炸弹"};
export function taskName(type){return taskNames[type]??"未知任务";}

export function activeChallenge(round){
 if(round?.phase!=="ACTION"||!round.self?.alive)return null;
 const s=round.activeDefuse??round.activeTask;
 if(!s||s.done||!Number.isSafeInteger(s.seq)||s.seq<0||typeof s.sessionId!=="string")return null;
 const type=round.activeDefuse?"BOMB_DEFUSE":round.tasks?.find(t=>t.id===s.taskId)?.type;
 if(!Object.hasOwn(taskNames,type))return null;
 return {type,session:s};
}

export function taskCommand(round,sessionId,seq,act){
 const active=activeChallenge(round);
 if(!active||active.session.sessionId!==sessionId||active.session.seq!==seq||!act||typeof act!=="object")return null;
 const allowed={WIRE:["CONNECT","DISCONNECT"],PASSWORD:["DIGIT","CLEAR","CONFIRM"],PIPE:["ROTATE"],BUG_SEARCH:["SEARCH"],MOTOR:["STOP"],ARCHIVE:["SLIDE"],BOMB_DEFUSE:["TAP","UPDATE"]};
 if(!allowed[active.type].includes(act.type))return null;
 return {type:active.type==="BOMB_DEFUSE"?"STEP_DEFUSE":"STEP_TASK",sessionId,seq:seq+1,action:{...act}};
}

export function pipePorts(mask){
 if(!Number.isInteger(mask)||mask<0||mask>15)throw Error("INVALID_PIPE_MASK");
 return [1,2,4,8].filter(b=>mask&b);
}

export function motorPhase(ring,start,now){
 if(!ring||![ring.periodMs,ring.offset,start,now].every(Number.isFinite)||ring.periodMs<=0||![1,-1].includes(ring.direction))throw Error("INVALID_MOTOR_VIEW");
 return ((ring.offset+ring.direction*Math.max(0,now-start)/ring.periodMs)%1+1)%1;
}

export function displayMeter(c,now){
 if(!c||![c.value,c.at,c.decayPerMs,c.dwell,c.dwellMs,now].every(Number.isFinite)||c.decayPerMs<=0||c.dwellMs<=0||!Number.isInteger(c.slot)||c.slot<0||c.slot>3)throw Error("INVALID_METER_VIEW");
 const elapsed=Math.max(0,now-c.at),value=Math.max(0,Math.min(1,c.value-c.decayPerMs*elapsed));
 return {value,lo:c.slot/4,hi:(c.slot+1)/4,confirmedDwell:c.dwell,requiredDwell:c.dwellMs};
}
